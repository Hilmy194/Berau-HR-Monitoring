import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { isAdmin } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE } from "@/lib/workspaces";
import {
  evaluateAndRankTargetByAi,
  evaluateSuccessorReadinessByAi,
  recalculateTargetPriorityOrdersByAi,
} from "@/lib/services/succession-ai-readiness";
import {
  addSuccessorToPipeline,
  deleteSuccessorCandidate,
  getSuccessionPipelineFromDb,
  getSuccessionSummary,
  listAllSuccessorsDirectory,
  listSuccessionHistory,
  updateSuccessorCandidate,
  type AddSuccessorInput,
  type ReadinessLevel,
  type SuccessionSource,
  type UpdateSuccessorInput,
} from "@/lib/services/succession.service";

async function requireTalentEditor() {
  const session = await getSession();
  if (!session?.user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      session: null,
    };
  }
  const permitted =
    isAdmin(session.user.role) ||
    (await canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.TALENT, "EDITOR"));

  if (!permitted) {
    return {
      error: NextResponse.json(
        { error: "Akses editor workspace Talent diperlukan." },
        { status: 403 }
      ),
      session: null,
    };
  }
  return { error: null, session };
}

async function buildSuccessionPayload() {
  const [targets, history] = await Promise.all([
    getSuccessionPipelineFromDb(),
    listSuccessionHistory(),
  ]);
  const summary = getSuccessionSummary(targets);
  const successors = listAllSuccessorsDirectory(targets);
  return { targets, summary, successors, history };
}

