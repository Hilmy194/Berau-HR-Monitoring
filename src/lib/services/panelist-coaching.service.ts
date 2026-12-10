import { prisma } from "@/lib/prisma";
import {
  ALL_CRITERIA_KEYS,
  PANELIST_DIMENSIONS,
  ratingValueToLabel,
} from "@/lib/panelist-coaching-criteria";

export interface PanelistEvaluationItem {
  id: string;
  presentationDate: string;
  panelistName: string;
  participantName: string;
  participantKey: string;
  participantDept: string;
  scores: Record<string, number>;
  averageScore: number;
  dimensionAverages: Record<string, number>;
  strength: string;
  weakness: string;
  conclusion: string;
  additionalNote: string;
  createdAt: string;
}

export interface ParticipantAiSummaryData {
  participantKey: string;
  participantName: string;
  evaluationCount: number;
  overallAverage: number;
  summaryText: string;
  strengthsSummary: string;
  weaknessSummary: string;
  recommendation: string;
  modelUsed: string | null;
  updatedAt: string;
}

export interface ParticipantSummaryRow {
  participantKey: string;
  participantName: string;
  departments: string[];
  evaluationCount: number;
  overallAverage: number;
  ratingLabel: string;
  dimensionAverages: Array<{ id: string; title: string; average: number }>;
  conclusionCounts: {
    passed: number;
    needReview: number;
    notPassed: number;
  };
  majorityConclusion: string;
  latestPresentationDate: string;
  evaluations: PanelistEvaluationItem[];
  aiSummary: ParticipantAiSummaryData | null;
}

export function normalizeParticipantKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function computeScoresSummary(scores: Record<string, number>) {
  const validValues = ALL_CRITERIA_KEYS.map((k) => Number(scores[k])).filter(
    (v) => Number.isFinite(v) && v >= 1 && v <= 4
  );
  const averageScore =
    validValues.length > 0
      ? Number(
          (
            validValues.reduce((sum, v) => sum + v, 0) / validValues.length
          ).toFixed(2)
        )
      : 0;

  const dimensionAverages: Record<string, number> = {};
  for (const dim of PANELIST_DIMENSIONS) {
    const vals = dim.criteria
      .map((c) => Number(scores[c.key]))
      .filter((v) => Number.isFinite(v) && v >= 1 && v <= 4);
    dimensionAverages[dim.id] =
      vals.length > 0
        ? Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2))
        : 0;
  }

  return { averageScore, dimensionAverages };
}

export async function createPanelistEvaluation(input: {
  presentationDate: string;
  panelistName: string;
  participantName: string;
  participantDept: string;
  scores: Record<string, number>;
  strength?: string;
  weakness?: string;
  conclusion: string;
  additionalNote?: string;
  submittedById?: string;
}) {
  const { averageScore, dimensionAverages } = computeScoresSummary(input.scores);
  const participantName = input.participantName.trim();
  const participantKey = normalizeParticipantKey(participantName);

  const created = await prisma.panelistCoachingEvaluation.create({
    data: {
      presentationDate: new Date(input.presentationDate),
      panelistName: input.panelistName.trim(),
      participantName,
      participantKey,
      participantDept: input.participantDept.trim() || "-",
      scores: input.scores,
      averageScore,
      dimensionAverages,
      strength: input.strength?.trim() || null,
      weakness: input.weakness?.trim() || null,
      conclusion: input.conclusion.trim(),
      additionalNote: input.additionalNote?.trim() || null,
      submittedById: input.submittedById ?? null,
    },
  });

  return created;
}

