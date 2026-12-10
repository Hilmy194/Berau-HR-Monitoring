"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, ClipboardCheck, Loader2, Send } from "lucide-react";
import {
  ALL_CRITERIA_KEYS,
  CONCLUSION_OPTIONS,
  PANELIST_DIMENSIONS,
  RATING_OPTIONS,
  ratingValueToLabel,
} from "@/lib/panelist-coaching-criteria";
import type { PresentationSessionSummary } from "@/lib/services/panelist-presentation.service";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function PanelistScoringView({
  session,
  currentUserName,
  currentUserEmail,
}: {
  session: PresentationSessionSummary;
  currentUserName: string;
  currentUserEmail: string;
}) {
  const router = useRouter();
  const normalizedEmail = currentUserEmail.trim().toLowerCase();
  const normalizedName = currentUserName.trim().toLowerCase();

  const myAssignment = session.assignments.find(
    (a) =>
      (normalizedEmail && (a.panelistEmail || "").trim().toLowerCase() === normalizedEmail) ||
      (normalizedName && a.panelistName.trim().toLowerCase() === normalizedName)
  );

  const [submitted, setSubmitted] = useState(myAssignment?.status === "SUBMITTED");
  const [scores, setScores] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const k of ALL_CRITERIA_KEYS) init[k] = 3;
    return init;
  });
  const [strength, setStrength] = useState("");
  const [weakness, setWeakness] = useState("");
  const [conclusion, setConclusion] = useState<string>(CONCLUSION_OPTIONS[0]);
  const [additionalNote, setAdditionalNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const liveAverage = useMemo(() => {
    const vals = ALL_CRITERIA_KEYS.map((k) => scores[k] ?? 0).filter((v) => v >= 1 && v <= 4);
    if (vals.length === 0) return 0;
    return Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2));
  }, [scores]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted) {
      toast.info("Anda sudah mengirimkan penilaian untuk sesi ini.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/presentation/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          presentationDate: session.presentationDate,
          panelistName: myAssignment?.panelistName || currentUserName,
          panelistEmail: currentUserEmail,
          participantName: session.participantName,
          participantDept: session.participantDept,
          scores,
          strength,
          weakness,
          conclusion,
          additionalNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan penilaian presentasi");
      }

      setSubmitted(true);
      toast.success(`Penilaian untuk ${session.participantName} berhasil dikirim.`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="border-slate-200 shadow-xs">
      <CardHeader className="border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="h-4 w-4 text-emerald-700" />
              Form Penilaian Presentasi — {session.participantName}
            </CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              {session.presentationType} · {session.participantDept} · {session.presentationDate}
              {session.presentationTime ? ` (${session.presentationTime})` : ""}
              {session.location ? ` · ${session.location}` : ""}
              {session.title ? ` · ${session.title}` : ""}
            </p>
          </div>
          {!submitted && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
              Rata-rata Sementara: {liveAverage.toFixed(2)} / 4.00 ({ratingValueToLabel(liveAverage)})
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        {submitted ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50/70 px-6 py-12 text-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-600" />
            <p className="mt-3 text-sm font-bold text-emerald-950">
              Penilaian untuk {session.participantName} sudah Anda kirim.
            </p>
            <p className="mt-1 text-xs text-emerald-800">
              Hasil penilaian telah direkam ke sistem monitoring HR. Terima kasih atas partisipasi Anda sebagai panelist.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">Nama Penilai (Panelist)</p>
                <Input value={myAssignment?.panelistName || currentUserName} readOnly className="mt-1 bg-white" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">Nama Peserta</p>
                <Input value={session.participantName} readOnly className="mt-1 bg-white" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">Departemen / Tanggal</p>
                <Input
                  value={`${session.participantDept} (${session.presentationDate})`}
                  readOnly
                  className="mt-1 bg-white"
                />
              </div>
            </div>

            {PANELIST_DIMENSIONS.map((dim) => (
              <div key={dim.id} className="space-y-3 rounded-xl border border-slate-200 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  {dim.title}
                </h3>
                <div className="divide-y divide-slate-100">
                  {dim.criteria.map((item) => {
                    const currentVal = scores[item.key] ?? 3;
                    return (
                      <div
                        key={item.key}
                        className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1 lg:flex-row lg:items-center lg:justify-between"
                      >
                        <p className="text-sm text-slate-700">{item.label}</p>
                        <div className="flex flex-wrap gap-1.5 shrink-0">
                          {RATING_OPTIONS.map((opt) => {
                            const active = currentVal === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                  setScores((prev) => ({ ...prev, [item.key]: opt.value }))
                                }
                                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                                  active
                                    ? "border-emerald-700 bg-emerald-700 text-white shadow-2xs"
                                    : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:bg-emerald-50"
                                }`}
                              >
                                {opt.value} · {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Strength (Kelebihan Utama Peserta)
                </label>
                <textarea
                  rows={3}
                  value={strength}
                  onChange={(e) => setStrength(e.target.value)}
                  placeholder="Tuliskan poin kekuatan utama peserta saat presentasi..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 p-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Area of Improvement / Weakness
                </label>
                <textarea
                  rows={3}
                  value={weakness}
                  onChange={(e) => setWeakness(e.target.value)}
                  placeholder="Tuliskan hal yang perlu ditingkatkan peserta..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 p-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Kesimpulan Rekomendasi Panelist *
                </label>
                <select
                  value={conclusion}
                  onChange={(e) => setConclusion(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {CONCLUSION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Catatan Tambahan (Opsional)
                </label>
                <Input
                  value={additionalNote}
                  onChange={(e) => setAdditionalNote(e.target.value)}
                  placeholder="Catatan tambahan untuk HR..."
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                disabled={submitting}
                className="gap-2 bg-emerald-700 hover:bg-emerald-800"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Mengirim Penilaian...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Submit Penilaian Presentasi
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
