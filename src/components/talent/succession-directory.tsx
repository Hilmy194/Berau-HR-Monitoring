"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  IdpDetailDialog,
  type IdpDetailMode,
  type IdpEmployeeSection,
} from "@/components/learning/idp-detail-dialog";
import type {
  SuccessionHistoryRow,
  SuccessionSummary,
  SuccessionTarget,
  SuccessorDirectoryRow,
} from "@/lib/services/succession.service";
import type { EmployeeTrainingRequest } from "@/lib/services/training-catalog.service";
import {
  SuccessionCreateModal,
  type EditingSuccessorItem,
  type SuccessionEmployeeOption,
} from "./succession-create-modal";
import { cn } from "@/lib/utils";

interface SuccessionDirectoryProps {
  targets: SuccessionTarget[];
  summary: SuccessionSummary;
  successors: SuccessorDirectoryRow[];
  history?: SuccessionHistoryRow[];
  availableEmployees?: SuccessionEmployeeOption[];
  managerEmployees?: SuccessionEmployeeOption[];
  divisions?: string[];
  positions?: string[];
  golongans?: string[];
  canEdit?: boolean;
}

export function SuccessionDirectory({
  targets: initialTargets,
  summary: initialSummary,
  successors: initialSuccessors,
  history: initialHistory = [],
  availableEmployees = [],
  managerEmployees = [],
  divisions = [],
  positions = [],
  golongans = [],
  canEdit = false,
}: SuccessionDirectoryProps) {
  const router = useRouter();
  const [targets, setTargets] = useState<SuccessionTarget[]>(initialTargets);
  const [summary, setSummary] = useState<SuccessionSummary>(initialSummary);
  const [successors, setSuccessors] = useState<SuccessorDirectoryRow[]>(initialSuccessors);
  const [history, setHistory] = useState<SuccessionHistoryRow[]>(initialHistory);

  useEffect(() => {
    setTargets(initialTargets);
    setSummary(initialSummary);
    setSuccessors(initialSuccessors);
    setHistory(initialHistory);
  }, [initialTargets, initialSummary, initialSuccessors, initialHistory]);

  const [viewMode, setViewMode] = useState<"by-target" | "by-talent" | "history">("by-target");
  const [searchQuery, setSearchQuery] = useState("");
  const [readinessFilter, setReadinessFilter] = useState<string>("ALL");
  const [selectedTargetId, setSelectedTargetId] = useState<string>("ALL");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EditingSuccessorItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    candidateId?: string;
    targetId: string;
    successorName: string;
    targetIncumbentName: string;
    targetPositionTitle: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [evaluatingKey, setEvaluatingKey] = useState<string | null>(null);

  async function handleDownloadAllExcel() {
    setDownloadingExcel(true);
    try {
      const res = await fetch("/api/talent/succession/export?format=xlsx");
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Gagal mengunduh file Excel succession.");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") || "";
      const match = disposition.match(/filename="([^"]+)"/);
      const filename =
        match?.[1] ||
        `succession-planning-${new Date().toISOString().slice(0, 10)}.xlsx`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Berhasil mengunduh ${filename}`);
    } catch (err: any) {
      toast.error(err?.message || "Terjadi kesalahan saat mengunduh Excel.");
    } finally {
      setDownloadingExcel(false);
    }
  }

  function syncSuccessionPayload(payload?: any) {
    if (!payload) return;
    if (Array.isArray(payload.targets)) setTargets(payload.targets);
    if (payload.summary) setSummary(payload.summary);
    if (Array.isArray(payload.successors)) setSuccessors(payload.successors);
    if (Array.isArray(payload.history)) setHistory(payload.history);
  }

  async function handleReEvaluateAi(params: {
    candidateId?: string;
    targetId: string;
    successorName: string;
    targetPositionTitle?: string;
  }) {
    const key = params.candidateId || `${params.targetId}:${params.successorName}`;
    setEvaluatingKey(key);
    try {
      const res = await fetch("/api/talent/succession", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RE_EVALUATE_AI",
          ...params,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengevaluasi kesiapan AI.");
      }
      syncSuccessionPayload(data);
      toast.success(data.message || `Kesiapan ${params.successorName} berhasil dievaluasi ulang AI.`);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengevaluasi ulang AI.");
    } finally {
      setEvaluatingKey(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch("/api/talent/succession", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId: deleteTarget.candidateId,
          targetId: deleteTarget.targetId,
          successorName: deleteTarget.successorName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menghapus suksesor.");
      }
      syncSuccessionPayload(data);
      toast.success(data.message || `Suksesor ${deleteTarget.successorName} berhasil dihapus.`);
      setDeleteTarget(null);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus kandidat suksesor.");
    } finally {
      setDeleting(false);
    }
  }

  // State pop-up Detail IDP (sama persis dengan halaman /learning/idp)
  const [idpLoadingName, setIdpLoadingName] = useState<string | null>(null);
  const [selectedIdpEmployee, setSelectedIdpEmployee] = useState<IdpEmployeeSection | null>(null);
  const [idpTrainingRequests, setIdpTrainingRequests] = useState<EmployeeTrainingRequest[]>([]);
  const [idpDetailMode, setIdpDetailMode] = useState<IdpDetailMode>("succession");

  async function handleOpenIdpPopup(employeeName: string) {
    setIdpLoadingName(employeeName);
    try {
      const res = await fetch(
        `/api/learning/idp-detail?name=${encodeURIComponent(employeeName)}`
      );
      const data = await res.json();
      if (!res.ok || !data.employee) {
        throw new Error(data.error || "Gagal memuat detail IDP.");
      }
      const emp: IdpEmployeeSection = data.employee;
      setSelectedIdpEmployee(emp);
      setIdpTrainingRequests(data.trainingRequests || []);
      setIdpDetailMode(emp.isCandidate ? "succession" : "current_gap");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Gagal membuka pop-up IDP.");
    } finally {
      setIdpLoadingName(null);
    }
  }

  // Filtered targets & matching successors for Primary Table ("by-target")
  const filteredTargets = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return targets
      .filter((target) => selectedTargetId === "ALL" || target.id === selectedTargetId)
      .map((target) => {
        const matchingSuccessors = target.successors.filter((succ) => {
          const matchReadiness =
            readinessFilter === "ALL" || succ.readiness === readinessFilter;
          const matchQuery =
            !q ||
            target.incumbentName.toLowerCase().includes(q) ||
            target.positionTitle.toLowerCase().includes(q) ||
            target.division.toLowerCase().includes(q) ||
            succ.name.toLowerCase().includes(q) ||
            (succ.currentPosition && succ.currentPosition.toLowerCase().includes(q)) ||
            (succ.department && succ.department.toLowerCase().includes(q));
          return matchReadiness && matchQuery;
        });

        return {
          ...target,
          successors: matchingSuccessors,
        };
      })
      .filter((target) => target.successors.length > 0);
  }, [targets, selectedTargetId, searchQuery, readinessFilter]);

  // Total candidates displayed in current target view
  const totalDisplayedCandidates = useMemo(() => {
    return filteredTargets.reduce((acc, t) => acc + t.successors.length, 0);
  }, [filteredTargets]);

  // Filter successors for Candidate View ("by-talent")
  const filteredSuccessors = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return successors.filter((row) => {
      const matchQuery =
        !q ||
        row.name.toLowerCase().includes(q) ||
        (row.currentPosition && row.currentPosition.toLowerCase().includes(q)) ||
        (row.department && row.department.toLowerCase().includes(q)) ||
        row.assignments.some(
          (a) =>
            a.targetIncumbentName.toLowerCase().includes(q) ||
            a.targetPositionTitle.toLowerCase().includes(q)
        );

      const matchReadiness =
        readinessFilter === "ALL" ||
        row.assignments.some((a) => a.readiness === readinessFilter);

      return matchQuery && matchReadiness;
    });
  }, [successors, searchQuery, readinessFilter]);

  // Filter history entries for Audit Log View ("history")
  const filteredHistory = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return history.filter((h) => {
      const matchQuery =
        !q ||
        h.candidateName.toLowerCase().includes(q) ||
        (h.candidateNik && h.candidateNik.toLowerCase().includes(q)) ||
        (h.targetPosition && h.targetPosition.toLowerCase().includes(q)) ||
        (h.targetIncumbent && h.targetIncumbent.toLowerCase().includes(q)) ||
        (h.notes && h.notes.toLowerCase().includes(q)) ||
        h.actionType.toLowerCase().includes(q);

      const matchReadiness =
        readinessFilter === "ALL" ||
        h.newReadiness === readinessFilter ||
        h.previousReadiness === readinessFilter;

      return matchQuery && matchReadiness;
    });
  }, [history, searchQuery, readinessFilter]);

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* 1. SUMMARY METRIC CARDS (Tetap di bagian atas)                            */}
      {/* ========================================================================= */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/60 shadow-xs bg-linear-to-br from-indigo-50/50 to-white">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Posisi Kunci / Incumbent
              </p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">
                {summary.totalTargetPositions} Posisi
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Struktural Operations &amp; HSE</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
              <ShieldCheck className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs bg-linear-to-br from-purple-50/50 to-white">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Suksesor Terpetakan
              </p>
              <h3 className="text-2xl font-bold text-purple-900 mt-1">
                {summary.totalUniqueSuccessors} Karyawan
              </h3>
              <p className="text-[11px] text-purple-600 font-medium mt-0.5">Tagged as Succession</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
              <UsersRound className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs bg-linear-to-br from-emerald-50/50 to-white">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Status Ready Now
              </p>
              <h3 className="text-2xl font-bold text-emerald-800 mt-1">
                {summary.readyNowCount} Nominasi
              </h3>
              <p className="text-[11px] text-emerald-700 font-medium mt-0.5">Siap Promosi / Mutasi</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs bg-linear-to-br from-amber-50/50 to-white">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Ready Later / Development
              </p>
              <h3 className="text-2xl font-bold text-amber-900 mt-1">
                {summary.readyLaterCount + summary.generalCount} Nominasi
              </h3>
              <p className="text-[11px] text-amber-700 font-medium mt-0.5">Jalur IDP &amp; Pelatihan</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Clock className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ========================================================================= */}
      {/* 2. FILTER BAR & INPUT SUKSESOR                                            */}
      {/* ========================================================================= */}
      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardContent className="p-3 space-y-2.5">
          {/* Baris 1: View Switcher (kiri) + Tombol Input Suksesor (kanan) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 bg-slate-100/90 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode("by-target")}
                className={cn(
                  "flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-md transition-all",
                  viewMode === "by-target"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Briefcase className="h-3.5 w-3.5 text-indigo-600" />
                <span>Peta Incumbent &amp; Kandidat</span>
                <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0 bg-slate-200/80 text-slate-700">
                  {targets.length}
                </Badge>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("by-talent")}
                className={cn(
                  "flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-md transition-all",
                  viewMode === "by-talent"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <UserCheck className="h-3.5 w-3.5 text-purple-600" />
                <span>Daftar per Kandidat</span>
                <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0 bg-slate-200/80 text-slate-700">
                  {successors.length}
                </Badge>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("history")}
                className={cn(
                  "flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-md transition-all",
                  viewMode === "history"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                <span>Histori Suksesor</span>
                <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0 bg-slate-200/80 text-slate-700">
                  {history.length}
                </Badge>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={downloadingExcel}
                onClick={handleDownloadAllExcel}
                className="h-8 px-3 text-xs gap-1.5 border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-semibold rounded-lg"
              >
                {downloadingExcel ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                )}
                <span>{downloadingExcel ? "Mengunduh..." : "Download Excel"}</span>
              </Button>
              {canEdit && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setEditingItem(null);
                    setIsCreateOpen(true);
                  }}
                  className="h-8 px-3.5 text-xs gap-1.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold shadow-xs shrink-0 rounded-lg"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Input Suksesor</span>
                </Button>
              )}
            </div>
          </div>

          {/* Baris 2: Search Box + Filter Dropdowns (Rata penuh kiri ke kanan) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Search Box */}
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  viewMode === "by-target"
                    ? "Cari incumbent, suksesor, posisi..."
                    : viewMode === "by-talent"
                    ? "Cari nama kandidat suksesor..."
                    : "Cari riwayat, aksi, NIK..."
                }
                className="h-8 w-full pl-8 pr-3 text-xs bg-slate-50 border-slate-200 focus-visible:bg-white rounded-lg"
              />
            </div>

            {/* Filter Incumbent (Active in by-target view) */}
            {viewMode === "by-target" && (
              <select
                value={selectedTargetId}
                onChange={(e) => setSelectedTargetId(e.target.value)}
                className="h-8 sm:w-64 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:outline-hidden truncate shrink-0"
              >
                <option value="ALL">Semua Incumbent Kunci</option>
                {targets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.incumbentName} ({t.positionTitle})
                  </option>
                ))}
              </select>
            )}

            {/* Filter Kesiapan */}
            <select
              value={readinessFilter}
              onChange={(e) => setReadinessFilter(e.target.value)}
              className="h-8 sm:w-44 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:outline-hidden shrink-0"
            >
              <option value="ALL">Semua Kesiapan</option>
              <option value="READY_NOW">Hanya Ready Now</option>
              <option value="READY_LATER">Hanya Ready Later</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* ========================================================================= */}
      {/* 3. TABEL DETAIL SUKSESOR                                                  */}
      {/* ========================================================================= */}
      {viewMode === "by-target" ? (
        /* ======================================================================= */
        /* TABEL 1: PETA INCUMBENT & KANDIDAT (Adit -> Meira, Haris, dst)          */
        /* ======================================================================= */
        <Card className="overflow-hidden border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 text-indigo-600" />
                Peta Suksesi Kepemimpinan (Incumbent &amp; Kandidat Suksesor)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Menampilkan <strong>{filteredTargets.length}</strong> incumbent/posisi kunci dengan <strong>{totalDisplayedCandidates}</strong> nominasi calon suksesor.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 font-medium">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Ready Now
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" /> Ready Later
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1120px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                  <th className="p-3.5 pl-5 min-w-[250px]">Incumbent / Posisi Kunci</th>
                  <th className="p-3.5 min-w-[220px]">Kandidat Suksesor</th>
                  <th className="p-3.5 min-w-[200px]">Jabatan Saat Ini</th>
                  <th className="p-3.5 min-w-[190px]">Divisi / Departemen</th>
                  <th className="p-3.5 text-center min-w-[70px]">Gol.</th>
                  <th className="p-3.5 min-w-[140px]">Kesiapan &amp; Skor AI</th>
                  <th className="p-3.5 min-w-[120px]">Jalur Sumber</th>
                  <th className="p-3.5 min-w-[160px]">Catatan Prioritas</th>
                  <th className="p-3.5 pr-5 text-right min-w-[130px]">Detail IDP</th>
                </tr>
              </thead>

              {filteredTargets.length === 0 ? (
                <tbody>
                  <tr>
                    <td colSpan={9} className="p-12 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center space-y-2">
                        <UsersRound className="h-8 w-8 text-slate-300" />
                        <p className="text-sm font-semibold text-slate-700">Data suksesi tidak ditemukan</p>
                        <p className="text-xs text-slate-400">Coba ubah kata kunci pencarian atau filter yang digunakan.</p>
                      </div>
                    </td>
                  </tr>
                </tbody>
              ) : (
                filteredTargets.map((target) => (
                  <tbody
                    key={target.id}
                    className="divide-y divide-slate-100 border-b-2 border-slate-200/90"
                  >
                    {target.successors.map((candidate, idx) => (
                      <tr
                        key={`${target.id}-${candidate.name}-${idx}`}
                        className="hover:bg-purple-50/20 transition-colors"
                      >
                        {/* Kolom 1: Incumbent Target dengan rowSpan (contoh: Adit -> Meira, Haris) */}
                        {idx === 0 && (
                          <td
                            rowSpan={target.successors.length}
                            className="align-top border-r border-slate-200 bg-slate-50/50 p-4 pl-5 min-w-[250px]"
                          >
                            <div className="space-y-1.5 sticky top-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-sm text-slate-900 leading-snug">
                                  {target.incumbentName}
                                </span>
                                {target.golongan && (
                                  <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0">
                                    Gol. {target.golongan}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-indigo-950 leading-snug">
                                {target.positionTitle}
                              </p>
                              <p className="text-[11px] text-slate-500 font-medium">
                                {target.division}
                              </p>
                              {target.incumbentNik && (
                                <p className="text-[10px] font-mono text-slate-400">
                                  NIK: {target.incumbentNik}
                                </p>
                              )}
                              <div className="pt-2">
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-purple-800 bg-purple-50 border border-purple-200 rounded-full px-2.5 py-0.5">
                                  <UsersRound className="h-3 w-3 text-purple-600 shrink-0" />
                                  {target.successors.length} Calon Suksesor
                                </span>
                              </div>
                            </div>
                          </td>
                        )}

                        {/* Kolom 2: Candidate (Kandidat Suksesor) */}
                        <td className="p-3.5 align-middle min-w-[220px]">
                          <div className="flex items-center gap-2.5">
                            <span className="text-[10px] font-mono font-bold text-slate-400 w-4 shrink-0">
                              #{candidate.priorityOrder ?? idx + 1}
                            </span>
                            <div className="h-8 w-8 rounded-full bg-purple-100 text-purple-800 font-bold flex items-center justify-center shrink-0 text-xs border border-purple-200">
                              {candidate.name
                                .split(" ")
                                .slice(0, 2)
                                .map((p) => p[0])
                                .join("")}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate" title={candidate.name}>
                                {candidate.name}
                              </p>
                              {candidate.nik && (
                                <p className="text-[10px] font-mono text-slate-400">NIK: {candidate.nik}</p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Kolom 3: Jabatan Saat Ini */}
                        <td className="p-3.5 align-middle text-xs font-medium text-slate-800 min-w-[200px]">
                          <span className="line-clamp-2" title={candidate.currentPosition}>
                            {candidate.currentPosition || "-"}
                          </span>
                        </td>

                        {/* Kolom 4: Divisi / Departemen */}
                        <td className="p-3.5 align-middle text-xs text-slate-600 min-w-[190px]">
                          <span className="line-clamp-2" title={candidate.department}>
                            {candidate.department || "-"}
                          </span>
                        </td>

                        {/* Kolom 5: Golongan */}
                        <td className="p-3.5 align-middle text-center min-w-[70px]">
                          <span className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">
                            {candidate.golongan || "-"}
                          </span>
                        </td>

                        {/* Kolom 6: Kesiapan & Skor AI */}
                        <td className="p-3.5 align-middle min-w-[140px]">
                          <div className="flex flex-col items-start gap-1">
                            {candidate.readiness === "READY_NOW" ? (
                              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px] font-bold gap-1 px-2 py-0.5 hover:bg-emerald-100">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                                Ready Now
                              </Badge>
                            ) : candidate.readiness === "READY_LATER" ? (
                              <Badge className="bg-amber-100 text-amber-900 border-amber-200 text-[10px] font-bold gap-1 px-2 py-0.5 hover:bg-amber-100">
                                <Clock className="h-3 w-3 text-amber-700 shrink-0" />
                                Ready Later
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-slate-600 bg-slate-50 border-slate-200">
                                Kandidat
                              </Badge>
                            )}
                            {typeof candidate.aiScore === "number" ? (
                              <span className="inline-flex items-center gap-1 rounded border border-purple-200 bg-purple-50/70 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800">
                                <Sparkles className="h-2.5 w-2.5 text-purple-600 shrink-0" />
                                Skor AI: {candidate.aiScore}/100
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">Skor AI: -</span>
                            )}
                          </div>
                        </td>

                        {/* Kolom 7: Jalur Sumber */}
                        <td className="p-3.5 align-middle min-w-[120px]">
                          {candidate.source === "INTERNAL_SUBDIV" ? (
                            <span className="inline-flex items-center text-[10px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                              Internal Subdiv
                            </span>
                          ) : candidate.source === "OUTSIDE_ORGANIZATION" ? (
                            <span className="inline-flex items-center text-[10px] font-semibold text-purple-800 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-md">
                              Lintas Divisi
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500">-</span>
                          )}
                        </td>

                        {/* Kolom 8: Catatan Prioritas */}
                        <td className="p-3.5 align-middle text-[11px] text-slate-500 min-w-[160px]">
                          <span className="line-clamp-2" title={candidate.notes || ""}>
                            {candidate.notes || "-"}
                          </span>
                        </td>

                        {/* Kolom 9: Aksi IDP / Edit / Hapus */}
                        <td className="p-3.5 pr-5 align-middle text-right min-w-[190px]">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={idpLoadingName === candidate.name}
                              onClick={() => handleOpenIdpPopup(candidate.name)}
                              className="h-8 px-2.5 text-xs font-semibold gap-1.5 border-purple-200 text-purple-700 bg-purple-50/70 hover:bg-purple-100 hover:text-purple-900 transition-colors shadow-2xs rounded-lg"
                            >
                              {idpLoadingName === candidate.name ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-600" />
                              ) : (
                                <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                              )}
                              <span>Lihat IDP</span>
                              <ArrowRight className="h-3 w-3" />
                            </Button>
                            {canEdit && (
                              <>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="outline"
                                  disabled={evaluatingKey === (candidate.id || `${target.id}:${candidate.name}`)}
                                  title={`Evaluasi ulang kesiapan AI untuk ${candidate.name}`}
                                  onClick={() =>
                                    handleReEvaluateAi({
                                      candidateId: candidate.id,
                                      targetId: target.id,
                                      successorName: candidate.name,
                                      targetPositionTitle: target.positionTitle,
                                    })
                                  }
                                  className="h-8 w-8 border-purple-200 text-purple-600 hover:bg-purple-50 hover:text-purple-800"
                                >
                                  {evaluatingKey === (candidate.id || `${target.id}:${candidate.name}`) ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <RefreshCw className="h-3.5 w-3.5" />
                                  )}
                                </Button>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="outline"
                                  title={`Edit ${candidate.name}`}
                                  onClick={() => {
                                    setEditingItem({
                                      candidateId: candidate.id,
                                      targetId: target.id,
                                      targetIncumbentName: target.incumbentName,
                                      targetPositionTitle: target.positionTitle,
                                      targetGolongan: target.golongan,
                                      targetDivision: target.division,
                                      candidate,
                                    });
                                    setIsCreateOpen(true);
                                  }}
                                  className="h-8 w-8 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="outline"
                                  title={`Hapus ${candidate.name}`}
                                  onClick={() =>
                                    setDeleteTarget({
                                      candidateId: candidate.id,
                                      targetId: target.id,
                                      successorName: candidate.name,
                                      targetIncumbentName: target.incumbentName,
                                      targetPositionTitle: target.positionTitle,
                                    })
                                  }
                                  className="h-8 w-8 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))
              )}
            </table>
          </div>
        </Card>
      ) : (
        /* ======================================================================= */
        /* TABEL 2: DAFTAR PER KANDIDAT (Dia Suksesor Siapa?)                      */
        /* ======================================================================= */
        <Card className="overflow-hidden border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5 text-purple-600" />
                Daftar Suksesor Terpetakan (By Talent)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Menampilkan <strong>{filteredSuccessors.length}</strong> karyawan yang dinominasikan dalam jalur suksesi kepemimpinan.
              </p>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1080px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                  <th className="p-3.5 pl-5 min-w-[220px]">Karyawan Suksesor</th>
                  <th className="p-3.5 min-w-[200px]">Jabatan Saat Ini</th>
                  <th className="p-3.5 min-w-[190px]">Divisi / Departemen</th>
                  <th className="p-3.5 text-center min-w-[70px]">Gol.</th>
                  <th className="p-3.5 min-w-[260px]">Disiapkan Sebagai Suksesor Untuk</th>
                  <th className="p-3.5 text-center min-w-[90px]">Total Target</th>
                  <th className="p-3.5 pr-5 text-right min-w-[130px]">Detail IDP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSuccessors.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center space-y-2">
                        <UsersRound className="h-8 w-8 text-slate-300" />
                        <p className="text-sm font-semibold text-slate-700">Karyawan tidak ditemukan</p>
                        <p className="text-xs text-slate-400">Coba gunakan kata kunci pencarian yang lain.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredSuccessors.map((employee) => (
                    <tr key={employee.name} className="hover:bg-slate-50/70 transition-colors">
                      {/* Kolom 1: Karyawan */}
                      <td className="p-3.5 pl-5 align-middle min-w-[220px]">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-purple-100 text-purple-800 font-bold flex items-center justify-center shrink-0 text-xs border border-purple-200">
                            {employee.name
                              .split(" ")
                              .slice(0, 2)
                              .map((p) => p[0])
                              .join("")}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">{employee.name}</p>
                            <Badge className="bg-purple-100 text-purple-800 border-purple-200 text-[9px] px-1.5 py-0 mt-0.5">
                              🎯 Candidate Successor
                            </Badge>
                          </div>
                        </div>
                      </td>

                      {/* Kolom 2: Jabatan */}
                      <td className="p-3.5 align-middle text-xs font-medium text-slate-800 min-w-[200px]">
                        <span className="line-clamp-2">{employee.currentPosition || "-"}</span>
                      </td>

                      {/* Kolom 3: Departemen */}
                      <td className="p-3.5 align-middle text-xs text-slate-600 min-w-[190px]">
                        <span className="line-clamp-2">{employee.department || "-"}</span>
                      </td>

                      {/* Kolom 4: Golongan */}
                      <td className="p-3.5 align-middle text-center min-w-[70px]">
                        <span className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">
                          {employee.golongan || "-"}
                        </span>
                      </td>

                      {/* Kolom 5: Target Suksesi */}
                      <td className="p-3.5 align-middle min-w-[260px]">
                        <div className="space-y-1.5">
                          {employee.assignments.map((assignment, idx) => (
                            <div
                              key={`${assignment.targetIncumbentName}-${idx}`}
                              className="flex items-center justify-between gap-2 bg-slate-50/80 rounded-md p-1.5 border border-slate-200/80 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1">
                                  <Compass className="h-3 w-3 text-purple-600 shrink-0" />
                                  <span className="font-bold text-slate-900 truncate">
                                    {assignment.targetIncumbentName}
                                  </span>
                                </div>
                                <p className="text-[10px] text-slate-500 truncate pl-4">
                                  {assignment.targetPositionTitle}
                                </p>
                              </div>
                              <div className="shrink-0 flex items-center gap-1">
                                {typeof assignment.priorityOrder === "number" && (
                                  <span className="text-[9px] font-mono font-bold text-slate-500 bg-white border border-slate-200 rounded px-1 py-0">
                                    #{assignment.priorityOrder}
                                  </span>
                                )}
                                {typeof assignment.aiScore === "number" && (
                                  <span className="text-[9px] font-semibold text-purple-800 bg-purple-50 border border-purple-200 rounded px-1.5 py-0">
                                    AI {assignment.aiScore}
                                  </span>
                                )}
                                {assignment.readiness === "READY_NOW" ? (
                                  <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[9px] font-bold px-1.5 py-0">
                                    Ready Now
                                  </Badge>
                                ) : assignment.readiness === "READY_LATER" ? (
                                  <Badge className="bg-amber-100 text-amber-900 border-amber-200 text-[9px] font-bold px-1.5 py-0">
                                    Ready Later
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-[9px] text-slate-600 bg-white">
                                    Kandidat
                                  </Badge>
                                )}
                                {canEdit && assignment.targetId && (
                                  <>
                                    <Button
                                      type="button"
                                      size="icon"
                                      variant="ghost"
                                      disabled={
                                        evaluatingKey ===
                                        (assignment.candidateId || `${assignment.targetId}:${employee.name}`)
                                      }
                                      title="Evaluasi Ulang Kesiapan AI"
                                      onClick={() =>
                                        handleReEvaluateAi({
                                          candidateId: assignment.candidateId,
                                          targetId: assignment.targetId!,
                                          successorName: employee.name,
                                          targetPositionTitle: assignment.targetPositionTitle,
                                        })
                                      }
                                      className="h-6 w-6 text-purple-600 hover:text-purple-800 hover:bg-purple-50"
                                    >
                                      {evaluatingKey ===
                                      (assignment.candidateId || `${assignment.targetId}:${employee.name}`) ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : (
                                        <RefreshCw className="h-3 w-3" />
                                      )}
                                    </Button>
                                    <Button
                                      type="button"
                                      size="icon"
                                      variant="ghost"
                                      title="Edit"
                                      onClick={() => {
                                        const matchedTarget = targets.find((t) => t.id === assignment.targetId);
                                        const matchedCand = matchedTarget?.successors.find(
                                          (s) => s.id === assignment.candidateId || s.name === employee.name
                                        );
                                        if (!matchedTarget || !matchedCand) return;
                                        setEditingItem({
                                          candidateId: matchedCand.id,
                                          targetId: matchedTarget.id,
                                          targetIncumbentName: matchedTarget.incumbentName,
                                          targetPositionTitle: matchedTarget.positionTitle,
                                          targetGolongan: matchedTarget.golongan,
                                          targetDivision: matchedTarget.division,
                                          candidate: matchedCand,
                                        });
                                        setIsCreateOpen(true);
                                      }}
                                      className="h-6 w-6 text-slate-500 hover:text-slate-900"
                                    >
                                      <Pencil className="h-3 w-3" />
                                    </Button>
                                    <Button
                                      type="button"
                                      size="icon"
                                      variant="ghost"
                                      title="Hapus"
                                      onClick={() =>
                                        setDeleteTarget({
                                          candidateId: assignment.candidateId,
                                          targetId: assignment.targetId!,
                                          successorName: employee.name,
                                          targetIncumbentName: assignment.targetIncumbentName,
                                          targetPositionTitle: assignment.targetPositionTitle,
                                        })
                                      }
                                      className="h-6 w-6 text-red-500 hover:text-red-700 hover:bg-red-50"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>

                      {/* Kolom 6: Total Target */}
                      <td className="p-3.5 align-middle text-center min-w-[90px]">
                        <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-xs">
                          {employee.assignments.length}
                        </span>
                      </td>

                      {/* Kolom 7: Detail IDP */}
                      <td className="p-3.5 pr-5 align-middle text-right min-w-[130px]">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={idpLoadingName === employee.name}
                          onClick={() => handleOpenIdpPopup(employee.name)}
                          className="h-8 px-2.5 text-xs font-semibold gap-1.5 border-purple-200 text-purple-700 bg-purple-50/70 hover:bg-purple-100 hover:text-purple-900 transition-colors shadow-2xs rounded-lg"
                        >
                          {idpLoadingName === employee.name ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-600" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                          )}
                          <span>Lihat IDP</span>
                          <ArrowRight className="h-3 w-3" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* 3C. TABEL VIEW 3: HISTORI CALON SUKSESOR (AUDIT TRAIL DB)                 */}
      {/* ========================================================================= */}
      {viewMode === "history" && (
        <Card className="border-border/60 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="p-3.5 pl-5">Waktu &amp; Periode</th>
                  <th className="p-3.5">Calon Suksesor</th>
                  <th className="p-3.5">Target Posisi &amp; Incumbent</th>
                  <th className="p-3.5">Jenis Peristiwa</th>
                  <th className="p-3.5">Detail Perubahan</th>
                  <th className="p-3.5 pr-5">Pencatat &amp; Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 italic">
                      Tidak ada rekaman riwayat suksesor yang cocok dengan filter pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((item) => {
                    const actionBadge = (() => {
                      switch (item.actionType) {
                        case "INITIAL_NOMINATION":
                          return (
                            <Badge className="bg-blue-100 text-blue-800 border-blue-200 text-[10px]">
                              Nominasi Awal
                            </Badge>
                          );
                        case "READINESS_UPDATED":
                          return (
                            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px]">
                              Kesiapan Diperbarui
                            </Badge>
                          );
                        case "ROLE_CHANGED_IN_SO":
                          return (
                            <Badge className="bg-purple-100 text-purple-800 border-purple-200 text-[10px]">
                              Perubahan Jabatan di SO
                            </Badge>
                          );
                        case "PRIORITY_CHANGED":
                          return (
                            <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-[10px]">
                              Prioritas Diubah
                            </Badge>
                          );
                        case "PROMOTED_TO_TARGET":
                          return (
                            <Badge className="bg-teal-100 text-teal-800 border-teal-200 text-[10px]">
                              Dipromosikan ke Target
                            </Badge>
                          );
                        case "CANDIDATE_DATA_UPDATED":
                          return (
                            <Badge className="bg-sky-100 text-sky-800 border-sky-200 text-[10px]">
                              Data Diperbarui
                            </Badge>
                          );
                        case "CANDIDATE_REMOVED":
                          return (
                            <Badge className="bg-red-100 text-red-800 border-red-200 text-[10px]">
                              Dihapus dari Pipeline
                            </Badge>
                          );
                        default:
                          return (
                            <Badge variant="outline" className="text-[10px] text-slate-700">
                              {item.actionType}
                            </Badge>
                          );
                      }
                    })();

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                        {/* Kolom 1: Waktu & Periode */}
                        <td className="p-3.5 pl-5 align-middle">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-semibold text-slate-900">
                              {new Date(item.createdAt).toLocaleDateString("id-ID", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(item.createdAt).toLocaleTimeString("id-ID", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })} WIB
                            </span>
                            <Badge variant="outline" className="w-fit text-[9px] mt-1 text-slate-500 bg-slate-50">
                              Periode {item.periodYear}
                            </Badge>
                          </div>
                        </td>

                        {/* Kolom 2: Calon Suksesor */}
                        <td className="p-3.5 align-middle">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900 text-xs">
                              {item.candidateName}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">
                              NIK: {item.candidateNik}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {item.newDepartment || item.previousDepartment || "-"}
                            </span>
                          </div>
                        </td>

                        {/* Kolom 3: Target Posisi */}
                        <td className="p-3.5 align-middle">
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-800 text-xs">
                              {item.targetPosition || "-"}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              Incumbent: <strong className="text-slate-700">{item.targetIncumbent || "-"}</strong>
                            </span>
                          </div>
                        </td>

                        {/* Kolom 4: Jenis Aksi */}
                        <td className="p-3.5 align-middle">
                          {actionBadge}
                        </td>

                        {/* Kolom 5: Detail Perubahan */}
                        <td className="p-3.5 align-middle">
                          <div className="flex flex-col gap-1 text-[11px]">
                            {item.previousReadiness && item.previousReadiness !== item.newReadiness && (
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-400">Kesiapan:</span>
                                <span className="line-through text-slate-400">{item.previousReadiness}</span>
                                <ArrowRight className="h-3 w-3 text-slate-400" />
                                <span className="font-semibold text-emerald-700">{item.newReadiness}</span>
                              </div>
                            )}
                            {item.previousPosition && item.previousPosition !== item.newPosition && (
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-400">Jabatan SO:</span>
                                <span className="line-through text-slate-400">{item.previousPosition}</span>
                                <ArrowRight className="h-3 w-3 text-slate-400" />
                                <span className="font-semibold text-purple-700">{item.newPosition}</span>
                              </div>
                            )}
                            {item.previousPriority && item.previousPriority !== item.newPriority && (
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-400">Prioritas:</span>
                                <span>Urutan #{item.previousPriority}</span>
                                <ArrowRight className="h-3 w-3 text-slate-400" />
                                <span className="font-semibold text-amber-700">Urutan #{item.newPriority}</span>
                              </div>
                            )}
                            {!item.previousReadiness && (
                              <div className="text-[10px] text-slate-500">
                                Kesiapan awal: <strong className="text-slate-700">{item.newReadiness || "-"}</strong>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Kolom 6: Pencatat & Catatan */}
                        <td className="p-3.5 pr-5 align-middle">
                          <div className="flex flex-col">
                            <span className="text-[11px] font-medium text-slate-800">
                              {item.performedBy || "Sistem"}
                            </span>
                            <span className="text-[10px] text-slate-500 italic max-w-xs line-clamp-2">
                              {item.notes || "-"}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* 4. MODAL INPUT / EDIT SUKSESOR MANUAL                                     */}
      {/* ========================================================================= */}
      <SuccessionCreateModal
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingItem(null);
        }}
        knownTargets={targets}
        availableEmployees={availableEmployees}
        managerEmployees={managerEmployees}
        divisions={divisions}
        positions={positions}
        golongans={golongans}
        editingItem={editingItem}
        onSuccess={(payload, options) => {
          syncSuccessionPayload(payload);
          if (!options?.keepOpen) {
            setIsCreateOpen(false);
            setEditingItem(null);
          }
          router.refresh();
        }}
      />

      {/* Konfirmasi Hapus Suksesor */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Hapus Kandidat Suksesor?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600 pt-1">
              Anda akan menghapus nominasi suksesor{" "}
              <strong className="text-slate-900">{deleteTarget?.successorName}</strong> dari posisi
              target <strong className="text-slate-900">{deleteTarget?.targetPositionTitle}</strong>{" "}
              ({deleteTarget?.targetIncumbentName}). Tindakan ini akan dicatat pada tab Riwayat Perubahan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="bg-red-600 hover:bg-red-700 text-white gap-1.5"
            >
              {deleting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>Ya, Hapus Suksesor</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* ========================================================================= */}
      {/* 5. MODAL POP-UP DETAIL IDP (SAMA PERSIS DENGAN LEARNING IDP)              */}
      {/* ========================================================================= */}
      <IdpDetailDialog
        selectedEmployee={selectedIdpEmployee}
        detailMode={idpDetailMode}
        onChangeDetailMode={setIdpDetailMode}
        onClose={() => setSelectedIdpEmployee(null)}
        trainingRequests={idpTrainingRequests}
        canEdit={false}
        canApprove={false}
      />
    </div>
  );
}