export async function getPanelistCoachingDashboard() {
  const [rawEvals, rawSummaries] = await Promise.all([
    prisma.panelistCoachingEvaluation.findMany({
      orderBy: [{ presentationDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.panelistCoachingAiSummary.findMany(),
  ]);

  const aiMap = new Map<string, ParticipantAiSummaryData>();
  for (const s of rawSummaries) {
    aiMap.set(s.participantKey, {
      participantKey: s.participantKey,
      participantName: s.participantName,
      evaluationCount: s.evaluationCount,
      overallAverage: s.overallAverage,
      summaryText: s.summaryText,
      strengthsSummary: s.strengthsSummary,
      weaknessSummary: s.weaknessSummary,
      recommendation: s.recommendation,
      modelUsed: s.modelUsed,
      updatedAt: s.updatedAt.toISOString(),
    });
  }

  const grouped = new Map<string, PanelistEvaluationItem[]>();
  for (const row of rawEvals) {
    const item: PanelistEvaluationItem = {
      id: row.id,
      presentationDate: row.presentationDate.toISOString().slice(0, 10),
      panelistName: row.panelistName,
      participantName: row.participantName,
      participantKey: row.participantKey,
      participantDept: row.participantDept,
      scores: (row.scores as Record<string, number>) ?? {},
      averageScore: row.averageScore,
      dimensionAverages: (row.dimensionAverages as Record<string, number>) ?? {},
      strength: row.strength ?? "",
      weakness: row.weakness ?? "",
      conclusion: row.conclusion,
      additionalNote: row.additionalNote ?? "",
      createdAt: row.createdAt.toISOString(),
    };
    const arr = grouped.get(row.participantKey) ?? [];
    arr.push(item);
    grouped.set(row.participantKey, arr);
  }

  const participants: ParticipantSummaryRow[] = [];
  for (const [participantKey, evals] of grouped.entries()) {
    const evaluationCount = evals.length;
    const overallAverage = Number(
      (
        evals.reduce((sum, e) => sum + e.averageScore, 0) / evaluationCount
      ).toFixed(2)
    );

    const dimensionAverages = PANELIST_DIMENSIONS.map((dim) => {
      const vals = evals
        .map((e) => e.dimensionAverages[dim.id])
        .filter((v) => typeof v === "number" && v > 0);
      const avg =
        vals.length > 0
          ? Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2))
          : 0;
      return { id: dim.id, title: dim.title, average: avg };
    });

    let passed = 0;
    let needReview = 0;
    let notPassed = 0;
    for (const e of evals) {
      const c = e.conclusion.toLowerCase();
      if (c.includes("tidak lolos") || c.includes("not passed")) notPassed++;
      else if (c.includes("mengulang") || c.includes("need review")) needReview++;
      else passed++;
    }

    let majorityConclusion = "Lolos Presentasi (Passed)";
    if (notPassed > passed && notPassed >= needReview) {
      majorityConclusion = "Tidak Lolos Presentasi (Not Passed)";
    } else if (needReview > passed && needReview > notPassed) {
      majorityConclusion = "Mengulang Presentasi (Need Review)";
    }

    const departments = Array.from(
      new Set(evals.map((e) => e.participantDept).filter((d) => d && d !== "-"))
    );

    participants.push({
      participantKey,
      participantName: evals[0].participantName,
      departments: departments.length > 0 ? departments : ["-"],
      evaluationCount,
      overallAverage,
      ratingLabel: ratingValueToLabel(overallAverage),
      dimensionAverages,
      conclusionCounts: { passed, needReview, notPassed },
      majorityConclusion,
      latestPresentationDate: evals[0].presentationDate,
      evaluations: evals,
      aiSummary: aiMap.get(participantKey) ?? null,
    });
  }

  participants.sort((a, b) => b.overallAverage - a.overallAverage);

  const totalEvaluations = rawEvals.length;
  const totalParticipants = participants.length;
  const globalAverage =
    totalEvaluations > 0
      ? Number(
          (
            rawEvals.reduce((s, r) => s + r.averageScore, 0) / totalEvaluations
          ).toFixed(2)
        )
      : 0;
  const passedParticipants = participants.filter((p) =>
    p.majorityConclusion.toLowerCase().includes("lolos presentasi")
  ).length;

  return {
    totalEvaluations,
    totalParticipants,
    globalAverage,
    passRate:
      totalParticipants > 0
        ? Math.round((passedParticipants / totalParticipants) * 100)
        : 0,
    participants,
  };
}

function buildDeterministicSummary(
  participant: ParticipantSummaryRow
): Omit<ParticipantAiSummaryData, "updatedAt"> {
  const sortedDims = [...participant.dimensionAverages].sort(
    (a, b) => b.average - a.average
  );
  const topDim = sortedDims[0];
  const lowDim = sortedDims[sortedDims.length - 1];

  const strengthsList = participant.evaluations
    .map((e) => `${e.panelistName}: ${e.strength}`.trim())
    .filter((s) => !s.endsWith(":"));
  const weaknessList = participant.evaluations
    .map((e) => `${e.panelistName}: ${e.weakness}`.trim())
    .filter((s) => !s.endsWith(":"));
  const notesList = participant.evaluations
    .map((e) => e.additionalNote)
    .filter(Boolean);

  return {
    participantKey: participant.participantKey,
    participantName: participant.participantName,
    evaluationCount: participant.evaluationCount,
    overallAverage: participant.overallAverage,
    summaryText: `${participant.participantName} telah dinilai oleh ${participant.evaluationCount} panelist dengan rata-rata skor keseluruhan ${participant.overallAverage}/4.00 (${participant.ratingLabel}). Dimensi terkuat berada pada ${topDim?.title ?? "-"} (${topDim?.average ?? 0}/4.00), sedangkan dimensi yang paling perlu diperkuat adalah ${lowDim?.title ?? "-"} (${lowDim?.average ?? 0}/4.00). Hasil kesimpulan mayoritas: ${participant.majorityConclusion}.`,
    strengthsSummary:
      strengthsList.length > 0
        ? strengthsList.join(" | ")
        : `Konsisten menunjukkan performa baik pada aspek ${topDim?.title ?? "utama"}.`,
    weaknessSummary:
      weaknessList.length > 0
        ? weaknessList.join(" | ")
        : `Perlu penguatan lanjutan pada aspek ${lowDim?.title ?? "terkait"}.`,
    recommendation:
      notesList.length > 0
        ? `Tindak lanjut coaching: fokus pada penguatan ${lowDim?.title ?? "kompetensi prioritas"} dan menindaklanjuti catatan panelist (${notesList.slice(0, 2).join("; ")}).`
        : `Lanjutkan pendampingan coaching 70:20 pada area ${lowDim?.title ?? "pengembangan"} dan evaluasi progres pada sesi berikutnya.`,
    modelUsed: "deterministic-fallback",
  };
}

export async function generateAndSaveParticipantAiSummary(
  participantKey: string
): Promise<ParticipantAiSummaryData> {
  const dashboard = await getPanelistCoachingDashboard();
  const participant = dashboard.participants.find(
    (p) => p.participantKey === participantKey
  );
  if (!participant) {
    throw new Error("Data penilaian peserta tidak ditemukan.");
  }

  let parsed: Omit<ParticipantAiSummaryData, "updatedAt"> | null = null;

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiModel = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

  if (geminiKey) {
    try {
      const prompt = `Anda adalah HR Talent & Coaching Analyst senior PT Berau Coal.
Buat ringkasan eksekutif dalam Bahasa Indonesia yang padat, objektif, dan profesional berdasarkan hasil penilaian ${participant.evaluationCount} panelist untuk peserta berikut:

Nama Peserta: ${participant.participantName}
Departemen: ${participant.departments.join(", ")}
Rata-rata Skor Keseluruhan: ${participant.overallAverage} / 4.00 (${participant.ratingLabel})
Rata-rata per Dimensi:
${participant.dimensionAverages.map((d) => `- ${d.title}: ${d.average}/4.00`).join("\n")}
Kesimpulan Panelist: Lolos=${participant.conclusionCounts.passed}, Need Review=${participant.conclusionCounts.needReview}, Tidak Lolos=${participant.conclusionCounts.notPassed}

Detail Catatan Panelist:
${participant.evaluations
  .map(
    (e, idx) =>
      `${idx + 1}. Panelist: ${e.panelistName} (${e.presentationDate}) | Skor: ${e.averageScore}/4.00 | Kesimpulan: ${e.conclusion}
   - Kekuatan: ${e.strength || "-"}
   - Area Pengembangan: ${e.weakness || "-"}
   - Catatan Tambahan: ${e.additionalNote || "-"}`
  )
  .join("\n")}

Kembalikan HANYA JSON valid tanpa markdown dengan 4 key berikut:
{
  "summaryText": "Ringkasan menyeluruh performa peserta dari seluruh panelist (2-3 kalimat).",
  "strengthsSummary": "Sintesis kekuatan utama yang paling sering disoroti panelist (1-2 kalimat).",
  "weaknessSummary": "Sintesis area pengembangan/kelemahan utama yang perlu diperbaiki (1-2 kalimat).",
  "recommendation": "Rekomendasi konkret tindak lanjut coaching & action plan (1-2 kalimat)."
}`;

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          geminiModel
        )}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.3,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(30000),
        }
      );

      if (resp.ok) {
        const json = (await resp.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        const aiObj = JSON.parse(text) as {
          summaryText?: string;
          strengthsSummary?: string;
          weaknessSummary?: string;
          recommendation?: string;
        };
        if (aiObj.summaryText) {
          parsed = {
            participantKey: participant.participantKey,
            participantName: participant.participantName,
            evaluationCount: participant.evaluationCount,
            overallAverage: participant.overallAverage,
            summaryText: aiObj.summaryText,
            strengthsSummary: aiObj.strengthsSummary || "-",
            weaknessSummary: aiObj.weaknessSummary || "-",
            recommendation: aiObj.recommendation || "-",
            modelUsed: geminiModel,
          };
        }
      }
    } catch (err) {
      console.warn("[PANELIST_AI_SUMMARY] Fallback to deterministic:", err);
    }
  }

  const finalSummary = parsed ?? buildDeterministicSummary(participant);

  const saved = await prisma.panelistCoachingAiSummary.upsert({
    where: { participantKey: finalSummary.participantKey },
    create: {
      participantKey: finalSummary.participantKey,
      participantName: finalSummary.participantName,
      evaluationCount: finalSummary.evaluationCount,
      overallAverage: finalSummary.overallAverage,
      summaryText: finalSummary.summaryText,
      strengthsSummary: finalSummary.strengthsSummary,
      weaknessSummary: finalSummary.weaknessSummary,
      recommendation: finalSummary.recommendation,
      modelUsed: finalSummary.modelUsed,
    },
    update: {
      participantName: finalSummary.participantName,
      evaluationCount: finalSummary.evaluationCount,
      overallAverage: finalSummary.overallAverage,
      summaryText: finalSummary.summaryText,
      strengthsSummary: finalSummary.strengthsSummary,
      weaknessSummary: finalSummary.weaknessSummary,
      recommendation: finalSummary.recommendation,
      modelUsed: finalSummary.modelUsed,
    },
  });

  return {
    participantKey: saved.participantKey,
    participantName: saved.participantName,
    evaluationCount: saved.evaluationCount,
    overallAverage: saved.overallAverage,
    summaryText: saved.summaryText,
    strengthsSummary: saved.strengthsSummary,
    weaknessSummary: saved.weaknessSummary,
    recommendation: saved.recommendation,
    modelUsed: saved.modelUsed,
    updatedAt: saved.updatedAt.toISOString(),
  };
}
