import { prisma } from "@/lib/prisma";
import { listEmployeeMaster, type EmployeeMaster } from "@/lib/services/hr-modules.service";
import { calculateReadinessScore, runTalentAiAnalysis } from "@/lib/services/talent-ai.service";
import {
  buildEmployeeNikLookup,
  isCleanNik,
  loadSuccessionAiScoreMap,
  lookupAiScoreForCandidate,
  normalizeSuccessionName,
  resolveNikFromLookup,
  type ReadinessLevel,
} from "@/lib/services/succession.service";

export interface SuccessionAiReadinessEvaluation {
  readiness: ReadinessLevel;
  aiScore: number;
  aiEvaluated: boolean;
  rawCategory: string;
  mode: "AI" | "MOCK" | "FALLBACK";
  employeeId?: string;
  resolvedNik?: string;
  summary?: string;
}

/**
 * Maps AI `readinessCategory` (same schema as Current Gap / SKILL_GAP)
 * strictly into Succession 2-tier readiness:
 * - READY -> READY_NOW
 * - READY_WITH_DEVELOPMENT / NEEDS_DEVELOPMENT / INSUFFICIENT_DATA -> READY_LATER
 */
export function mapAiReadinessToSuccessionLevel(rawCategory?: string | null): ReadinessLevel {
  const normalized = String(rawCategory ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

  if (normalized === "READY" || normalized === "READY_NOW") {
    return "READY_NOW";
  }
  return "READY_LATER";
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Derives a numeric 0-100 AI priority score from a stored `SUCCESSION_IDP` structuredResult.
 */
export function computeAiPriorityScoreFromResult(
  resultObj: Record<string, unknown> | null | undefined,
  fallbackReadiness?: string | null
): number {
  if (!resultObj || typeof resultObj !== "object") {
    return fallbackReadiness === "READY_NOW" ? 82 : fallbackReadiness === "READY_LATER" ? 65 : 50;
  }

  const explicitFit = Number(resultObj.aiFitScore);
  if (Number.isFinite(explicitFit) && explicitFit > 0) {
    return clampScore(explicitFit);
  }

  const rawCategory = String(resultObj.readinessCategory ?? "").trim().toUpperCase();
  const base =
    rawCategory === "READY" || rawCategory === "READY_NOW"
      ? 88
      : rawCategory === "READY_WITH_DEVELOPMENT"
        ? 72
        : rawCategory === "NEEDS_DEVELOPMENT"
          ? 56
          : 48;

  const gaps = Array.isArray(resultObj.prioritySkillGaps) ? resultObj.prioritySkillGaps : [];
  const totalGapPenalty = gaps.reduce((sum: number, g: unknown) => {
    const gapVal =
      g && typeof g === "object" && typeof (g as { gap?: unknown }).gap === "number"
        ? Number((g as { gap: number }).gap)
        : 1;
    return sum + Math.max(0, gapVal) * 2.5;
  }, 0);

  const strengthsCount = Array.isArray(resultObj.strengths) ? resultObj.strengths.length : 0;
  const confidence = String(resultObj.confidenceLevel ?? "MEDIUM").toUpperCase();
  const confidenceAdj = confidence === "HIGH" ? 3 : confidence === "LOW" ? -3 : 0;

  return clampScore(base + Math.min(6, strengthsCount * 1.5) - Math.min(14, totalGapPenalty) + confidenceAdj);
}

function findMatchingEmployee(
  employees: EmployeeMaster[],
  successorName: string,
  successorNik?: string | null
): EmployeeMaster | undefined {
  const nikTrimmed = successorNik?.trim();
  const nameLower = normalizeSuccessionName(successorName);

  if (nikTrimmed && nikTrimmed !== "-") {
    const byNik = employees.find(
      (e) =>
        e.employeeId.trim() === nikTrimmed ||
        e.profileId.trim() === nikTrimmed
    );
    if (byNik) return byNik;
  }

  if (nameLower) {
    const exactName = employees.find((e) => normalizeSuccessionName(e.name) === nameLower);
    if (exactName) return exactName;

    return employees.find((e) => {
      const empName = normalizeSuccessionName(e.name);
      return empName.includes(nameLower) || nameLower.includes(empName);
    });
  }

  return undefined;
}

/**
 * Evaluates a succession candidate's readiness & AI priority score via AI (`SUCCESSION_IDP`),
 * mirroring Current Gap's 4-pillar evidence & readinessCategory classification.
 */
export async function evaluateSuccessorReadinessByAi(params: {
  successorName: string;
  successorNik?: string | null;
  targetPositionTitle?: string | null;
  requestedBy: string;
  forceRefresh?: boolean;
  preloadedEmployees?: EmployeeMaster[];
}): Promise<SuccessionAiReadinessEvaluation> {
  try {
    const nikTrimmed = params.successorNik?.trim();
    let employees = params.preloadedEmployees ?? [];
    let matchedEmp = employees.length
      ? findMatchingEmployee(employees, params.successorName, nikTrimmed)
      : undefined;

    if (!matchedEmp && !params.preloadedEmployees) {
      employees = await listEmployeeMaster(nikTrimmed && nikTrimmed !== "-" ? nikTrimmed : undefined);
      matchedEmp = findMatchingEmployee(employees, params.successorName, nikTrimmed);
      if (!matchedEmp && nikTrimmed) {
        employees = await listEmployeeMaster();
        matchedEmp = findMatchingEmployee(employees, params.successorName, nikTrimmed);
      }
    }

    const employeeId = matchedEmp?.profileId;
    const resolvedNik = matchedEmp && isCleanNik(matchedEmp.employeeId) && matchedEmp.employeeId !== matchedEmp.profileId
      ? matchedEmp.employeeId.trim()
      : isCleanNik(nikTrimmed)
        ? nikTrimmed.trim()
        : undefined;

    if (!employeeId) {
      return {
        readiness: "READY_LATER",
        aiScore: 55,
        aiEvaluated: false,
        rawCategory: "INSUFFICIENT_DATA",
        mode: "FALLBACK",
        resolvedNik,
        summary: "Kandidat belum terhubung ke profil master karyawan; kesiapan default Ready Later.",
      };
    }

    const analysis = await runTalentAiAnalysis({
      analysisType: "SUCCESSION_IDP",
      employeeId,
      targetPosition: params.targetPositionTitle?.trim() || undefined,
      requestedBy: params.requestedBy,
      forceRefresh: params.forceRefresh,
    });

    const resultObj =
      analysis.result && typeof analysis.result === "object" && !Array.isArray(analysis.result)
        ? (analysis.result as Record<string, unknown>)
        : null;

    const rawCategory =
      typeof resultObj?.readinessCategory === "string"
        ? resultObj.readinessCategory
        : "READY_WITH_DEVELOPMENT";
    const summary =
      typeof resultObj?.summary === "string" ? resultObj.summary.trim() : undefined;

    const readiness = mapAiReadinessToSuccessionLevel(rawCategory);
    const aiScore = computeAiPriorityScoreFromResult(resultObj, readiness);

    return {
      readiness,
      aiScore,
      aiEvaluated: true,
      rawCategory,
      mode: analysis.mode === "AI" ? "AI" : "MOCK",
      employeeId,
      resolvedNik,
      summary,
    };
  } catch (err) {
    console.warn("[SUCCESSION_AI_READINESS_EVAL]", err);
    return {
      readiness: "READY_LATER",
      aiScore: 55,
      aiEvaluated: false,
      rawCategory: "ERROR_FALLBACK",
      mode: "FALLBACK",
    };
  }
}

function readinessTierOrder(readiness: string): number {
  if (readiness === "READY_NOW") return 0;
  if (readiness === "READY_LATER") return 1;
  return 2;
}

/**
 * Ranks all active candidates under `targetId` sequentially (1..N) based on:
 * 1) AI readiness tier (`READY_NOW` -> `READY_LATER` -> `GENERAL_CANDIDATE`)
 * 2) AI score descending (`aiFitScore` from latest `SUCCESSION_IDP`, with deterministic `calculateReadinessScore` fallback)
 * 3) Name ascending tie-breaker
 */
export async function recalculateTargetPriorityOrdersByAi(params: {
  targetId: string;
  performedBy?: string;
  aiScoreOverrides?: Record<string, number>;
  recordHistory?: boolean;
}) {
  const target = await prisma.successionTarget.findUnique({
    where: { id: params.targetId },
    include: {
      candidates: {
        where: { status: "ACTIVE" },
      },
    },
  });
  if (!target || target.candidates.length === 0) return [];

  const [nikLookup, employees, aiScoreMap] = await Promise.all([
    buildEmployeeNikLookup([target]),
    listEmployeeMaster().catch(() => [] as EmployeeMaster[]),
    loadSuccessionAiScoreMap(),
  ]);

  const scored = target.candidates.map((cand) => {
    const resolvedNik = isCleanNik(cand.nik)
      ? cand.nik.trim()
      : resolveNikFromLookup(nikLookup, cand.name);
    const override = params.aiScoreOverrides?.[cand.id];

    let score =
      override ??
      lookupAiScoreForCandidate(aiScoreMap, resolvedNik, cand.name, target.positionTitle);

    if (score === undefined) {
      const emp = findMatchingEmployee(employees, cand.name, resolvedNik);
      if (emp) {
        score = calculateReadinessScore(emp, []);
      } else {
        score = cand.readiness === "READY_NOW" ? 82 : cand.readiness === "READY_LATER" ? 65 : 50;
      }
    }

    return {
      cand,
      resolvedNik,
      score,
    };
  });

  scored.sort((a, b) => {
    const tierDiff = readinessTierOrder(a.cand.readiness) - readinessTierOrder(b.cand.readiness);
    if (tierDiff !== 0) return tierDiff;
    if (b.score !== a.score) return b.score - a.score;
    return a.cand.name.localeCompare(b.cand.name);
  });

  const updates: Array<{ id: string; priority: number; score: number }> = [];
  for (let i = 0; i < scored.length; i++) {
    const item = scored[i];
    const nextPriority = i + 1;
    const needsNikUpdate = !isCleanNik(item.cand.nik) && Boolean(item.resolvedNik);
    const priorityChanged = item.cand.priorityOrder !== nextPriority;

    if (priorityChanged || needsNikUpdate) {
      await prisma.successionCandidate.update({
        where: { id: item.cand.id },
        data: {
          priorityOrder: nextPriority,
          ...(needsNikUpdate ? { nik: item.resolvedNik } : {}),
        },
      });
    }

    if (priorityChanged && params.recordHistory) {
      await prisma.successionCandidateHistory.create({
        data: {
          targetId: target.id,
          candidateId: item.cand.id,
          candidateNik: item.resolvedNik ?? item.cand.nik,
          candidateName: item.cand.name,
          targetPosition: target.positionTitle,
          targetIncumbent: target.incumbentName,
          actionType: "PRIORITY_CHANGED",
          periodYear: item.cand.periodYear,
          previousReadiness: item.cand.readiness,
          newReadiness: item.cand.readiness,
          previousPriority: item.cand.priorityOrder,
          newPriority: nextPriority,
          performedBy: params.performedBy || "AI Engine",
          notes: `Urutan prioritas dihitung ulang otomatis by AI: #${item.cand.priorityOrder} → #${nextPriority} (AI Score ${item.score}/100).`,
        },
      });
    }

    updates.push({ id: item.cand.id, priority: nextPriority, score: item.score });
  }

  return updates;
}

/**
 * Evaluates ALL active candidates for a target incumbent using AI (`SUCCESSION_IDP`)
 * and assigns sequential AI Priority Orders (`1..N`) + auto-enriched NIKs.
 */
export async function evaluateAndRankTargetByAi(params: {
  targetId: string;
  requestedBy: string;
  performedBy?: string;
  forceRefresh?: boolean;
  precomputedCandidates?: Record<
    string,
    { aiScore: number; readiness: ReadinessLevel; resolvedNik?: string }
  >;
}) {
  const target = await prisma.successionTarget.findUnique({
    where: { id: params.targetId },
    include: {
      candidates: {
        where: { status: "ACTIVE" },
        orderBy: [{ priorityOrder: "asc" }, { name: "asc" }],
      },
    },
  });

  if (!target) {
    throw new Error("Target posisi incumbent tidak ditemukan.");
  }

  const [nikLookup, employees] = await Promise.all([
    buildEmployeeNikLookup([target]),
    listEmployeeMaster().catch(() => [] as EmployeeMaster[]),
  ]);
  const resolvedIncumbentNik = isCleanNik(target.incumbentNik)
    ? target.incumbentNik.trim()
    : resolveNikFromLookup(nikLookup, target.incumbentName);

  if (!isCleanNik(target.incumbentNik) && resolvedIncumbentNik) {
    await prisma.successionTarget.update({
      where: { id: target.id },
      data: { incumbentNik: resolvedIncumbentNik },
    });
  }

  const scoreOverrides: Record<string, number> = {};
  const batchSize = 3;

  for (let i = 0; i < target.candidates.length; i += batchSize) {
    const batch = target.candidates.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (cand) => {
        const precomputed = params.precomputedCandidates?.[cand.id];
        if (precomputed) {
          scoreOverrides[cand.id] = precomputed.aiScore;
          return;
        }

        const lookupNik = isCleanNik(cand.nik)
          ? cand.nik.trim()
          : resolveNikFromLookup(nikLookup, cand.name);

        const aiEval = await evaluateSuccessorReadinessByAi({
          successorName: cand.name,
          successorNik: lookupNik,
          targetPositionTitle: target.positionTitle,
          requestedBy: params.requestedBy,
          forceRefresh: params.forceRefresh ?? false,
          preloadedEmployees: employees,
        });

        scoreOverrides[cand.id] = aiEval.aiScore;
        const finalNik = aiEval.resolvedNik ?? lookupNik ?? cand.nik;
        const readinessChanged = cand.readiness !== aiEval.readiness;

        if (readinessChanged || (!isCleanNik(cand.nik) && isCleanNik(finalNik))) {
          await prisma.successionCandidate.update({
            where: { id: cand.id },
            data: {
              readiness: aiEval.readiness,
              ...(isCleanNik(finalNik) ? { nik: finalNik } : {}),
            },
          });
        }

        if (readinessChanged) {
          await prisma.successionCandidateHistory.create({
            data: {
              targetId: target.id,
              candidateId: cand.id,
              candidateNik: finalNik,
              candidateName: cand.name,
              targetPosition: target.positionTitle,
              targetIncumbent: target.incumbentName,
              actionType: "READINESS_UPDATED",
              periodYear: cand.periodYear,
              previousReadiness: cand.readiness,
              newReadiness: aiEval.readiness,
              previousPriority: cand.priorityOrder,
              newPriority: cand.priorityOrder,
              performedBy: params.performedBy || "HR Administrator",
              notes: `Evaluasi AI & Generate IDP Pool Incumbent: ${
                aiEval.readiness === "READY_NOW" ? "Ready Now" : "Ready Later"
              } (AI Score ${aiEval.aiScore}/100).`,
            },
          });
        }
      })
    );
  }

  const ranked = await recalculateTargetPriorityOrdersByAi({
    targetId: target.id,
    performedBy: params.performedBy,
    aiScoreOverrides: scoreOverrides,
    recordHistory: true,
  });

  return {
    targetIncumbentName: target.incumbentName,
    targetPositionTitle: target.positionTitle,
    evaluatedCount: target.candidates.length,
    ranked,
  };
}
