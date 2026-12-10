import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Presentation,
} from "lucide-react";
import { requireAuth } from "@/lib/session";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { getLeaderSubordinateScope } from "@/lib/services/leader-scope.service";
import { getPresentationDashboardMetrics } from "@/lib/services/dashboard-analytics.service";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PresentationDashboardCharts } from "./presentation-charts";

export const metadata = {
  title: "Dashboard Presentation - Harmoni",
};

export default async function DashboardMonitoringPresentationPage() {
  const session = await requireAuth();
  if (
    !isRoutePermitted(
      "/dashboard-monitoring/presentation",
      session.user.role,
      session.user.allowedRoutes
    )
  ) {
    redirect("/admin");
  }

  const leaderScope = await getLeaderSubordinateScope(session.user);
  const data = await getPresentationDashboardMetrics(leaderScope);

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Dashboard Modul"
        title="Presentation &amp; Panelist Evaluation"
        description="Monitoring hasil penilaian presentasi karyawan (Coaching, Assessment, Promotion), tingkat kelulusan, performa 5 dimensi penilaian, serta kepatuhan pengisian panelist."
        icon={Presentation}
        className="w-full"
      />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Presentation className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{data.totalSessions}</p>
              <p className="text-xs text-muted-foreground">
                Total Sesi ({data.evaluatedSessions} sudah dinilai)
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{data.passRate}%</p>
              <p className="text-xs text-muted-foreground">Tingkat Kelulusan (Passed)</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">
                {data.overallAverage.toFixed(2)}{" "}
                <span className="text-xs font-normal text-slate-500">/ 4.00</span>
              </p>
              <p className="text-xs text-muted-foreground">Rata-rata Skor Keseluruhan</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{data.completionRate}%</p>
              <p className="text-xs text-muted-foreground">
                Form Panelist ({data.totalSubmittedForms}/{data.totalAssignedPanelists})
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <PresentationDashboardCharts
        conclusionDistribution={data.conclusionDistribution}
        dimensionAverages={data.dimensionAverages}
        typeBreakdown={data.typeBreakdown}
        departmentBreakdown={data.departmentBreakdown}
      />

      {/* Actionable Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Peserta Butuh Tindak Lanjut */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Sesi Butuh Tindak Lanjut ({data.attentionSessions.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Peserta dengan status Mengulang / Tidak Lolos atau masih menunggu penilaian panelist
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.attentionSessions.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Semua sesi presentasi telah selesai dengan status Lolos.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.attentionSessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {s.participantName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {s.presentationType} · {s.participantDept} · {s.presentationDate}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="text-[10px]">
                          {s.majorityConclusion}
                        </Badge>
                        <span className="text-[11px] text-slate-500">
                          {s.submittedCount > 0
                            ? `Skor ${s.overallAverage.toFixed(2)}/4.00`
                            : `${s.submittedCount}/${s.assignedCount} Panelist`}
                        </span>
                      </div>
                    </div>
                    <Button asChild size="sm" variant="outline" className="h-8 gap-1 text-xs">
                      <Link href={`/panelist-presentation/${s.id}`}>
                        Detail <ArrowRight className="h-3 w-3" />
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Panelist Belum Menilai */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Clock className="h-4 w-4 text-rose-600" />
              Panelist Belum Menilai ({data.pendingPanelists.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Daftar panelist yang masih memiliki tugas penilaian berstatus Pending
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.pendingPanelists.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Semua panelist telah mengirimkan penilaiannya.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.pendingPanelists.map((p, idx) => (
                  <div
                    key={`${p.panelistName}-${idx}`}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {p.panelistName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {p.panelistEmail || "Email belum diisi"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600 truncate">
                        Peserta: {p.participants.join(", ")}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="shrink-0 border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold"
                    >
                      {p.pendingCount} Pending
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
