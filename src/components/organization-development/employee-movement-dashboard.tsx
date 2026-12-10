"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileSpreadsheet,
  Filter,
  GitCompareArrows,
  Loader2,
  RefreshCw,
  Search,
  Timer,
  TriangleAlert,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface SerializedMovementApproval {
  id: string;
  stageOrder: number;
  stageKey: string;
  stageLabel: string;
  approverName: string | null;
  approvedDate: string | null;
  approvedDateRaw: string | null;
  status: string;
}

export interface SerializedEmployeeMovement {
  id: string;
  employeeNik: string;
  employeeName: string;
  requestDate: string | null;
  requestDateRaw: string | null;
  currentGroupBu: string | null;
  newGroupBu: string | null;
  currentCompanyCode: string | null;
  newCompanyCode: string | null;
  currentDivision: string | null;
  newDivision: string | null;
  currentDepartment: string | null;
  newDepartment: string | null;
  currentSection: string | null;
  newSection: string | null;
  currentPosition: string | null;
  newPosition: string | null;
  currentLevel: string | null;
  newLevel: string | null;
  currentSpv: string | null;
  newSpv: string | null;
  currentWorkLocation: string | null;
  newWorkLocation: string | null;
  currentHrbp: string | null;
  newHrbp: string | null;
  currentPointOfHiring: string | null;
  newPointOfHiring: string | null;
  currentBuHead: string | null;
  newBuHead: string | null;
  reasonForAction: string | null;
  movementCategory: string;
  isCrossDivision: boolean;
  isCrossCompany: boolean;
  picName: string | null;
  rawStatus: string;
  normalizedStatus: string;
  approvalTotalStages: number;
  approvalAssignedStages: number;
  approvalCompletedStages: number;
  approvalProgressPct: number;
  currentPendingStage: string | null;
  currentPendingApprover: string | null;
  firstApprovalDate: string | null;
  lastApprovalDate: string | null;
  leadTimeDays: number | null;
  sourceSystem: string;
  sourceFile: string | null;
  syncedAt: string;
  approvals: SerializedMovementApproval[];
}

export interface MovementAnalyticsPayload {
  kpi: {
    total: number;
    openCount: number;
    closedCount: number;
    completionRatePct: number;
    crossDivisionCount: number;
    crossCompanyCount: number;
    avgLeadTimeDays: number | null;
  };
  statusChart: Array<{ name: string; value: number; fill: string }>;
  reasonChart: Array<{ name: string; count: number }>;
  bottleneckChart: Array<{ stage: string; count: number }>;
  divisionChart: Array<{ division: string; count: number }>;
  monthlyChart: Array<{ label: string; open: number; closed: number }>;
}

interface EmployeeMovementDashboardProps {
  movements: SerializedEmployeeMovement[];
  analytics: MovementAnalyticsPayload;
  canEdit: boolean;
}

const REASON_COLORS: Record<string, string> = {
  Rotation: "#0284c7",
  Assignment: "#8b5cf6",
  "Tidak Tercantum": "#94a3b8",
};

