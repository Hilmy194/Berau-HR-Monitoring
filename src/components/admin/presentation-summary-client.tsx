"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Mail,
  MessageSquareText,
  Search,
  Sparkles,
} from "lucide-react";
import type {
  PresentationAiSummaryView,
  PresentationSessionDetail,
} from "@/lib/services/panelist-presentation.service";
import { PresentationBeritaAcaraButton } from "@/components/admin/presentation-berita-acara-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function scoreColor(val: number) {
  if (val >= 3.25) return "text-emerald-700";
  if (val >= 2.75) return "text-blue-700";
  if (val >= 2.0) return "text-amber-700";
  return "text-rose-700";
}

function scoreBarTheme(val: number) {
  if (val >= 3.25) {
    return {
      bar: "bg-emerald-600",
      badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
      border: "border-l-emerald-500",
    };
  }
  if (val >= 2.75) {
    return {
      bar: "bg-blue-600",
      badge: "border-blue-200 bg-blue-50 text-blue-800",
      border: "border-l-blue-500",
    };
  }
  if (val >= 2.0) {
    return {
      bar: "bg-amber-500",
      badge: "border-amber-200 bg-amber-50 text-amber-800",
      border: "border-l-amber-500",
    };
  }
  return {
    bar: "bg-rose-600",
    badge: "border-rose-200 bg-rose-50 text-rose-800",
    border: "border-l-rose-500",
  };
}

function parseBulletPoints(text: string | null | undefined): string[] {
  if (!text) return [];
  const rawLines = text
    .split(/\n+/)
    .flatMap((line) => {
      const cleaned = line.trim();
      if (!cleaned) return [];
      if (cleaned.includes(" | ")) return cleaned.split(" | ");
      return [cleaned];
    })
    .map((line) => line.replace(/^[•\-*]\s*/, "").trim())
    .filter(Boolean);
  return rawLines;
}

