"use client";

import { useState } from "react";
import type { BcOrgStructureData } from "@/lib/services/bc-org-structure.service";
import type { ReportingStructureData } from "@/lib/services/reporting-structure.service";
import { BcOrgHierarchyView } from "@/components/admin/bc-org-hierarchy-view";
import { ReportingStructureView } from "@/components/admin/reporting-structure-view";
import { FolderTree, Network } from "lucide-react";

export function OrgStructureTabs({
  bcData,
  reportingData,
}: {
  bcData: BcOrgStructureData;
  reportingData: ReportingStructureData;
}) {
  const [activeTab, setActiveTab] = useState<"BC_HIERARCHY" | "SAP_REPORTING">(
    "BC_HIERARCHY"
  );

  return (
    <div className="space-y-4">
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
        <button
          type="button"
          onClick={() => setActiveTab("BC_HIERARCHY")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
            activeTab === "BC_HIERARCHY"
              ? "bg-white text-emerald-800 shadow-2xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <FolderTree className="h-4 w-4" />
          Struktur Organisasi BC (SO Update 7 Level)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("SAP_REPORTING")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
            activeTab === "SAP_REPORTING"
              ? "bg-white text-emerald-800 shadow-2xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Network className="h-4 w-4" />
          Reporting Line (SAP / BigQuery)
        </button>
      </div>

      {activeTab === "BC_HIERARCHY" ? (
        <BcOrgHierarchyView data={bcData} />
      ) : (
        <ReportingStructureView data={reportingData} />
      )}
    </div>
  );
}
