import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarDays,
  FileCheck2,
  GitCompareArrows,
  GraduationCap,
  MapPin,
  Milestone,
  Sparkles,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatDate, getInitials } from "@/lib/utils";
import { listEmployeeMaster, resolveEmployeeForSession } from "@/lib/services/hr-modules.service";
import { getLatestTalentAiAnalysisForEmployee } from "@/lib/services/talent-ai.service";
import { listEmployeeTrainingRequests } from "@/lib/services/training-catalog.service";

type CareerRecommendation = {
  rank: number;
  targetPosition: string;
  pathType: string;
  aiFitScore: number;
  readiness: string;
};

type CareerPathResult = {
  summary?: string;
  recommendations?: CareerRecommendation[];
};

type SkillGapResult = {
  readinessCategory?: string;
  summary?: string;
  prioritySkillGaps?: Array<{ skillName: string; gap: number }>;
};

export async function EmployeeDashboard({
  user,
}: {
  user: { id: string; name: string; email: string; role: string; nik?: string | null };
}) {
  const [allEmployees, profile, allTrainingRequests] = await Promise.all([
    listEmployeeMaster(),
    prisma.profile.findUnique({ where: { userId: user.id } }),
    listEmployeeTrainingRequests(),
  ]);

  const employee = resolveEmployeeForSession(allEmployees, user);

  const [careerPathAnalysis, currentGapAnalysis] = employee
    ? await Promise.all([
        getLatestTalentAiAnalysisForEmployee({
          analysisType: "CAREER_PATH",
          employeeId: employee.profileId,
        }),
        getLatestTalentAiAnalysisForEmployee({
          analysisType: "SKILL_GAP",
          employeeId: employee.profileId,
        }),
      ])
    : [null, null];

  const myTrainings = employee
    ? allTrainingRequests.filter(
        (r) =>
          r.employeePersonnelNumber === employee.employeeId ||
          r.employeeName.toLowerCase().trim() === employee.name.toLowerCase().trim()
      )
    : [];
  const approvedTrainings = myTrainings.filter(
    (r) =>
      r.status === "APPROVED_BY_LEADER" ||
      r.status === "REGISTERED" ||
      r.status === "COMPLETED"
  ).length;

  const careerResult = (careerPathAnalysis?.result ?? null) as CareerPathResult | null;
  const topRecommendations = [...(careerResult?.recommendations ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 3);

  const gapResult = (currentGapAnalysis?.result ?? null) as SkillGapResult | null;
  const priorityGaps = (gapResult?.prioritySkillGaps ?? []).slice(0, 4);

  const displayName = employee?.name || user.name;
  const displayPosition = employee?.currentPosition || profile?.position || "Karyawan";
  const displayOrg = employee
    ? `${employee.division} / ${employee.department}`
    : profile?.department || "PT Berau Coal";
  const hasCv = Boolean(profile?.cvUrl);
  const hasPhoto = Boolean(profile?.photoUrl);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="h-14 w-14 border border-white/20">
              <AvatarFallback className="bg-emerald-500/20 text-emerald-200 text-lg font-semibold">
                {getInitials(displayName)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Portal Karyawan
              </p>
              <h1 className="text-xl font-bold sm:text-2xl">{displayName}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                <span className="flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5 text-emerald-400" />
                  {displayPosition}
                </span>
                <span className="flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-emerald-400" />
                  {displayOrg}
                </span>
                {employee?.employeeId && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                    NIK {employee.employeeId}
                  </span>
                )}
                {(employee?.joinDate || profile?.joinDate) && (
                  <span className="flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-emerald-400" />
                    Bergabung {formatDate(employee?.joinDate || profile?.joinDate)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary" className="gap-1.5">
              <Link href="/career-path">
                <Milestone className="h-3.5 w-3.5" />
                Career Path
              </Link>
            </Button>
            <Button
              asChild
              size="sm"
              className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-500"
            >
              <Link href="/current-gap">
                <GitCompareArrows className="h-3.5 w-3.5" />
                Current Gap
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/career-path" className="group">
          <Card className="h-full transition-colors group-hover:border-emerald-300">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Career Path AI</span>
                <Milestone className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-lg font-bold text-slate-900 truncate">
                {topRecommendations[0]?.targetPosition ?? "Belum Dianalisis"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {topRecommendations[0]
                  ? `Top Fit Score: ${topRecommendations[0].aiFitScore}%`
                  : "Klik untuk generate rekomendasi karier"}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/current-gap" className="group">
          <Card className="h-full transition-colors group-hover:border-emerald-300">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Current Gap AI</span>
                <GitCompareArrows className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-lg font-bold text-slate-900 truncate">
                {gapResult?.readinessCategory || "Belum Dianalisis"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {gapResult
                  ? `${priorityGaps.length} area gap prioritas teridentifikasi`
                  : "Klik untuk analisis kesiapan posisi"}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/trainings" className="group">
          <Card className="h-full transition-colors group-hover:border-emerald-300">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Pengajuan Training</span>
                <GraduationCap className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-lg font-bold text-slate-900">
                {myTrainings.length} Pengajuan
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {approvedTrainings} disetujui / selesai
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href={profile ? "/profile/edit" : "/trainings"} className="group">
          <Card className="h-full transition-colors group-hover:border-emerald-300">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Dokumen Profil</span>
                <FileCheck2 className="h-4 w-4 text-sky-600" />
              </div>
              <p className="mt-2 text-lg font-bold text-slate-900">
                {hasCv && hasPhoto ? "Lengkap" : hasCv || hasPhoto ? "Sebagian" : "Belum Diunggah"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                CV: {hasCv ? "Ada" : "Belum"} · Foto: {hasPhoto ? "Ada" : "Belum"}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  Rekomendasi Career Path (AI)
                </CardTitle>
                <CardDescription>
                  Ringkasan opsi jalur karier teratas dari hasil analisis AI Anda.
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm" className="gap-1 text-xs">
                <Link href="/career-path">
                  Lihat Detail <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {topRecommendations.length > 0 ? (
                <div className="space-y-3">
                  {topRecommendations.map((rec) => (
                    <div
                      key={`${rec.rank}-${rec.targetPosition}`}
                      className="flex flex-col gap-2 rounded-lg border bg-slate-50/60 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[11px] font-bold">
                            #{rec.rank}
                          </Badge>
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {rec.targetPosition}
                          </p>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {rec.pathType === "NEXT_ROLE"
                            ? "Promosi Vertikal (Next Role)"
                            : rec.pathType === "LATERAL_ENRICHMENT"
                              ? "Pengayaan Lateral"
                              : "Jalur Jangka Panjang"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="w-24">
                          <div className="flex justify-between text-xs font-semibold mb-1">
                            <span>Fit</span>
                            <span>{rec.aiFitScore}%</span>
                          </div>
                          <Progress value={rec.aiFitScore} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  Belum ada hasil AI Career Path. Buka menu{" "}
                  <Link href="/career-path" className="font-semibold text-emerald-700 hover:underline">
                    Career Path
                  </Link>{" "}
                  untuk men-generate rekomendasi jalur karier Anda.
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <GitCompareArrows className="h-4 w-4 text-indigo-600" />
                  Priority Current Gap (AI)
                </CardTitle>
                <CardDescription>
                  Area pengembangan utama untuk posisi Anda saat ini.
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm" className="gap-1 text-xs">
                <Link href="/current-gap">
                  Lihat Detail <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {priorityGaps.length > 0 ? (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {priorityGaps.map((gap, idx) => (
                    <div
                      key={`${gap.skillName}-${idx}`}
                      className="rounded-lg border bg-amber-50/50 border-amber-200/80 p-3"
                    >
                      <p className="text-sm font-semibold text-slate-900">{gap.skillName}</p>
                      <p className="mt-0.5 text-xs text-amber-800">Gap Level: {gap.gap}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  Belum ada analisis Current Gap. Buka menu{" "}
                  <Link href="/current-gap" className="font-semibold text-emerald-700 hover:underline">
                    Current Gap
                  </Link>{" "}
                  untuk menjalankan analisis AI posisi Anda.
                </div>
              )}
            </CardContent>
          </Card>
      </div>
    </div>
  );
}