function formatDisplayDate(isoDate: string | null): string {
  if (!isoDate) return "-";
  const parsed = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function StatusBadge({ status, rawStatus }: { status: string; rawStatus: string }) {
  if (status === "CLOSED_COMPLETED") {
    return (
      <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold whitespace-nowrap">
        <CheckCircle2 className="mr-1 h-3 w-3" />
        Closed Completed
      </Badge>
    );
  }
  if (status === "OPEN_RUNNING") {
    return (
      <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800 font-semibold whitespace-nowrap">
        <Clock className="mr-1 h-3 w-3" />
        Open - Running
      </Badge>
    );
  }
  if (status === "CANCELLED") {
    return (
      <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700 font-semibold whitespace-nowrap">
        <X className="mr-1 h-3 w-3" />
        Cancelled
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-700 whitespace-nowrap">
      {rawStatus}
    </Badge>
  );
}

export function EmployeeMovementDashboard({
  movements,
  analytics,
  canEdit,
}: EmployeeMovementDashboardProps) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [reasonFilter, setReasonFilter] = useState("ALL");
  const [divisionFilter, setDivisionFilter] = useState("ALL");
  const [pendingStageFilter, setPendingStageFilter] = useState("ALL");

  const [selectedMovement, setSelectedMovement] = useState<SerializedEmployeeMovement | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [weSignSync, setWeSignSync] = useState<{
    status: "idle" | "running" | "success" | "failed";
    trigger: "manual" | "scheduled" | null;
    startedAt: string | null;
    finishedAt: string | null;
    lastMessage: string | null;
    schedule?: { nextRunAt: string; dailyTimeWib: string };
  } | null>(null);
  const [startingSync, setStartingSync] = useState(false);
  const wasSyncRunningRef = useRef(false);

  const loadWeSignSyncStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations/wesign-sync", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as NonNullable<typeof weSignSync>;
      if (wasSyncRunningRef.current && json.status !== "running") {
        if (json.status === "success") {
          toast.success(json.lastMessage || "Sinkronisasi WeSign selesai.");
          router.refresh();
        } else if (json.status === "failed") {
          toast.error(json.lastMessage || "Sinkronisasi WeSign gagal.");
        }
      }
      wasSyncRunningRef.current = json.status === "running";
      setWeSignSync(json);
    } catch {
      // ignore transient polling error
    }
  }, [router]);

  useEffect(() => {
    void loadWeSignSyncStatus();
  }, [loadWeSignSyncStatus]);

  useEffect(() => {
    if (weSignSync?.status !== "running") return;
    const timer = window.setInterval(() => void loadWeSignSyncStatus(), 4000);
    return () => window.clearInterval(timer);
  }, [weSignSync?.status, loadWeSignSyncStatus]);

  async function handleTriggerWeSignSync() {
    setStartingSync(true);
    try {
      const res = await fetch("/api/integrations/wesign-sync", { method: "POST" });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(json.error || "Gagal memulai sync WeSign.");
      toast.success(json.message || "Sinkronisasi WeSign dimulai.");
      wasSyncRunningRef.current = true;
      setWeSignSync((prev) => ({
        status: "running",
        trigger: "manual",
        startedAt: new Date().toISOString(),
        finishedAt: null,
        lastMessage: "Menarik data terbaru dari portal WeSign...",
        schedule: prev?.schedule,
      }));
      window.setTimeout(() => void loadWeSignSyncStatus(), 1500);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memulai sync WeSign.");
    } finally {
      setStartingSync(false);
    }
  }

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [stagedPreview, setStagedPreview] = useState<{
    stagingBatchId?: string;
    detectedFormat: string;
    sheetName?: string;
    receivedRows: number;
    deduplicatedRows: number;
    duplicatesCollapsed: number;
    incompleteDraftRows: number;
    inserted: number;
    updated: number;
    skippedClosed?: number;
    skipped: number;
    previewRows?: Array<{
      employeeNik: string;
      employeeName: string;
      requestDate: string | null;
      reasonForAction: string | null;
      movementCategory: string;
      normalizedStatus: string;
      currentDivision: string | null;
      newDivision: string | null;
      currentPosition: string | null;
      newPosition: string | null;
      currentPendingStage: string | null;
      currentPendingApprover: string | null;
      approvalProgressPct: number;
      action: "INSERT" | "UPDATE_OPEN" | "SKIP_CLOSED";
    }>;
  } | null>(null);

  const uniqueDivisions = useMemo(() => {
    const set = new Set<string>();
    for (const m of movements) {
      if (m.newDivision) set.add(m.newDivision);
      if (m.currentDivision) set.add(m.currentDivision);
    }
    return Array.from(set).sort();
  }, [movements]);

  const uniqueReasons = useMemo(() => {
    const set = new Set<string>();
    for (const m of movements) {
      set.add(m.reasonForAction || "UNSPECIFIED");
    }
    return Array.from(set).sort();
  }, [movements]);

  const uniquePendingStages = useMemo(() => {
    const set = new Set<string>();
    for (const m of movements) {
      if (m.currentPendingStage) set.add(m.currentPendingStage);
    }
    return Array.from(set).sort();
  }, [movements]);

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (statusFilter !== "ALL" && m.normalizedStatus !== statusFilter) return false;
      if (reasonFilter !== "ALL") {
        const normalizedReason = m.reasonForAction || "UNSPECIFIED";
        if (normalizedReason !== reasonFilter) return false;
      }
      if (
        divisionFilter !== "ALL" &&
        m.newDivision !== divisionFilter &&
        m.currentDivision !== divisionFilter
      ) {
        return false;
      }
      if (pendingStageFilter !== "ALL" && m.currentPendingStage !== pendingStageFilter) {
        return false;
      }
      if (q) {
        const hay = [
          m.employeeNik,
          m.employeeName,
          m.currentPosition,
          m.newPosition,
          m.currentDivision,
          m.newDivision,
          m.currentDepartment,
          m.newDepartment,
          m.picName,
          m.currentPendingStage,
          m.currentPendingApprover,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [divisionFilter, movements, pendingStageFilter, reasonFilter, search, statusFilter]);

  const hasActiveFilter =
    Boolean(search.trim()) ||
    statusFilter !== "ALL" ||
    reasonFilter !== "ALL" ||
    divisionFilter !== "ALL" ||
    pendingStageFilter !== "ALL";

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setReasonFilter("ALL");
    setDivisionFilter("ALL");
    setPendingStageFilter("ALL");
  };

  async function discardStagingIfAny(batchId?: string) {
    if (!batchId) return;
    try {
      await fetch("/api/integrations/wesign-movement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "discard", stagingBatchId: batchId }),
      });
    } catch {
      // Ignore discard errors
    }
  }

  async function handleStageExcel() {
    if (!uploadFile) {
      toast.error("Pilih 1 file Excel (.xlsx) WeSign terlebih dahulu.");
      return;
    }

    setUploading(true);
    try {
      await discardStagingIfAny(stagedPreview?.stagingBatchId);

      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("mode", "smart_insert");
      formData.append("stageOnly", "true");

      const res = await fetch("/api/integrations/wesign-movement", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan ke wesign_movement_staging.");
      }

      setStagedPreview(json);
      toast.success(
        `Staging DB siap: ${json.inserted} INSERT baru, ${json.updated ?? 0} UPDATE (masih Open), ${json.skippedClosed ?? 0} SKIP (sudah Closed).`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal preprocessing Excel WeSign.");
    } finally {
      setUploading(false);
    }
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile && !stagedPreview?.stagingBatchId) {
      toast.error("Pilih 1 file Excel (.xlsx) WeSign terlebih dahulu.");
      return;
    }

    setUploading(true);
    try {
      let res: Response;
      if (stagedPreview?.stagingBatchId) {
        res = await fetch("/api/integrations/wesign-movement", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "commit",
            stagingBatchId: stagedPreview.stagingBatchId,
            mode: "smart_insert",
          }),
        });
      } else if (uploadFile) {
        const formData = new FormData();
        formData.append("file", uploadFile);
        formData.append("mode", "smart_insert");
        res = await fetch("/api/integrations/wesign-movement", {
          method: "POST",
          body: formData,
        });
      } else {
        return;
      }

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal sinkronisasi Excel ke PostgreSQL.");
      }

      toast.success(
        `Berhasil sinkron ke PostgreSQL: ${json.inserted} insert baru, ${json.updated ?? 0} update progres Open, ${json.skippedClosed ?? 0} skip Closed.`
      );
      setUploadOpen(false);
      setUploadFile(null);
      setStagedPreview(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan data WeSign.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. ACTION BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Data Movement WeSign
          </span>
          <span className="text-slate-600">
            Menampilkan <strong className="text-slate-900">{filteredMovements.length}</strong> dari{" "}
            <strong className="text-slate-900">{movements.length}</strong> movement tersinkronisasi
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-600">
            {weSignSync?.status === "running" ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-emerald-600" />
                <span>Sedang sync WeSign...</span>
              </>
            ) : weSignSync?.status === "failed" ? (
              <>
                <TriangleAlert className="h-3 w-3 text-rose-600" />
                <span className="text-rose-700" title={weSignSync.lastMessage || ""}>
                  Sync terakhir gagal · Auto-Sync Harian {weSignSync.schedule?.dailyTimeWib ?? "05:00 WIB"}
                </span>
              </>
            ) : (
              <>
                <Clock className="h-3 w-3 text-slate-400" />
                <span>Auto-Sync Harian {weSignSync?.schedule?.dailyTimeWib ?? "05:00 WIB"}</span>
              </>
            )}
          </span>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={startingSync || weSignSync?.status === "running"}
              onClick={handleTriggerWeSignSync}
              className="h-9 rounded-lg px-3.5 gap-2 text-xs font-semibold border-emerald-600/40 bg-white text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  startingSync || weSignSync?.status === "running" ? "animate-spin" : ""
                }`}
              />
              <span>
                {weSignSync?.status === "running" ? "Menyinkronkan..." : "Sync WeSign"}
              </span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setUploadOpen(true)}
              className="h-9 rounded-lg px-4 gap-2 text-xs font-semibold shadow-xs shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Excel WeSign</span>
            </Button>
          </div>
        )}
      </div>

      {/* 2. KPI SUMMARY CARDS */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card className="border-slate-200 shadow-xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Total Movement</span>
              <Users className="h-4 w-4 text-slate-600" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
              {analytics.kpi.total}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">Record unik hasil normalisasi</p>
          </CardContent>
        </Card>

        <Card
          className="border-amber-200/80 bg-amber-50/20 shadow-xs cursor-pointer hover:border-amber-300 transition-colors"
          onClick={() => setStatusFilter(statusFilter === "OPEN_RUNNING" ? "ALL" : "OPEN_RUNNING")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-amber-700">
              <span className="text-xs font-medium">Open - Running</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-amber-900 tabular-nums">
              {analytics.kpi.openCount}
            </div>
            <p className="mt-0.5 text-[11px] text-amber-700/80">Menunggu approval / proses</p>
          </CardContent>
        </Card>

        <Card
          className="border-emerald-200/80 bg-emerald-50/20 shadow-xs cursor-pointer hover:border-emerald-300 transition-colors"
          onClick={() => setStatusFilter(statusFilter === "CLOSED_COMPLETED" ? "ALL" : "CLOSED_COMPLETED")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-emerald-700">
              <span className="text-xs font-medium">Closed Completed</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-emerald-900 tabular-nums">
              {analytics.kpi.closedCount}
            </div>
            <p className="mt-0.5 text-[11px] text-emerald-700/80">
              Completion rate {analytics.kpi.completionRatePct}%
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-blue-700">
              <span className="text-xs font-medium">Lintas Divisi / PT</span>
              <GitCompareArrows className="h-4 w-4 text-blue-600" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
              {analytics.kpi.crossDivisionCount}
              <span className="ml-1.5 text-xs font-medium text-slate-500">
                ({analytics.kpi.crossCompanyCount} lintas PT)
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">Mobilitas lintas fungsi</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-xs col-span-2 lg:col-span-1">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-purple-700">
              <span className="text-xs font-medium">Rata-rata Lead Time</span>
              <Timer className="h-4 w-4 text-purple-600" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
              {analytics.kpi.avgLeadTimeDays !== null ? `${analytics.kpi.avgLeadTimeDays} hari` : "-"}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">Request date → last approval</p>
          </CardContent>
        </Card>
      </div>

      {/* 3. DASHBOARD ANALYTICS CHARTS */}
      {movements.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold flex items-center justify-between">
                <span>Antrean Bottleneck (Open)</span>
                {pendingStageFilter !== "ALL" && (
                  <button
                    type="button"
                    onClick={() => setPendingStageFilter("ALL")}
                    className="text-[11px] font-medium text-blue-600 hover:underline"
                  >
                    Reset stage
                  </button>
                )}
              </CardTitle>
              <CardDescription className="text-xs">
                Klik bar untuk memfilter karyawan yang tertahan di stage tersebut
              </CardDescription>
            </CardHeader>
            <CardContent className="h-56 pt-1">
              {analytics.bottleneckChart.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  Tidak ada antrean approval open
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.bottleneckChart}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="stage"
                      width={118}
                      tick={{ fontSize: 11, fill: "#334155" }}
                    />
                    <Tooltip
                      contentStyle={{ fontSize: "12px", borderRadius: "8px" }}
                      formatter={(val: unknown) => [`${String(val)} pengajuan`, "Tertahan"]}
                    />
                    <Bar
                      dataKey="count"
                      radius={[0, 4, 4, 0]}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const stage = entry?.stage;
                        if (typeof stage === "string") {
                          setPendingStageFilter((prev) => (prev === stage ? "ALL" : stage));
                        }
                      }}
                    >
                      {analytics.bottleneckChart.map((entry) => (
                        <Cell
                          key={entry.stage}
                          fill={pendingStageFilter === entry.stage ? "#d97706" : "#f59e0b"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold">Proporsi Status &amp; Jenis Aksi</CardTitle>
              <CardDescription className="text-xs">
                Perbandingan Closed Completed vs Open serta Reason for Action
              </CardDescription>
            </CardHeader>
            <CardContent className="h-56 pt-1 grid grid-cols-2 gap-2 items-center">
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.statusChart}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={38}
                      outerRadius={60}
                      paddingAngle={3}
                    >
                      {analytics.statusChart.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: "12px", borderRadius: "8px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5 pr-1">
                <div className="space-y-1">
                  {analytics.statusChart.map((s) => (
                    <div key={s.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-slate-700 truncate">
                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.fill }} />
                        {s.name === "Closed Completed" ? "Closed" : "Open"}
                      </span>
                      <strong className="tabular-nums text-slate-900">{s.value}</strong>
                    </div>
                  ))}
                </div>
                <div className="border-t border-slate-100 pt-2 space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Reason for Action
                  </p>
                  {analytics.reasonChart.map((r) => (
                    <div key={r.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-slate-700 truncate">
                        <span
                          className="h-2 w-2 rounded-xs shrink-0"
                          style={{ backgroundColor: REASON_COLORS[r.name] ?? "#64748b" }}
                        />
                        {r.name}
                      </span>
                      <strong className="tabular-nums text-slate-900">{r.count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold">Top Divisi Tujuan Movement</CardTitle>
              <CardDescription className="text-xs">
                Distribusi perpindahan masuk per divisi (klik untuk filter)
              </CardDescription>
            </CardHeader>
            <CardContent className="h-56 pt-1">
              {analytics.divisionChart.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  Belum ada data divisi
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.divisionChart.slice(0, 6).map((d) => ({
                      ...d,
                      shortName:
                        d.division.length > 22 ? `${d.division.slice(0, 20)}…` : d.division,
                    }))}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      width={130}
                      tick={{ fontSize: 10, fill: "#334155" }}
                    />
                    <Tooltip
                      contentStyle={{ fontSize: "12px", borderRadius: "8px" }}
                      formatter={(val: unknown, _name, item) => [
                        `${String(val)} movement`,
                        item?.payload?.division ?? "Divisi",
                      ]}
                    />
                    <Bar
                      dataKey="count"
                      radius={[0, 4, 4, 0]}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const div = entry?.division;
                        if (typeof div === "string") {
                          setDivisionFilter((prev) => (prev === div ? "ALL" : div));
                        }
                      }}
                    >
                      {analytics.divisionChart.slice(0, 6).map((entry) => (
                        <Cell
                          key={entry.division}
                          fill={divisionFilter === entry.division ? "#059669" : "#10b981"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 4. FILTER BAR & MONITORING TABLE */}
      <Card className="border-slate-200 shadow-xs">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle className="text-base font-bold">Tabel Monitoring Employee Movement</CardTitle>
              <CardDescription className="text-xs">
                Klik baris untuk melihat perbandingan lengkap Current vs New dan 16 tahapan Approval History
              </CardDescription>
            </div>
            {hasActiveFilter && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-8 gap-1 text-xs text-slate-600 self-start lg:self-auto"
              >
                <X className="h-3.5 w-3.5" />
                Reset Filter
              </Button>
            )}
          </div>

          <div className="grid gap-2 pt-2 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari NIK, nama, posisi, departemen, PIC, atau approver..."
                className="h-9 pl-8 text-xs"
              />
            </div>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="OPEN_RUNNING">Open - Running</SelectItem>
                <SelectItem value="CLOSED_COMPLETED">Closed Completed</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>

            <Select value={reasonFilter} onValueChange={setReasonFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Reason" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Reason</SelectItem>
                {uniqueReasons.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r === "UNSPECIFIED" ? "Tanpa Reason (-)" : r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={divisionFilter} onValueChange={setDivisionFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Divisi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Divisi</SelectItem>
                {uniqueDivisions.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {uniquePendingStages.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2">
              <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1 mr-1">
                <Filter className="h-3 w-3" /> Pending Stage:
              </span>
              <button
                type="button"
                onClick={() => setPendingStageFilter("ALL")}
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  pendingStageFilter === "ALL"
                    ? "bg-slate-800 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Semua
              </button>
              {uniquePendingStages.map((stage) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() =>
                    setPendingStageFilter((prev) => (prev === stage ? "ALL" : stage))
                  }
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    pendingStageFilter === stage
                      ? "bg-amber-600 text-white"
                      : "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                  }`}
                >
                  {stage}
                </button>
              ))}
            </div>
          )}
        </CardHeader>

        <CardContent className="p-0">
          {filteredMovements.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <FileSpreadsheet className="mx-auto h-9 w-9 text-slate-300" />
              <p className="text-sm font-semibold text-slate-800">
                Belum ada data movement yang sesuai filter
              </p>
              <p className="text-xs text-slate-500">
                {movements.length === 0
                  ? "Silakan upload CSV mentah WeSign atau kirim payload ke endpoint /api/integrations/wesign-movement."
                  : "Coba ubah kata kunci pencarian atau reset filter aktif."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/90 hover:bg-slate-50/90">
                    <TableHead className="text-xs font-semibold text-slate-600">Karyawan</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-600 whitespace-nowrap">Request Date</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-600">Perubahan Posisi &amp; Unit</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-600">Reason / Lingkup</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-600">PIC &amp; Pending Stage</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-600 w-[135px]">Approval</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-600">Status</TableHead>
                    <TableHead className="text-right text-xs font-semibold text-slate-600">Detail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMovements.map((m) => (
                    <TableRow
                      key={m.id}
                      onClick={() => setSelectedMovement(m)}
                      className="cursor-pointer hover:bg-emerald-50/35 transition-colors"
                    >
                      <TableCell className="align-top">
                        <p className="font-semibold text-sm text-slate-900">{m.employeeName}</p>
                        <p className="text-xs text-slate-500 font-mono">{m.employeeNik}</p>
                        {(m.currentLevel || m.newLevel) && (
                          <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                            {m.currentLevel === m.newLevel || !m.newLevel
                              ? m.currentLevel || m.newLevel
                              : `${m.currentLevel || "-"} → ${m.newLevel}`}
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="align-top text-xs text-slate-700 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          <span>{formatDisplayDate(m.requestDate)}</span>
                        </div>
                        {m.leadTimeDays !== null && (
                          <p className="mt-1 text-[10px] text-slate-500">
                            Lead time: <strong>{m.leadTimeDays} hr</strong>
                          </p>
                        )}
                      </TableCell>

                      <TableCell className="align-top max-w-[300px]">
                        <div className="text-xs space-y-1">
                          <div className="flex flex-wrap items-center gap-1 text-slate-800">
                            <span className="text-slate-500">{m.currentPosition || "(Belum terisi)"}</span>
                            <ArrowRight className="h-3 w-3 text-emerald-600 shrink-0" />
                            <span className="font-semibold text-slate-900">
                              {m.newPosition || "(Belum terisi)"}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 leading-snug">
                            <span className="font-medium text-slate-600">Divisi:</span>{" "}
                            {m.currentDivision || "-"} →{" "}
                            <span className="text-slate-800">{m.newDivision || "-"}</span>
                          </p>
                          {(m.currentDepartment || m.newDepartment) && (
                            <p className="text-[11px] text-slate-500 leading-snug">
                              <span className="font-medium text-slate-600">Dept:</span>{" "}
                              {m.currentDepartment || "-"} →{" "}
                              <span className="text-slate-800">{m.newDepartment || "-"}</span>
                            </p>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="flex flex-col items-start gap-1">
                          <Badge variant="outline" className="text-[11px] border-slate-200 bg-white text-slate-700">
                            {m.reasonForAction || "Belum Terisi"}
                          </Badge>
                          {m.isCrossCompany && (
                            <Badge className="text-[10px] bg-purple-100 text-purple-800 hover:bg-purple-100 border-0">
                              Lintas Perusahaan
                            </Badge>
                          )}
                          {!m.isCrossCompany && m.isCrossDivision && (
                            <Badge className="text-[10px] bg-blue-100 text-blue-800 hover:bg-blue-100 border-0">
                              Lintas Divisi
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="align-top text-xs">
                        <p className="text-slate-600">
                          PIC: <strong className="text-slate-800">{m.picName || "-"}</strong>
                        </p>
                        {m.normalizedStatus === "CLOSED_COMPLETED" ? (
                          <p className="mt-1 text-[11px] text-emerald-700 font-medium">
                            Semua stage selesai
                          </p>
                        ) : m.normalizedStatus === "CANCELLED" ? (
                          <p className="mt-1 text-[11px] text-rose-700 font-medium">
                            Dibatalkan / dihapus di WeSign
                          </p>
                        ) : m.currentPendingStage ? (
                          <div className="mt-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
                            <span className="font-semibold">{m.currentPendingStage}</span>
                            {m.currentPendingApprover ? ` · ${m.currentPendingApprover}` : ""}
                          </div>
                        ) : (
                          <p className="mt-1 text-[11px] text-slate-400">Menunggu penugasan stage</p>
                        )}
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-600 tabular-nums">
                              {m.approvalCompletedStages}/{m.approvalAssignedStages || 0}
                            </span>
                            <span className="font-semibold text-slate-800 tabular-nums">
                              {m.approvalProgressPct}%
                            </span>
                          </div>
                          <Progress value={m.approvalProgressPct} className="h-1.5" />
                        </div>
                      </TableCell>

                      <TableCell className="align-top">
                        <StatusBadge status={m.normalizedStatus} rawStatus={m.rawStatus} />
                      </TableCell>

                      <TableCell className="align-top text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-xs text-slate-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedMovement(m);
                          }}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          Detail
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* MODAL 1: DETAIL MOVEMENT + 16-STAGE APPROVAL TIMELINE */}
      <Dialog open={Boolean(selectedMovement)} onOpenChange={(o) => !o && setSelectedMovement(null)}>
        <DialogContent className="max-w-4xl max-h-[88vh] overflow-y-auto">
          {selectedMovement && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                  <div>
                    <DialogTitle className="text-lg font-bold">
                      {selectedMovement.employeeName} ({selectedMovement.employeeNik})
                    </DialogTitle>
                    <DialogDescription className="text-xs mt-0.5">
                      Request Date: {formatDisplayDate(selectedMovement.requestDate)} • Reason:{" "}
                      {selectedMovement.reasonForAction || "-"} • PIC: {selectedMovement.picName || "-"}
                    </DialogDescription>
                  </div>
                  <StatusBadge
                    status={selectedMovement.normalizedStatus}
                    rawStatus={selectedMovement.rawStatus}
                  />
                </div>
              </DialogHeader>

              <div className="space-y-5 pt-2">
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-emerald-700" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Perbandingan Posisi &amp; Struktur (Current → New)
                    </h4>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {[
                      ["Position", selectedMovement.currentPosition, selectedMovement.newPosition],
                      ["Level", selectedMovement.currentLevel, selectedMovement.newLevel],
                      ["Group BU", selectedMovement.currentGroupBu, selectedMovement.newGroupBu],
                      ["Company Code", selectedMovement.currentCompanyCode, selectedMovement.newCompanyCode],
                      ["Division", selectedMovement.currentDivision, selectedMovement.newDivision],
                      ["Department", selectedMovement.currentDepartment, selectedMovement.newDepartment],
                      ["Section", selectedMovement.currentSection, selectedMovement.newSection],
                      ["Supervisor (SPV)", selectedMovement.currentSpv, selectedMovement.newSpv],
                      ["Work Location", selectedMovement.currentWorkLocation, selectedMovement.newWorkLocation],
                      ["HRBP", selectedMovement.currentHrbp, selectedMovement.newHrbp],
                      ["Point of Hiring", selectedMovement.currentPointOfHiring, selectedMovement.newPointOfHiring],
                      ["BU Head / Director", selectedMovement.currentBuHead, selectedMovement.newBuHead],
                    ].map(([label, curr, next]) => {
                      const changed = curr && next && curr !== next;
                      return (
                        <div key={label} className="grid grid-cols-12 gap-2 px-4 py-2 items-center">
                          <div className="col-span-4 sm:col-span-3 font-semibold text-slate-600">{label}</div>
                          <div className="col-span-4 sm:col-span-4 text-slate-700">{curr || "-"}</div>
                          <div className="col-span-4 sm:col-span-5 flex items-center gap-1.5">
                            <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                            <span className={changed ? "font-semibold text-emerald-800" : "text-slate-800"}>
                              {next || "-"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Riwayat Approval WeSign ({selectedMovement.approvalCompletedStages}/
                      {selectedMovement.approvalAssignedStages} selesai)
                    </h4>
                    <span className="text-[11px] font-semibold text-slate-600">
                      Progress {selectedMovement.approvalProgressPct}%
                    </span>
                  </div>
                  <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    {selectedMovement.approvals.map((stage) => {
                      const boxCls =
                        stage.status === "APPROVED"
                          ? "border-emerald-200 bg-emerald-50/70"
                          : stage.status === "PENDING"
                            ? "border-amber-300 bg-amber-50/90"
                            : "border-slate-200 bg-slate-50/60 opacity-65";
                      return (
                        <div key={stage.id} className={`rounded-lg border p-2.5 text-xs ${boxCls}`}>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-slate-800">
                              {stage.stageOrder}. {stage.stageLabel}
                            </span>
                            {stage.status === "APPROVED" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            ) : stage.status === "PENDING" ? (
                              <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                            ) : null}
                          </div>
                          <p className="mt-1 text-[11px] font-medium text-slate-700 truncate">
                            {stage.approverName || "Tidak diperlukan / -"}
                          </p>
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            {stage.approvedDate
                              ? `Approved: ${formatDisplayDate(stage.approvedDate)}`
                              : stage.status === "PENDING"
                                ? "Menunggu approval"
                                : "-"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL 2: UPLOAD EXCEL MENTAH WESIGN (SINGLE INPUT -> STAGING -> PREPROCESS -> INSERT POSTGRESQL) */}
      <Dialog
        open={uploadOpen}
        onOpenChange={(open) => {
          setUploadOpen(open);
          if (!open) {
            void discardStagingIfAny(stagedPreview?.stagingBatchId);
            setStagedPreview(null);
            setUploadFile(null);
          }
        }}
      >
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Upload Excel WeSign (Staging DB → Preprocessing → PostgreSQL)
            </DialogTitle>
            <DialogDescription className="text-xs">
              Upload <strong>1 file Excel (.xlsx)</strong> WeSign. Data mentah disimpan ke tabel <code className="font-mono">wesign_movement_staging</code>, dipreprocessing &amp; dinormalisasi, lalu diproses ke <code className="font-mono">employee_movements</code> (<strong>baru → INSERT</strong>, <strong>masih Open → UPDATE</strong>, <strong>sudah Closed → SKIP</strong>).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUploadSubmit} className="space-y-4">
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 space-y-2">
              <Label className="text-xs font-semibold text-slate-800">
                File Excel Mentah WeSign (.xlsx)
              </Label>
              <Input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => {
                  void discardStagingIfAny(stagedPreview?.stagingBatchId);
                  setUploadFile(e.target.files?.[0] ?? null);
                  setStagedPreview(null);
                }}
                className="text-xs bg-white"
              />
              <p className="text-[11px] text-slate-500">
                Aturan sinkronisasi: <strong>Baru → INSERT</strong> · <strong>Masih Open → UPDATE progres approval</strong> · <strong>Sudah Closed / Cancelled → SKIP (terkunci)</strong>.
              </p>
            </div>

            {stagedPreview && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-emerald-950">
                      Tersimpan di Tabel <code className="font-mono">wesign_movement_staging</code>
                    </span>
                    <p className="text-[11px] text-emerald-800">
                      Format: {stagedPreview.detectedFormat.toUpperCase()}
                      {stagedPreview.sheetName ? ` · Sheet "${stagedPreview.sheetName}"` : ""}
                      {stagedPreview.stagingBatchId ? ` · Batch ${stagedPreview.stagingBatchId.slice(0, 8)}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline" className="bg-white text-[11px]">
                      Mentah: {stagedPreview.receivedRows}
                    </Badge>
                    <Badge variant="outline" className="bg-emerald-100 border-emerald-300 text-emerald-900 text-[11px] font-semibold">
                      Insert Baru: {stagedPreview.inserted}
                    </Badge>
                    <Badge variant="outline" className="bg-blue-100 border-blue-300 text-blue-900 text-[11px] font-semibold">
                      Update Open: {stagedPreview.updated}
                    </Badge>
                    <Badge variant="outline" className="bg-white text-[11px]">
                      Skip Closed: {stagedPreview.skippedClosed ?? 0}
                    </Badge>
                    <Badge variant="outline" className="bg-white text-[11px]">
                      Duplikat File: {stagedPreview.duplicatesCollapsed}
                    </Badge>
                    {stagedPreview.incompleteDraftRows > 0 && (
                      <Badge variant="outline" className="bg-amber-50 border-amber-300 text-amber-800 text-[11px]">
                        Draft tanpa tgl/reason: {stagedPreview.incompleteDraftRows}
                      </Badge>
                    )}
                  </div>
                </div>

                {stagedPreview.previewRows && stagedPreview.previewRows.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="px-2.5 py-1.5">Aksi DB</th>
                          <th className="px-2.5 py-1.5">NIK &amp; Nama</th>
                          <th className="px-2.5 py-1.5">Tanggal</th>
                          <th className="px-2.5 py-1.5">Divisi (Curr → New)</th>
                          <th className="px-2.5 py-1.5">Pending Stage</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {stagedPreview.previewRows.map((row, idx) => (
                          <tr key={`${row.employeeNik}-${idx}`}>
                            <td className="px-2.5 py-1.5 font-semibold whitespace-nowrap">
                              <span
                                className={
                                  row.action === "INSERT"
                                    ? "text-emerald-700"
                                    : row.action === "UPDATE_OPEN"
                                      ? "text-blue-700"
                                      : "text-slate-500"
                                }
                              >
                                {row.action === "INSERT"
                                  ? "INSERT BARU"
                                  : row.action === "UPDATE_OPEN"
                                    ? "UPDATE OPEN"
                                    : "SKIP CLOSED"}
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5">
                              <div className="font-medium text-slate-900">{row.employeeName}</div>
                              <div className="text-[10px] text-slate-500">{row.employeeNik}</div>
                            </td>
                            <td className="px-2.5 py-1.5 whitespace-nowrap">
                              {row.requestDate || "-"}
                            </td>
                            <td className="px-2.5 py-1.5">
                              {row.currentDivision || "-"} → {row.newDivision || "-"}
                            </td>
                            <td className="px-2.5 py-1.5">
                              {row.currentPendingStage
                                ? `${row.currentPendingStage} (${row.currentPendingApprover || "-"})`
                                : `${row.normalizedStatus} (${row.approvalProgressPct}%)`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void discardStagingIfAny(stagedPreview?.stagingBatchId);
                  setStagedPreview(null);
                  setUploadFile(null);
                  setUploadOpen(false);
                }}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={uploading || !uploadFile}
                onClick={handleStageExcel}
                className="gap-1.5"
              >
                {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <Eye className="h-3.5 w-3.5" />
                Simpan Sementara &amp; Preview
              </Button>
              <Button
                type="submit"
                disabled={uploading || (!uploadFile && !stagedPreview?.stagingBatchId)}
                className="gap-1.5"
              >
                {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {stagedPreview?.stagingBatchId
                  ? "Konfirmasi Insert ke PostgreSQL"
                  : "Proses & Insert ke PostgreSQL"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

