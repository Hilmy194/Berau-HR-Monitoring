import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Milestone } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import { CareerPathAiPanel } from "@/components/admin/career-path-ai-panel";
import { listEmployeeMaster, resolveEmployeeForSession } from "@/lib/services/hr-modules.service";
import { listValidCareerTargetPositionsForAi } from "@/lib/services/career-options-sync.service";
import { getLatestTalentAiAnalysisForEmployee } from "@/lib/services/talent-ai.service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Career Path — Harmoni PT Berau Coal",
};

export default async function EmployeeCareerPathPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const allEmployees = await listEmployeeMaster();
  const employee = resolveEmployeeForSession(allEmployees, session.user);

  if (!employee) {
    return (
      <div className="space-y-6">
        <ModuleHero
          eyebrow="Karier Saya"
          title="Career Path"
          description="Rekomendasi jalur karier berbasis AI sesuai profil kompetensi, pengalaman proyek, dan riwayat karier Anda."
          icon={Milestone}
        />
        <div className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-muted-foreground shadow-sm">
          Akun Anda belum terhubung dengan data master karyawan (Dakar). Hubungi tim HR untuk sinkronisasi NIK atau email karyawan.
        </div>
      </div>
    );
  }

  const [latestAiAnalysis, targetCatalogMeta] = await Promise.all([
    getLatestTalentAiAnalysisForEmployee({
      analysisType: "CAREER_PATH",
      employeeId: employee.profileId,
    }),
    listValidCareerTargetPositionsForAi(employee.profileId, 30),
  ]);

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Karier Saya"
        title={employee.name}
        description={`${employee.currentPosition} / ${employee.directorate} / ${employee.division} / ${employee.department} · ${employee.employeeId}`}
        icon={Milestone}
      />

      <CareerPathAiPanel
        employeeId={employee.profileId}
        initialAnalysis={latestAiAnalysis}
        analyzeEndpoint="/api/employee/talent-ai/analyze"
        showJobDescriptionLink={false}
        targetCatalogMeta={targetCatalogMeta.map((item) => ({
          targetPositionId: item.targetPositionId,
          targetPosition: item.targetPosition,
          targetPsLevel: item.targetPsLevel,
          targetLayer: item.targetLayer,
          targetDirectorate: item.targetDirectorate,
          targetDivision: item.targetDivision,
          targetDepartment: item.targetDepartment,
        }))}
      />
    </div>
  );
}
