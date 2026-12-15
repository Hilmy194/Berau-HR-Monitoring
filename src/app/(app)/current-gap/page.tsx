import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { GitCompareArrows } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import { TalentAiPanel } from "@/components/admin/talent-ai-panel";
import { listEmployeeMaster, resolveEmployeeForSession } from "@/lib/services/hr-modules.service";
import { getTalentPositionAiProfile } from "@/lib/services/od-talent-matching.service";
import { getLatestTalentAiAnalysisForEmployee } from "@/lib/services/talent-ai.service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Current Gap — Harmoni PT Berau Coal",
};

function meaningfulText(value: string | null | undefined) {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === "-" || trimmed.toLowerCase() === "null") return null;
  return trimmed;
}

export default async function EmployeeCurrentGapPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const allEmployees = await listEmployeeMaster();
  const employee = resolveEmployeeForSession(allEmployees, session.user);

  if (!employee) {
    return (
      <div className="space-y-6">
        <ModuleHero
          eyebrow="Karier Saya"
          title="Current Gap / Skill Needs"
          description="Analisis kesesuaian kemampuan Anda saat ini terhadap role, job description, requirement, dan competency posisi yang sedang dijabat."
          icon={GitCompareArrows}
        />
        <div className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-muted-foreground shadow-sm">
          Akun Anda belum terhubung dengan data master karyawan (Dakar). Hubungi tim HR untuk sinkronisasi NIK atau email karyawan.
        </div>
      </div>
    );
  }

  const [positionProfile, latestAiAnalysis] = await Promise.all([
    getTalentPositionAiProfile(employee.currentPosition),
    getLatestTalentAiAnalysisForEmployee({
      analysisType: "SKILL_GAP",
      employeeId: employee.profileId,
    }),
  ]);

  const competencies = [...employee.currentSkills, ...employee.behavioralSkills].slice(0, 10);
  const evidence = [...employee.projects, ...employee.certifications]
    .flatMap((entry) => entry.split(/\s*;\s*/))
    .map((entry) => entry.trim())
    .filter(Boolean)
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Karier Saya"
        title="Current Gap / Skill Needs"
        description="Analisis kesesuaian kemampuan Anda saat ini terhadap role, responsibilities, job description, requirement, dan competency posisi yang sedang dijabat."
        icon={GitCompareArrows}
      />

      <section className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Employee and Current Role Context
          </p>
          <h2 className="mt-2 text-xl font-bold">{employee.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {employee.currentPosition} / {employee.division} / {employee.department}
          </p>

          <div className="my-4 rounded-lg bg-slate-50 p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Current Role Job Description
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-700">
              {meaningfulText(positionProfile?.jobDescription) ??
                meaningfulText(employee.jobDescription) ??
                "Belum tersedia"}
            </p>
          </div>

          <SkillList
            title="Current Position Requirements"
            items={
              positionProfile?.competencyRequirements.length
                ? positionProfile.competencyRequirements.map(
                    (item) => `${item.competencyName} - S${item.requiredLevel}`
                  )
                : ["Competency requirement resmi belum tersedia"]
            }
            variant="outline"
          />

          {positionProfile?.competencyMapping.status === "INHERITED_FROM_MANAGER" && (
            <p className="mt-2 text-xs text-muted-foreground">
              Role profile acuan: {positionProfile.competencyMapping.sourcePositionName}
            </p>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <SkillList
              title="Employee Competencies"
              items={
                competencies.length ? competencies : ["Competency terstruktur belum tersedia"]
              }
            />
            <EvidenceList
              title="Evidence"
              items={evidence.length ? evidence : ["Belum ada proyek atau sertifikasi tercatat"]}
            />
          </div>
        </div>

        <TalentAiPanel
          analysisType="SKILL_GAP"
          employeeId={employee.profileId}
          targetPosition={positionProfile?.id ?? employee.currentPosition}
          buttonLabel="Analisis Current Gap dengan AI"
          initialAnalysis={latestAiAnalysis}
          analyzeEndpoint="/api/employee/talent-ai/analyze"
        />
      </section>
    </div>
  );
}

function SkillList({
  title,
  items,
  variant = "secondary",
}: {
  title: string;
  items: string[];
  variant?: "secondary" | "outline";
}) {
  return (
    <div className="min-w-0">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, idx) => (
          <Badge
            key={`${title}-${idx}`}
            variant={variant}
            className="h-auto max-w-full whitespace-normal rounded-md px-2.5 py-1 text-left font-normal leading-snug"
          >
            {item}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function EvidenceList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      <ul className="space-y-1.5">
        {items.map((item, idx) => (
          <li
            key={`${title}-${idx}`}
            className="rounded-lg border border-emerald-200/80 bg-emerald-50/60 px-3 py-2 text-xs leading-relaxed text-slate-700"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