export async function GET() {
  const session = await getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await buildSuccessionPayload();
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const guard = await requireTalentEditor();
  if (guard.error) return guard.error;
  const session = guard.session!;

  try {
    const body = (await req.json()) as Omit<AddSuccessorInput, "readiness">;

    if (!body.targetIncumbentName || !body.successorName) {
      return NextResponse.json(
        { error: "Nama incumbent target dan nama suksesor wajib diisi." },
        { status: 400 }
      );
    }

    const performedBy = session.user.name || "HR Administrator";

    // 1. Evaluasi kandidat yang baru diinput via AI (reuse cache bila inputHash identik agar skor stabil)
    const aiEval = await evaluateSuccessorReadinessByAi({
      successorName: body.successorName,
      successorNik: body.successorNik,
      targetPositionTitle: body.targetPositionTitle,
      requestedBy: session.user.id,
      forceRefresh: false,
    });

    const updatedTarget = await addSuccessorToPipeline(
      {
        ...body,
        successorNik: body.successorNik?.trim() || aiEval.resolvedNik,
        priorityOrder: undefined,
        readiness: aiEval.readiness,
      },
      performedBy
    );

    // 2. Evaluasi AI (skor, readiness, IDP Suksesi) & ranking untuk SELURUH kandidat di incumbent ini
    let assignedPriority: number | undefined;
    let evaluatedCount = 1;
    if (updatedTarget?.id) {
      const savedCand = updatedTarget.successors.find(
        (s) => s.name.toLowerCase().trim() === body.successorName.toLowerCase().trim()
      );
      const targetResult = await evaluateAndRankTargetByAi({
        targetId: updatedTarget.id,
        requestedBy: session.user.id,
        performedBy,
        forceRefresh: false,
        precomputedCandidates: savedCand?.id
          ? {
              [savedCand.id]: {
                aiScore: aiEval.aiScore,
                readiness: aiEval.readiness,
                resolvedNik: aiEval.resolvedNik,
              },
            }
          : undefined,
      });
      evaluatedCount = targetResult.evaluatedCount;
      assignedPriority = savedCand?.id
        ? targetResult.ranked.find((r) => r.id === savedCand.id)?.priority
        : undefined;
    }

    const data = await buildSuccessionPayload();
    const freshTarget = data.targets.find((t) => t.id === updatedTarget?.id) ?? updatedTarget;
    const readinessText = aiEval.readiness === "READY_NOW" ? "Ready Now" : "Ready Later";

    return NextResponse.json({
      success: true,
      aiGenerated: aiEval.aiEvaluated,
      aiReadiness: aiEval.readiness,
      aiScore: aiEval.aiScore,
      aiPriorityOrder: assignedPriority,
      evaluatedCount,
      aiRawCategory: aiEval.rawCategory,
      message: `Suksesor ${body.successorName} (${readinessText}${assignedPriority ? `, Prioritas #${assignedPriority}` : ""}) disimpan & AI telah mengevaluasi skor + IDP untuk seluruh ${evaluatedCount} kandidat pada incumbent ${body.targetIncumbentName}!`,
      target: freshTarget,
      ...data,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Gagal menyimpan suksesor" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const guard = await requireTalentEditor();
  if (guard.error) return guard.error;
  const session = guard.session!;

  try {
    const body = (await req.json()) as UpdateSuccessorInput & {
      action?: string;
      reEvaluateAi?: boolean;
    };

    const performedBy = session.user.name || "HR Administrator";

    if (body.action === "RE_EVALUATE_TARGET_AI") {
      if (!body.targetId) {
        return NextResponse.json(
          { error: "targetId diperlukan untuk evaluasi & ranking AI satu posisi incumbent." },
          { status: 400 }
        );
      }

      const targetResult = await evaluateAndRankTargetByAi({
        targetId: body.targetId,
        requestedBy: session.user.id,
        performedBy,
      });

      const data = await buildSuccessionPayload();
      return NextResponse.json({
        success: true,
        ...targetResult,
        message: `${targetResult.evaluatedCount} kandidat di posisi ${targetResult.targetPositionTitle} (${targetResult.targetIncumbentName}) selesai dinilai & diurutkan prioritasnya oleh AI!`,
        ...data,
      });
    }

    if (body.action === "RE_EVALUATE_AI") {
      if (!body.candidateId && !(body.targetId && body.successorName)) {
        return NextResponse.json(
          { error: "candidateId atau (targetId + successorName) diperlukan untuk evaluasi AI." },
          { status: 400 }
        );
      }

      const existingCandidate = body.candidateId
        ? await prisma.successionCandidate.findUnique({
            where: { id: body.candidateId },
            include: { target: true },
          })
        : await prisma.successionCandidate.findFirst({
            where: {
              targetId: body.targetId,
              status: "ACTIVE",
              name: { equals: body.successorName.trim(), mode: "insensitive" },
            },
            include: { target: true },
          });

      if (!existingCandidate) {
        return NextResponse.json(
          { error: "Data kandidat suksesor tidak ditemukan di database." },
          { status: 404 }
        );
      }

      const aiEval = await evaluateSuccessorReadinessByAi({
        successorName: existingCandidate.name,
        successorNik: existingCandidate.nik,
        targetPositionTitle:
          body.targetPositionTitle?.trim() || existingCandidate.target.positionTitle,
        requestedBy: session.user.id,
        forceRefresh: false,
      });

      const readinessText = aiEval.readiness === "READY_NOW" ? "Ready Now" : "Ready Later";
      await updateSuccessorCandidate(
        {
          candidateId: existingCandidate.id,
          targetId: existingCandidate.targetId,
          successorName: existingCandidate.name,
          successorNik: existingCandidate.nik ?? aiEval.resolvedNik,
          currentPosition: existingCandidate.currentPosition ?? undefined,
          golongan: existingCandidate.golongan ?? undefined,
          department: existingCandidate.department ?? undefined,
          readiness: aiEval.readiness,
          source: existingCandidate.source as SuccessionSource,
          priorityOrder: existingCandidate.priorityOrder,
          notes: existingCandidate.notes ?? undefined,
        },
        performedBy,
        `Evaluasi ulang kesiapan otomatis by AI: ${readinessText} (AI Score ${aiEval.aiScore}/100, ${aiEval.rawCategory}).`
      );

      const ranked = await recalculateTargetPriorityOrdersByAi({
        targetId: existingCandidate.targetId,
        performedBy,
        aiScoreOverrides: { [existingCandidate.id]: aiEval.aiScore },
        recordHistory: true,
      });
      const updatedRank = ranked.find((r) => r.id === existingCandidate.id)?.priority;

      const data = await buildSuccessionPayload();
      return NextResponse.json({
        success: true,
        aiGenerated: aiEval.aiEvaluated,
        aiReadiness: aiEval.readiness,
        aiScore: aiEval.aiScore,
        aiPriorityOrder: updatedRank,
        aiRawCategory: aiEval.rawCategory,
        message: `Kesiapan & prioritas ${existingCandidate.name} berhasil dievaluasi AI: ${readinessText}${updatedRank ? ` (Prioritas #${updatedRank})` : ""}.`,
        ...data,
      });
    }

    if (!body.targetId || !body.successorName) {
      return NextResponse.json(
        { error: "targetId dan nama suksesor wajib diisi." },
        { status: 400 }
      );
    }

    // Tolak override manual readiness & priorityOrder: keduanya hanya dihitung oleh AI
    let computedReadiness: ReadinessLevel | undefined = undefined;
    let computedAiScore: number | undefined = undefined;
    let computedNik: string | undefined = undefined;
    let aiNote: string | undefined = undefined;
    if (body.reEvaluateAi) {
      const aiEval = await evaluateSuccessorReadinessByAi({
        successorName: body.successorName,
        successorNik: body.successorNik,
        targetPositionTitle: body.targetPositionTitle,
        requestedBy: session.user.id,
        forceRefresh: false,
      });
      computedReadiness = aiEval.readiness;
      computedAiScore = aiEval.aiScore;
      computedNik = aiEval.resolvedNik;
      aiNote = `Data diperbarui & dievaluasi ulang by AI: ${
        aiEval.readiness === "READY_NOW" ? "Ready Now" : "Ready Later"
      } (AI Score ${aiEval.aiScore}/100, ${aiEval.rawCategory}).`;
    }

    const {
      readiness: _ignoredManualReadiness,
      priorityOrder: _ignoredManualPriority,
      action: _ignoredAction,
      reEvaluateAi: _ignoredFlag,
      ...safeBody
    } = body;

    await updateSuccessorCandidate(
      {
        ...safeBody,
        successorNik: safeBody.successorNik?.trim() || computedNik,
        readiness: computedReadiness,
      },
      performedBy,
      aiNote
    );

    if (body.reEvaluateAi) {
      await evaluateAndRankTargetByAi({
        targetId: body.targetId,
        requestedBy: session.user.id,
        performedBy,
        forceRefresh: false,
        precomputedCandidates:
          body.candidateId && computedAiScore !== undefined && computedReadiness
            ? {
                [body.candidateId]: {
                  aiScore: computedAiScore,
                  readiness: computedReadiness,
                  resolvedNik: computedNik,
                },
              }
            : undefined,
      });
    }

    const data = await buildSuccessionPayload();

    return NextResponse.json({
      success: true,
      aiReadiness: computedReadiness,
      message: computedReadiness
        ? `Data suksesor ${body.successorName} diperbarui & dievaluasi AI (${computedReadiness === "READY_NOW" ? "Ready Now" : "Ready Later"})!`
        : `Data suksesor ${body.successorName} berhasil diperbarui!`,
      ...data,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Gagal memperbarui data suksesor" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const guard = await requireTalentEditor();
  if (guard.error) return guard.error;
  const session = guard.session!;

  try {
    const { searchParams } = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const candidateId = body.candidateId || searchParams.get("candidateId") || undefined;
    const targetId = body.targetId || searchParams.get("targetId") || undefined;
    const successorName = body.successorName || searchParams.get("successorName") || undefined;

    if (!candidateId && !(targetId && successorName)) {
      return NextResponse.json(
        { error: "Parameter candidateId atau (targetId + successorName) diperlukan." },
        { status: 400 }
      );
    }

    const result = await deleteSuccessorCandidate(
      { candidateId, targetId, successorName },
      session.user.name || "HR Administrator"
    );
    if (result.targetId) {
      await recalculateTargetPriorityOrdersByAi({
        targetId: result.targetId,
        performedBy: session.user.name || "HR Administrator",
        recordHistory: false,
      });
    }
    const data = await buildSuccessionPayload();

    return NextResponse.json({
      success: true,
      message: `Suksesor ${result.deletedName} berhasil dihapus dari pipeline.`,
      ...data,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Gagal menghapus kandidat suksesor" },
      { status: 400 }
    );
  }
}
