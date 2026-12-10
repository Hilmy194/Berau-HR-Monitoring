import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { requireAuth } from "@/lib/session";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import { getPresentationSessionDetail } from "@/lib/services/panelist-presentation.service";
import { PANELIST_DIMENSIONS } from "@/lib/panelist-coaching-criteria";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function scoreTextLabel(score: number | undefined) {
  if (score === 4) return "4 · Baik Sekali";
  if (score === 3) return "3 · Baik";
  if (score === 2) return "2 · Cukup";
  if (score === 1) return "1 · Kurang";
  return "-";
}

function scoreBadgeStyle(score: number | undefined) {
  if (score === 4) return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (score === 3) return "border-blue-200 bg-blue-50 text-blue-800";
  if (score === 2) return "border-amber-200 bg-amber-50 text-amber-800";
  if (score === 1) return "border-rose-200 bg-rose-50 text-rose-800";
  return "border-slate-200 bg-slate-50 text-slate-400";
}

export const metadata = {
  title: "Detail Jawaban Keseluruhan Presentasi - Harmoni",
};

export default async function PresentationResponsesDetailPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const session = await requireAuth();
  if (
    !isRoutePermitted(
      "/panelist-presentation",
      session.user.role,
      session.user.allowedRoutes
    )
  ) {
    redirect("/admin");
  }

  const { sessionId } = await params;
  const detail = await getPresentationSessionDetail(sessionId);
  if (!detail) notFound();

  const questionAvgMap = new Map(
    detail.questionAverages.map((q) => [q.key, q.average])
  );

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Detail Jawaban Panelis"
        title={`Jawaban Keseluruhan — ${detail.participantName}`}
        description={`Rincian skor 21 pertanyaan per kategori dan catatan kualitatif dari ${detail.submittedCount} panelist (${detail.presentationType} · ${detail.presentationDate}).`}
        icon={ClipboardList}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
          <Link href={`/panelist-presentation/${detail.id}`}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Page Summary
          </Link>
        </Button>
        <Badge variant="outline" className="text-xs font-semibold">
          Rata-rata Keseluruhan: {detail.overallAverage.toFixed(2)} / 4.00
        </Badge>
      </div>

      {detail.evaluations.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Belum ada jawaban penilaian panelist yang masuk untuk sesi ini.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Matrix Table of All 21 Questions x All Panelists */}
          <Card className="border-slate-200 bg-white shadow-2xs overflow-hidden">
            <CardHeader className="border-b bg-slate-50/80 pb-3">
              <CardTitle className="text-sm font-bold text-slate-900">
                Matriks Jawaban Keseluruhan (21 Kriteria × {detail.evaluations.length} Panelis)
              </CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 text-[11px] font-bold uppercase text-slate-600 border-b">
                  <tr>
                    <th className="p-3 min-w-[280px]">Kategori &amp; Pertanyaan</th>
                    <th className="p-3 text-center w-24">Rata-rata</th>
                    {detail.evaluations.map((ev) => (
                      <th key={ev.id} className="p-3 min-w-[140px]">
                        <div>{ev.panelistName}</div>
                        <div className="text-[10px] font-normal text-slate-500">
                          Skor: {ev.averageScore.toFixed(2)}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {PANELIST_DIMENSIONS.map((dim) => (
                    <>
                      <tr key={dim.id} className="bg-emerald-50/50">
                        <td
                          colSpan={2 + detail.evaluations.length}
                          className="px-3 py-2 font-bold text-emerald-900"
                        >
                          {dim.title}
                        </td>
                      </tr>
                      {dim.criteria.map((crit) => {
                        const avg = questionAvgMap.get(crit.key) ?? 0;
                        return (
                          <tr key={crit.key} className="hover:bg-slate-50/70">
                            <td className="p-3 font-medium text-slate-800">
                              {crit.label}
                            </td>
                            <td className="p-3 text-center font-mono font-bold text-slate-900">
                              {avg > 0 ? avg.toFixed(2) : "-"}
                            </td>
                            {detail.evaluations.map((ev) => {
                              const val = ev.scores[crit.key];
                              return (
                                <td key={`${crit.key}-${ev.id}`} className="p-3">
                                  <span
                                    className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${scoreBadgeStyle(
                                      val
                                    )}`}
                                  >
                                    {scoreTextLabel(val)}
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Qualitative Notes per Panelist */}
          <div className="grid gap-4 md:grid-cols-2">
            {detail.evaluations.map((ev) => (
              <Card key={ev.id} className="border-slate-200 bg-white shadow-2xs">
                <CardHeader className="border-b bg-slate-50/70 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm font-bold text-slate-900">
                        Panelist: {ev.panelistName}
                      </CardTitle>
                      <p className="text-[11px] text-slate-500">
                        Tanggal: {ev.presentationDate}
                      </p>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs border-emerald-200 bg-emerald-50 text-emerald-800">
                      {ev.averageScore.toFixed(2)} / 4.00
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-4 space-y-2.5 text-xs">
                  <div>
                    <span className="font-bold text-slate-700">Kesimpulan: </span>
                    <Badge variant="outline" className="ml-1 text-[11px]">
                      {ev.conclusion}
                    </Badge>
                  </div>
                  <div>
                    <p className="font-bold text-emerald-700">Kekuatan (Strength):</p>
                    <p className="mt-0.5 text-slate-700">{ev.strength || "-"}</p>
                  </div>
                  <div>
                    <p className="font-bold text-amber-700">
                      Hal yang perlu dikembangkan (Weakness):
                    </p>
                    <p className="mt-0.5 text-slate-700">{ev.weakness || "-"}</p>
                  </div>
                  <div>
                    <p className="font-bold text-slate-700">Catatan Tambahan:</p>
                    <p className="mt-0.5 text-slate-600 italic">
                      {ev.additionalNote || "-"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
