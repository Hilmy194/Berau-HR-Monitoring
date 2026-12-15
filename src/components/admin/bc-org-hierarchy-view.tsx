"use client";

import { useMemo, useState } from "react";
import type {
  BcOrgLevel,
  BcOrgPositionNode,
  BcOrgStructureData,
  BcOrgUnitNode,
} from "@/lib/services/bc-org-structure.service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Crown,
  Download,
  FolderTree,
  Layers,
  Loader2,
  Minimize2,
  Maximize2,
  Search,
  UserCheck,
  UserX,
  Users,
  Briefcase,
} from "lucide-react";
import { toast } from "sonner";
import { exportBcOrgTreePdf } from "@/lib/utils/org-tree-pdf";

const LEVEL_STYLES: Record<
  BcOrgLevel,
  { badge: string; border: string; accent: string }
> = {
  DIRECTORATE: {
    badge: "border-emerald-300 bg-emerald-50 text-emerald-800",
    border: "border-l-4 border-l-emerald-600",
    accent: "text-emerald-700",
  },
  DIVISION: {
    badge: "border-blue-300 bg-blue-50 text-blue-800",
    border: "border-l-4 border-l-blue-500",
    accent: "text-blue-700",
  },
  SUB_DIVISION: {
    badge: "border-indigo-300 bg-indigo-50 text-indigo-800",
    border: "border-l-4 border-l-indigo-500",
    accent: "text-indigo-700",
  },
  DEPARTMENT: {
    badge: "border-amber-300 bg-amber-50 text-amber-800",
    border: "border-l-4 border-l-amber-500",
    accent: "text-amber-700",
  },
  SECTION: {
    badge: "border-purple-300 bg-purple-50 text-purple-800",
    border: "border-l-4 border-l-purple-500",
    accent: "text-purple-700",
  },
  UNIT: {
    badge: "border-teal-300 bg-teal-50 text-teal-800",
    border: "border-l-4 border-l-teal-500",
    accent: "text-teal-700",
  },
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function EmployeeAvatar({ nik, name, isVacant }: { nik: string; name: string; isVacant: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (isVacant) {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600">
        <UserX className="h-4 w-4" />
      </div>
    );
  }

  if (nik && !imgFailed) {
    return (
      <img
        src={`/api/employee-photos/${encodeURIComponent(nik)}`}
        alt={name}
        onError={() => setImgFailed(true)}
        className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover bg-slate-100"
      />
    );
  }

  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700">
      {getInitials(name) || "?"}
    </div>
  );
}

function filterUnitTree(
  node: BcOrgUnitNode,
  query: string,
  buFilter: string,
  statusFilter: string
): BcOrgUnitNode | null {
  const q = query.trim().toLowerCase();

  const unitSelfMatches =
    !q || node.name.toLowerCase().includes(q) || node.levelLabel.toLowerCase().includes(q);

  const matchingPositions = node.positions.filter((pos) => {
    if (buFilter !== "ALL" && pos.bu !== buFilter) return false;
    if (statusFilter === "FILLED" && pos.isVacant) return false;
    if (statusFilter === "VACANT" && !pos.isVacant) return false;
    if (statusFilter === "HEAD" && !pos.isHead) return false;
    if (!q) return true;
    if (unitSelfMatches) return true;
    return (
      pos.name.toLowerCase().includes(q) ||
      pos.nik.toLowerCase().includes(q) ||
      pos.position.toLowerCase().includes(q) ||
      pos.unit.toLowerCase().includes(q) ||
      pos.section.toLowerCase().includes(q) ||
      pos.department.toLowerCase().includes(q) ||
      pos.subDivision.toLowerCase().includes(q) ||
      pos.division.toLowerCase().includes(q) ||
      pos.directorate.toLowerCase().includes(q) ||
      pos.company.toLowerCase().includes(q)
    );
  });

  const matchingChildren = node.children
    .map((child) =>
      filterUnitTree(
        child,
        unitSelfMatches && q ? "" : query,
        buFilter,
        statusFilter
      )
    )
    .filter(Boolean) as BcOrgUnitNode[];

  if (matchingPositions.length === 0 && matchingChildren.length === 0) {
    return null;
  }

  const totalPositions =
    matchingPositions.length +
    matchingChildren.reduce((acc, c) => acc + c.totalPositions, 0);
  const vacantPositions =
    matchingPositions.filter((p) => p.isVacant).length +
    matchingChildren.reduce((acc, c) => acc + c.vacantPositions, 0);
  const filledPositions = totalPositions - vacantPositions;
  const headCount =
    matchingPositions.filter((p) => p.isHead).length +
    matchingChildren.reduce((acc, c) => acc + c.headCount, 0);

  return {
    ...node,
    totalPositions,
    filledPositions,
    vacantPositions,
    headCount,
    positions: matchingPositions,
    children: matchingChildren,
  };
}

