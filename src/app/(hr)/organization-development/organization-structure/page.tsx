import { Building, Database, ShieldCheck } from "lucide-react";
import { HrCoreOrgChart } from "@/components/admin/hr-core-org-chart";
import { ReportingStructureView } from "@/components/admin/reporting-structure-view";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import { Card, CardContent } from "@/components/ui/card";
import { getOrganizationStructureForest } from "@/lib/services/organization-structure.service";
import { getReportingStructure } from "@/lib/services/reporting-structure.service";

export const metadata = { title: "Struktur Organisasi - Harmoni" };
export const dynamic = "force-dynamic";

import { requireAuth } from "@/lib/session";
import { getLeaderSubordinateScope } from "@/lib/services/leader-scope.service";

export default async function OrganizationStructurePage() {
  const session = await requireAuth();
  const [forest, reportingData, leaderScope] = await Promise.all([
    getOrganizationStructureForest(),
    getReportingStructure(),
    getLeaderSubordinateScope(session.user),
  ]);
  if (leaderScope.isLeaderScoped) {
    reportingData.roots = leaderScope.subtreeRoot ? [leaderScope.subtreeRoot] : [];
    reportingData.totalEmployees = leaderScope.subtreeRoot
      ? leaderScope.subtreeRoot.totalSubordinatesCount + 1
      : 0;
  }
  const integrated = forest.source === "HR_CORE";

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Organization Development"
        title="Struktur Organisasi"
        description="Hierarki resmi: Direktorat, Divisi, Departemen, Posisi, dan Pemegang Jabatan."
        icon={Building}
      />

      {integrated ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Info icon={Database} label="Sumber" value="HR Core · SAP OM/SWP" />
          <Info icon={ShieldCheck} label="Status" value="Terintegrasi · read-only" />
          <Info icon={Building} label="Bentuk struktur" value="Forest · multi-root" />
        </div>
      ) : reportingData.source === "BIGQUERY" ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Info icon={Database} label="Sumber Data" value={`BigQuery Live Mirror (SAP OM)${reportingData.latestPeriod ? ` · Periode ${reportingData.latestPeriod}` : ""}`} />
          <Info icon={ShieldCheck} label="Status Sinkronisasi" value="Dinamis · Otomatis dari SAP" />
          <Info icon={Building} label="Bentuk Hirarki" value="Top-Down Command Tree" />
        </div>
      ) : null}

      {integrated ? (
        <HrCoreOrgChart
          roots={forest.roots}
          totalUnits={forest.totalUnits}
          businessUnits={forest.businessUnits}
          snapshot={forest.snapshot}
          source={forest.source}
        />
      ) : (
        <ReportingStructureView data={reportingData} />
      )}
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <Card><CardContent className="flex items-center gap-3 p-4"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Icon className="h-5 w-5" /></span><span><span className="block text-xs text-muted-foreground">{label}</span><span className="block text-sm font-bold">{value}</span></span></CardContent></Card>
  );
}