export function PresentationSummaryClient({
  initialDetail,
}: {
  initialDetail: PresentationSessionDetail;
}) {
  const [aiSummary, setAiSummary] = useState<PresentationAiSummaryView | null>(
    initialDetail.aiSummary
  );
  const [generating, setGenerating] = useState(false);
  const [qualSearch, setQualSearch] = useState("");

  const categoryItems = useMemo(
    () => (aiSummary?.categorySummaries ?? []).filter((c) => c.id !== "__notes__"),
    [aiSummary]
  );
  const notesSummaryItem = useMemo(
    () => (aiSummary?.categorySummaries ?? []).find((c) => c.id === "__notes__"),
    [aiSummary]
  );
  const panelistOptionalNotes = useMemo(
    () =>
      initialDetail.evaluations
        .filter((e) => e.additionalNote && e.additionalNote.trim())
        .map((e) => ({ panelistName: e.panelistName, note: e.additionalNote!.trim() })),
    [initialDetail.evaluations]
  );

  async function handleGenerateAi() {
    setGenerating(true);
    try {
      const res = await fetch("/api/presentation/ai-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: initialDetail.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal membuat ringkasan AI.");
      }
      setAiSummary(json.aiSummary);
      toast.success("AI Summary keseluruhan & per kategori berhasil dibuat.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal membuat AI Summary."
      );
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
          <Link href="/panelist-presentation">
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Daftar Presentasi
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <PresentationBeritaAcaraButton
            sessionId={initialDetail.id}
            initialDetail={{ ...initialDetail, aiSummary }}
          />
          <Button
            type="button"
            size="sm"
            disabled={generating || initialDetail.submittedCount === 0}
            onClick={handleGenerateAi}
            className="gap-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {aiSummary ? "Perbarui AI Summary" : "Generate AI Summary"}
          </Button>

          <Button
            asChild
            size="sm"
            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
          >
            <Link href={`/panelist-presentation/${initialDetail.id}/responses`}>
              <ClipboardList className="h-3.5 w-3.5" />
              Detail Jawaban Keseluruhan ({initialDetail.submittedCount})
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Participant & Overall Average Card */}
      <Card className="border-slate-200 bg-white shadow-2xs">
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">
                  {initialDetail.participantName}
                </h2>
                <Badge variant="outline" className="border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800">
                  {initialDetail.presentationType}
                </Badge>
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800">
                  {initialDetail.majorityConclusion}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Departemen: <strong className="text-slate-700">{initialDetail.participantDept}</strong> ·{" "}
                Tanggal: {initialDetail.presentationDate}
                {initialDetail.title ? ` · Topik: ${initialDetail.title}` : ""}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 shrink-0">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center">
                <p className="text-[10px] font-semibold uppercase text-slate-500">
                  Rata-rata Keseluruhan
                </p>
                <p className={`text-2xl font-bold ${scoreColor(initialDetail.overallAverage)}`}>
                  {initialDetail.overallAverage.toFixed(2)}
                  <span className="text-xs font-normal text-slate-500"> / 4.00</span>
                </p>
                <p className="text-[11px] font-medium text-slate-600">
                  {initialDetail.ratingLabel}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center">
                <p className="text-[10px] font-semibold uppercase text-slate-500">
                  Panelis Menilai
                </p>
                <p className="text-2xl font-bold text-slate-900">
                  {initialDetail.submittedCount}
                  <span className="text-xs font-normal text-slate-500">
                    {" "}
                    / {initialDetail.assignedCount || initialDetail.submittedCount}
                  </span>
                </p>
                <p className="text-[11px] text-slate-500">Panelis</p>
              </div>
            </div>
          </div>

          {/* Assigned Panelists Status */}
          {initialDetail.assignments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <span className="text-xs font-semibold text-slate-600">
                Status Panelis:
              </span>
              {initialDetail.assignments.map((a) => (
                <span
                  key={a.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    a.status === "SUBMITTED"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  {a.status === "SUBMITTED" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  {a.panelistName} ·{" "}
                  {a.status === "SUBMITTED" ? "Sudah Menilai" : "Pending"}
                </span>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rata-rata Nilai Per Kategori Pertanyaan */}
      <Card className="border-slate-200 bg-white shadow-2xs">
        <CardHeader className="border-b bg-slate-50/70 pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <BarChart3 className="h-4 w-4 text-emerald-600" />
            Rata-rata Nilai Per Kategori Pertanyaan (Skala 1.00 - 4.00)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {initialDetail.dimensionAverages.map((dim) => {
            const theme = scoreBarTheme(dim.average);
            return (
              <div
                key={dim.id}
                className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 gap-3"
              >
                <p className="text-xs font-bold text-slate-800 leading-snug">
                  {dim.title}
                </p>
                <div className="mt-auto space-y-2">
                  <p className={`text-xl font-bold ${scoreColor(dim.average)}`}>
                    {dim.average.toFixed(2)}{" "}
                    <span className="text-xs font-normal text-slate-500">/ 4.00</span>
                  </p>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${theme.bar}`}
                      style={{ width: `${Math.min(100, (dim.average / 4) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* AI Summary Section (Keseluruhan + Per Kategori) */}
      <Card className="border-violet-200 bg-violet-50/25 shadow-2xs">
        <CardHeader className="border-b border-violet-100 bg-violet-50/60 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-sm font-bold text-violet-950">
              <Sparkles className="h-4 w-4 text-violet-600" />
              Ringkasan Analisis AI (Keseluruhan &amp; Per Kategori Pertanyaan)
            </CardTitle>
            {aiSummary?.modelUsed && (
              <Badge variant="outline" className="border-violet-200 bg-white font-mono text-[10px] text-violet-700">
                {aiSummary.modelUsed}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          {!aiSummary ? (
            <div className="rounded-xl border border-dashed border-violet-200 bg-white p-8 text-center space-y-3">
              <Sparkles className="mx-auto h-8 w-8 text-violet-400" />
              <p className="text-xs text-slate-600">
                {initialDetail.submittedCount === 0
                  ? "Menunggu minimal 1 panelist mengisi nilai sebelum AI Summary dapat dibuat."
                  : "Klik tombol Generate AI Summary untuk membuat ringkasan keseluruhan dan ringkasan per kategori pertanyaan."}
              </p>
              {initialDetail.submittedCount > 0 && (
                <Button
                  type="button"
                  size="sm"
                  disabled={generating}
                  onClick={handleGenerateAi}
                  className="gap-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs"
                >
                  {generating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Generate AI Summary Sekarang
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* Per-Category AI Summary */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Summary AI Per Kategori Pertanyaan (Pilihan Ganda)
                </p>
                <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {categoryItems.map((cat) => {
                    const pct = Math.min(100, Math.max(0, (cat.average / 4) * 100));
                    const theme = scoreBarTheme(cat.average);

                    return (
                      <div
                        key={cat.id}
                        className={`flex flex-col gap-3 border-l-4 ${theme.border} p-4 sm:flex-row sm:items-center sm:gap-5 hover:bg-slate-50/60 transition-colors`}
                      >
                        <div className="sm:w-64 shrink-0 space-y-2">
                          <div className="flex items-center justify-between gap-2 sm:block sm:space-y-1.5">
                            <p className="text-xs font-bold text-slate-900 leading-snug">
                              {cat.title}
                            </p>
                            <Badge variant="outline" className={`font-mono text-[11px] font-semibold ${theme.badge}`}>
                              {cat.average.toFixed(2)} / 4.00
                            </Badge>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${theme.bar}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <p className="flex-1 text-[13px] leading-relaxed text-slate-700">
                          {cat.summary}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Searchable Strengths & Weaknesses (2 Columns) */}
              <div className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Kesimpulan Skill Utama &amp; Area Pengembangan
                  </p>
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={qualSearch}
                      onChange={(e) => setQualSearch(e.target.value)}
                      placeholder="Cari poin kekuatan / pengembangan..."
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-emerald-200 bg-white p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Kekuatan Utama
                    </p>
                    <ul className="mt-2.5 space-y-1.5 text-[13px] text-slate-700">
                      {parseBulletPoints(aiSummary.strengthsSummary)
                        .filter((p) => !qualSearch.trim() || p.toLowerCase().includes(qualSearch.trim().toLowerCase()))
                        .map((point, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                            <span>{point}</span>
                          </li>
                        ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-white p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                      Area Pengembangan
                    </p>
                    <ul className="mt-2.5 space-y-1.5 text-[13px] text-slate-700">
                      {parseBulletPoints(aiSummary.weaknessSummary)
                        .filter((p) => !qualSearch.trim() || p.toLowerCase().includes(qualSearch.trim().toLowerCase()))
                        .map((point, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                            <span>{point}</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Kesimpulan Catatan Tambahan Panelis (Opsional) */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4 text-slate-600" />
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    Kesimpulan Catatan Tambahan Panelis (Opsional)
                  </p>
                </div>
                {notesSummaryItem ? (
                  <ul className="space-y-1 text-[13px] text-slate-700">
                    {parseBulletPoints(notesSummaryItem.summary).map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-500 shrink-0" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                ) : panelistOptionalNotes.length > 0 ? (
                  <ul className="space-y-1 text-[13px] text-slate-700">
                    {panelistOptionalNotes.map((n, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-500 shrink-0" />
                        <span>
                          <strong>{n.panelistName}:</strong> {n.note}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">
                    Tidak ada catatan tambahan opsional dari panelis.
                  </p>
                )}
              </div>

              {/* Single Unified Summary Akhir AI & Tindak Lanjut */}
              <div className="rounded-xl border border-violet-200 bg-white p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                  Summary Akhir AI &amp; Rekomendasi Tindak Lanjut
                </p>
                <ul className="space-y-1.5 text-sm leading-relaxed text-slate-800">
                  {parseBulletPoints(aiSummary.overallSummary).map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-2 h-1.5 w-1.5 rounded-full bg-violet-600 shrink-0" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
