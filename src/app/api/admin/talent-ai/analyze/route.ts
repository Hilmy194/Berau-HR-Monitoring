import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE } from "@/lib/workspaces";
import { runTalentAiAnalysis } from "@/lib/services/talent-ai.service";
import {
  getLeaderSubordinateScope,
  isSubordinateEmployee,
} from "@/lib/services/leader-scope.service";

const requestSchema = z.object({
  analysisType: z.enum(["SKILL_GAP", "PROMOTION", "MOBILITY", "SUCCESSOR", "CAREER_PATH", "SUCCESSION_IDP"]),
  employeeId: z.string().optional(),
  targetPosition: z.string().trim().min(2).max(140).optional(),
  selectedCandidateIds: z.array(z.string()).max(Number(process.env.AI_MAX_CANDIDATES ?? 5)).optional(),
});

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Request analisis AI tidak valid." }, { status: 400 });
  }

  const canTalent = await canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.TALENT, "EDITOR");
  const canLearningLeader =
    parsed.data.analysisType === "SUCCESSION_IDP" &&
    (await canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.LEARNING, "EDITOR"));

  if (!canTalent && !canLearningLeader) {
    return NextResponse.json({ error: "Akses editor Talent diperlukan." }, { status: 403 });
  }

  const leaderScope = await getLeaderSubordinateScope(session.user);
  if (leaderScope.isLeaderScoped && parsed.data.employeeId) {
    const isSub = isSubordinateEmployee(leaderScope, {
      employeeId: parsed.data.employeeId,
      nik: parsed.data.employeeId,
    });
    if (!isSub) {
      return NextResponse.json(
        { error: "Anda hanya dapat menganalisis data bawahan Anda sendiri." },
        { status: 403 }
      );
    }
  }

  try {
    const result = await runTalentAiAnalysis({
      ...parsed.data,
      requestedBy: session.user.id,
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analisis AI gagal.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