function PositionCard({ pos }: { pos: BcOrgPositionNode }) {
  return (
    <div
      className={`flex flex-col gap-2 rounded-lg border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between ${
        pos.isVacant
          ? "border-rose-200 bg-rose-50/50"
          : pos.isHead
          ? "border-emerald-200 bg-emerald-50/40"
          : "border-slate-200 bg-white hover:bg-slate-50/80"
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <EmployeeAvatar nik={pos.nik} name={pos.name} isVacant={pos.isVacant} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-900 sm:text-sm">
              {pos.position}
            </span>
            {pos.isHead && (
              <Badge
                variant="outline"
                className="gap-1 border-amber-300 bg-amber-50 px-1.5 py-0 text-[10px] font-semibold text-amber-800"
              >
                <Crown className="h-2.5 w-2.5" />
                Head
              </Badge>
            )}
            {pos.isVacant && (
              <Badge
                variant="outline"
                className="border-rose-300 bg-rose-100 px-1.5 py-0 text-[10px] font-semibold text-rose-800"
              >
                Vacant
              </Badge>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
            <span className={pos.isVacant ? "italic text-rose-700" : "font-medium text-slate-800"}>
              {pos.name}
            </span>
            {pos.nik && (
              <span className="font-mono text-[11px] text-slate-500">
                NIK {pos.nik}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
        {pos.bu && (
          <Badge variant="outline" className="border-slate-200 bg-slate-50 text-[10px] text-slate-700">
            {pos.bu}
          </Badge>
        )}
        {pos.company && (
          <Badge variant="outline" className="border-slate-200 bg-white text-[10px] text-slate-600">
            {pos.company}
          </Badge>
        )}
        {pos.costCenterPayroll && (
          <Badge variant="outline" className="border-blue-200 bg-blue-50/60 font-mono text-[10px] text-blue-700">
            CC {pos.costCenterPayroll}
          </Badge>
        )}
      </div>
    </div>
  );
}

function OrgUnitBranch({
  node,
  depth,
  expandedIds,
  forceExpand,
  onToggle,
}: {
  node: BcOrgUnitNode;
  depth: number;
  expandedIds: Record<string, boolean>;
  forceExpand: boolean;
  onToggle: (id: string) => void;
}) {
  const isExpanded = forceExpand || !!expandedIds[node.id];
  const style = LEVEL_STYLES[node.level];

  return (
    <div className={`rounded-xl border border-slate-200 bg-white shadow-2xs ${style.border}`}>
      <button
        type="button"
        onClick={() => onToggle(node.id)}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50/80"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </span>
          <Badge variant="outline" className={`shrink-0 text-[10px] font-semibold ${style.badge}`}>
            {node.levelLabel}
          </Badge>
          <span className={`truncate text-sm font-semibold text-slate-900 ${depth === 0 ? "text-base" : ""}`}>
            {node.name}
          </span>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-700">
            {node.totalPositions} posisi
          </Badge>
          {node.vacantPositions > 0 && (
            <Badge variant="outline" className="border-rose-200 bg-rose-50 text-[11px] font-medium text-rose-700">
              {node.vacantPositions} vacant
            </Badge>
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="space-y-2.5 border-t border-slate-100 bg-slate-50/40 p-3 sm:pl-5">
          {node.positions.length > 0 && (
            <div className="space-y-1.5">
              {node.positions.map((pos) => (
                <PositionCard key={pos.id} pos={pos} />
              ))}
            </div>
          )}

          {node.children.length > 0 && (
            <div className="space-y-2">
              {node.children.map((child) => (
                <OrgUnitBranch
                  key={child.id}
                  node={child}
                  depth={depth + 1}
                  expandedIds={expandedIds}
                  forceExpand={forceExpand}
                  onToggle={onToggle}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function BcOrgHierarchyView({ data }: { data: BcOrgStructureData }) {
  const [selectedDirectorate, setSelectedDirectorate] = useState("ALL");
  const [selectedBu, setSelectedBu] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (data.roots[0]) {
      initial[data.roots[0].id] = true;
    }
    return initial;
  });

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    selectedDirectorate !== "ALL" ||
    selectedBu !== "ALL" ||
    statusFilter !== "ALL";

  const filteredRoots = useMemo(() => {
    const base =
      selectedDirectorate === "ALL"
        ? data.roots
        : data.roots.filter((r) => r.name === selectedDirectorate);

    return base
      .map((root) => filterUnitTree(root, searchQuery, selectedBu, statusFilter))
      .filter(Boolean) as BcOrgUnitNode[];
  }, [data.roots, selectedDirectorate, searchQuery, selectedBu, statusFilter]);

  const filteredCount = useMemo(
    () => filteredRoots.reduce((acc, r) => acc + r.totalPositions, 0),
    [filteredRoots]
  );

  function handleToggle(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleExpandAll(expand: boolean) {
    if (!expand) {
      setExpandedIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    function collect(node: BcOrgUnitNode) {
      next[node.id] = true;
      node.children.forEach(collect);
    }
    filteredRoots.forEach(collect);
    setExpandedIds(next);
  }

  async function handleExportPdf() {
    if (filteredRoots.length === 0) {
      toast.error("Tidak ada struktur organisasi yang bisa diekspor.");
      return;
    }
    setExportingPdf(true);
    try {
      const result = await exportBcOrgTreePdf({
        roots: filteredRoots,
        meta: {
          directorate: selectedDirectorate,
          bu: selectedBu,
          status: statusFilter,
          searchQuery,
          updatedAt: data.updatedAt,
        },
      });
      toast.success(`Berhasil mengunduh ${result.filename}`);
    } catch {
      toast.error("Gagal membuat PDF struktur organisasi.");
    } finally {
      setExportingPdf(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Posisi (SO Update)</p>
              <p className="text-lg font-bold text-slate-900">{data.totalPositions} posisi</p>
              <p className="text-[11px] text-slate-500">
                {data.filledPositions} terisi · {data.vacantPositions} vacant
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Direktorat & Divisi</p>
              <p className="text-lg font-bold text-slate-900">
                {data.totalDirectorates} dir · {data.totalDivisions} div
              </p>
              <p className="text-[11px] text-slate-500">{data.totalSubDivisions} sub divisi</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Departemen & Section</p>
              <p className="text-lg font-bold text-slate-900">
                {data.totalDepartments} dept · {data.totalSections} sec
              </p>
              <p className="text-[11px] text-slate-500">{data.totalUnits} unit kerja</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-700">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Hirarki 7 Level</p>
              <p className="text-sm font-bold text-slate-900">Dir → Div → Sub → Dept</p>
              <p className="text-[11px] text-slate-500">Section → Unit → Position</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Tree Card */}
      <Card className="border-slate-200 bg-white shadow-sm overflow-hidden">
        <CardHeader className="border-b bg-slate-50/90 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
                  <FolderTree className="h-5 w-5 text-emerald-600" />
                  Struktur Organisasi PT Berau Coal (SO Update)
                </CardTitle>
                <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-[10px] font-semibold text-emerald-800">
                  Update {data.updatedAt} · {filteredCount} posisi tampil
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Hirarki: Directorate &gt; Division &gt; Sub Division &gt; Department &gt; Section &gt; Unit &gt; Position
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={exportingPdf || filteredRoots.length === 0}
                onClick={handleExportPdf}
                className="h-8 gap-1.5 border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 hover:text-emerald-900"
              >
                {exportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {exportingPdf ? "Membuat PDF..." : "Download PDF"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleExpandAll(true)}
                className="h-8 gap-1.5 text-xs"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Expand All
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleExpandAll(false)}
                className="h-8 gap-1.5 text-xs"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                Collapse All
              </Button>
            </div>
          </div>

          {/* Filters */}
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari NIK, nama, posisi, dept, section, unit..."
                className="h-8.5 bg-white pl-8 text-xs"
              />
            </div>

            <select
              value={selectedDirectorate}
              onChange={(e) => setSelectedDirectorate(e.target.value)}
              className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="ALL">Semua Direktorat ({data.totalDirectorates})</option>
              {data.directorateOptions.map((dir) => (
                <option key={dir} value={dir}>
                  {dir}
                </option>
              ))}
            </select>

            <select
              value={selectedBu}
              onChange={(e) => setSelectedBu(e.target.value)}
              className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="ALL">Semua BU ({data.buOptions.length})</option>
              {data.buOptions.map((bu) => (
                <option key={bu} value={bu}>
                  {bu}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="ALL">Semua Status Posisi</option>
              <option value="FILLED">Terisi ({data.filledPositions})</option>
              <option value="VACANT">Vacant ({data.vacantPositions})</option>
              <option value="HEAD">Head / Pimpinan Unit</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 p-4 sm:p-5">
          {filteredRoots.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-12 text-center">
              <UserCheck className="mb-2 h-8 w-8 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">
                Tidak ada unit atau posisi yang cocok dengan filter
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Coba ubah kata kunci pencarian atau reset filter direktorat/BU.
              </p>
            </div>
          ) : (
            filteredRoots.map((root) => (
              <OrgUnitBranch
                key={root.id}
                node={root}
                depth={0}
                expandedIds={expandedIds}
                forceExpand={hasActiveFilter}
                onToggle={handleToggle}
              />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
