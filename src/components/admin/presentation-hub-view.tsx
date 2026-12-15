"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ClipboardEdit,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  ALL_CRITERIA_KEYS,
  CONCLUSION_OPTIONS,
  PANELIST_DIMENSIONS,
  RATING_OPTIONS,
  ratingValueToLabel,
} from "@/lib/panelist-coaching-criteria";
import type { PresentationSessionSummary } from "@/lib/services/panelist-presentation.service";
import { PresentationBeritaAcaraButton } from "@/components/admin/presentation-berita-acara-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface DirectoryEmployeeOption {
  nik: string;
  name: string;
  department: string;
  position: string;
  email: string;
}

const PRESENTATION_TYPE_OPTIONS = [
  "Coaching",
  "Assessment",
  "Promotion",
  "Promotion to Permanent",
  "Promotion to Manager",
  "Promotion to Superintendent",
  "Promotion to Supervisor",
  "Mid Evaluation Program",
  "Final Evaluation Program",
  "Lainnya",
] as const;

type TimeZoneCode = "WIB" | "WITA" | "WIT";

function parseTimeRangeValue(raw: string): {
  start: string;
  end: string;
  tz: TimeZoneCode;
} {
  const upper = (raw || "").toUpperCase();
  const tz: TimeZoneCode = /\bWIT\b/.test(upper) && !/\bWITA\b/.test(upper)
    ? "WIT"
    : /\bWITA\b/.test(upper)
      ? "WITA"
      : "WIB";
  const matches = (raw || "").match(/(\d{1,2})[:.](\d{2})/g) || [];
  const norm = (hm?: string) => {
    if (!hm) return "";
    const [h, m] = hm.split(/[:.]/).map((n) => parseInt(n, 10));
    if (!Number.isFinite(h) || !Number.isFinite(m)) return "";
    return `${String(Math.max(0, Math.min(23, h))).padStart(2, "0")}:${String(Math.max(0, Math.min(59, m))).padStart(2, "0")}`;
  };
  return {
    start: norm(matches[0]),
    end: norm(matches[1]),
    tz,
  };
}

function shiftHmLabel(hm: string, deltaHours: number): string {
  const [h, m] = hm.split(":").map((n) => parseInt(n, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return "";
  const totalMin = ((h + deltaHours + 24) % 24) * 60 + m;
  return `${String(Math.floor(totalMin / 60)).padStart(2, "0")}:${String(totalMin % 60).padStart(2, "0")}`;
}

function PresentationTimeField({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const parsed = parseTimeRangeValue(value);

  const emit = (nextStart: string, nextEnd: string, nextTz: TimeZoneCode) => {
    if (!nextStart && !nextEnd) {
      onChange("");
      return;
    }
    if (nextStart && nextEnd) {
      onChange(`${nextStart} - ${nextEnd} ${nextTz}`);
      return;
    }
    onChange(`${nextStart || nextEnd} ${nextTz}`);
  };

  const previewText = (() => {
    if (!parsed.start) return null;
    if (parsed.tz === "WIB") {
      const s = shiftHmLabel(parsed.start, 1);
      const e = parsed.end ? ` - ${shiftHmLabel(parsed.end, 1)}` : "";
      return `Untuk penerima WITA: ${s}${e} WITA`;
    }
    if (parsed.tz === "WITA") {
      const s = shiftHmLabel(parsed.start, -1);
      const e = parsed.end ? ` - ${shiftHmLabel(parsed.end, -1)}` : "";
      return `Untuk penerima WIB: ${s}${e} WIB`;
    }
    const sWib = shiftHmLabel(parsed.start, -2);
    const sWita = shiftHmLabel(parsed.start, -1);
    return `Konversi: ${sWib} WIB / ${sWita} WITA`;
  })();

  return (
    <div className="mt-1 space-y-1">
      <div className="flex items-center gap-1.5">
        <Input
          type="time"
          value={parsed.start}
          onChange={(e) => emit(e.target.value, parsed.end, parsed.tz)}
          className="h-9 bg-white text-xs"
          aria-label="Jam mulai presentasi"
        />
        <span className="text-xs text-slate-400">–</span>
        <Input
          type="time"
          value={parsed.end}
          onChange={(e) => emit(parsed.start, e.target.value, parsed.tz)}
          className="h-9 bg-white text-xs"
          aria-label="Jam selesai presentasi"
        />
        <select
          value={parsed.tz}
          onChange={(e) => emit(parsed.start, parsed.end, e.target.value as TimeZoneCode)}
          className="h-9 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700"
          aria-label="Zona waktu presentasi"
        >
          <option value="WIB">WIB</option>
          <option value="WITA">WITA</option>
          <option value="WIT">WIT</option>
        </select>
      </div>
      {previewText && (
        <p className="text-[11px] font-medium text-emerald-700">{previewText}</p>
      )}
    </div>
  );
}

function conclusionBadgeClass(conclusion: string) {
  const c = conclusion.toLowerCase();
  if (c.includes("tidak lolos") || c.includes("not passed")) {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  if (c.includes("mengulang") || c.includes("need review")) {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  if (c.includes("menunggu")) {
    return "border-slate-200 bg-slate-100 text-slate-600";
  }
  return "border-emerald-200 bg-emerald-50 text-emerald-800";
}

function EmployeeSearchPicker({
  label,
  placeholder,
  value,
  options,
  onChange,
  onSelect,
  onClear,
  required = false,
}: {
  label: string;
  placeholder: string;
  value: string;
  options: DirectoryEmployeeOption[];
  onChange: (val: string) => void;
  onSelect: (emp: DirectoryEmployeeOption) => void;
  onClear?: () => void;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    const list = q
      ? options.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.nik.toLowerCase().includes(q) ||
            e.department.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q)
        )
      : options;
    return list.slice(0, 30);
  }, [options, value]);

  return (
    <div className="relative">
      <label className="text-xs font-semibold text-slate-700">{label}</label>
      <div className="relative mt-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
        <Input
          required={required}
          value={value}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="h-9 pl-8 pr-8 text-xs"
          autoComplete="off"
        />
        {value && onClear && (
          <button
            type="button"
            onClick={() => {
              onClear();
              setOpen(true);
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {open && (
        <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {filtered.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-muted-foreground">
              Tidak ditemukan di Data Karyawan.
            </div>
          ) : (
            filtered.map((emp, idx) => (
              <button
                key={`${emp.nik || emp.name}-${idx}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(emp);
                  setOpen(false);
                }}
                className="flex w-full flex-col items-start gap-0.5 border-b border-slate-100 px-3 py-2 text-left transition-colors last:border-b-0 hover:bg-emerald-50"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    {emp.name}
                  </span>
                  {emp.nik && (
                    <span className="font-mono text-[10px] text-slate-400">
                      {emp.nik}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500 truncate w-full">
                  {emp.department || "-"}
                  {emp.email && emp.email !== "-" ? ` · ${emp.email}` : ""}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function PresentationHubView({
  initialSessions,
  employees,
  currentUserName,
  currentUserEmail,
  initialEvaluateSessionId,
  initialTab,
  lockedMode,
}: {
  initialSessions: PresentationSessionSummary[];
  employees: DirectoryEmployeeOption[];
  currentUserName: string;
  currentUserEmail: string;
  initialEvaluateSessionId?: string;
  initialTab?: string;
  lockedMode?: "MONITORING" | "ASSIGN";
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [sessions, setSessions] =
    useState<PresentationSessionSummary[]>(initialSessions);
  const resolveTab = (tabVal?: string | null) => {
    if (lockedMode) return lockedMode;
    if (tabVal === "assign") return "ASSIGN" as const;
    return "MONITORING" as const;
  };
  const [activeTab, setActiveTab] = useState<"MONITORING" | "ASSIGN" | "FORM">(
    () => resolveTab(initialTab)
  );

  useEffect(() => {
    const tabParam = searchParams?.get("tab");
    setActiveTab(resolveTab(tabParam));
  }, [searchParams, lockedMode]);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [editingSession, setEditingSession] = useState<{
    id: string;
    participantName: string;
    participantNik: string;
    participantDept: string;
    presentationType: string;
    title: string;
    presentationDate: string;
    presentationTime: string;
    location: string;
    panelists: Array<{ nik: string; name: string; email: string }>;
  } | null>(null);
  const [editPanelistSearch, setEditPanelistSearch] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savingResultId, setSavingResultId] = useState<string | null>(null);

  // HR Assign Session State
  const todayStr = new Date().toISOString().slice(0, 10);
  const [assignParticipantName, setAssignParticipantName] = useState("");
  const [assignParticipantNik, setAssignParticipantNik] = useState("");
  const [assignParticipantDept, setAssignParticipantDept] = useState("");
  const [assignParticipantEmail, setAssignParticipantEmail] = useState("");
  const [assignType, setAssignType] = useState<string>("Coaching");
  const [assignTitle, setAssignTitle] = useState("");
  const [assignDate, setAssignDate] = useState(todayStr);
  const [assignTime, setAssignTime] = useState("");
  const [assignLocation, setAssignLocation] = useState("");
  const [assignStep, setAssignStep] = useState<1 | 2>(1);
  const [panelistSearch, setPanelistSearch] = useState("");
  const [manualPanelistName, setManualPanelistName] = useState("");
  const [manualPanelistEmail, setManualPanelistEmail] = useState("");
  const [editManualPanelistName, setEditManualPanelistName] = useState("");
  const [editManualPanelistEmail, setEditManualPanelistEmail] = useState("");
  const [selectedPanelists, setSelectedPanelists] = useState<
    Array<{ nik: string; name: string; email: string }>
  >([]);
  const [assigning, setAssigning] = useState(false);

  // Panelist Form State
  const initialSession =
    initialSessions.find((s) => s.id === initialEvaluateSessionId) ??
    initialSessions[0] ??
    null;
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    initialSession?.id ?? ""
  );
  const [evalDate, setEvalDate] = useState(
    initialSession?.presentationDate || todayStr
  );
  const [evalPanelistName, setEvalPanelistName] = useState(currentUserName);
  const [evalParticipantName, setEvalParticipantName] = useState(
    initialSession?.participantName || ""
  );
  const [evalParticipantDept, setEvalParticipantDept] = useState(
    initialSession?.participantDept || ""
  );
  const [scores, setScores] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const k of ALL_CRITERIA_KEYS) init[k] = 3;
    return init;
  });
  const [strength, setStrength] = useState("");
  const [weakness, setWeakness] = useState("");
  const [conclusion, setConclusion] = useState<string>(CONCLUSION_OPTIONS[0]);
  const [additionalNote, setAdditionalNote] = useState("");
  const [submittingEval, setSubmittingEval] = useState(false);

  const liveAverage = useMemo(() => {
    const vals = ALL_CRITERIA_KEYS.map((k) => scores[k] ?? 0).filter(
      (v) => v >= 1 && v <= 4
    );
    if (vals.length === 0) return 0;
    return Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2));
  }, [scores]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (typeFilter !== "ALL" && s.presentationType !== typeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.participantName.toLowerCase().includes(q) ||
        s.participantDept.toLowerCase().includes(q) ||
        (s.title || "").toLowerCase().includes(q) ||
        s.assignments.some((a) => a.panelistName.toLowerCase().includes(q))
      );
    });
  }, [sessions, searchQuery, typeFilter]);

  const kpi = useMemo(() => {
    const total = sessions.length;
    const completed = sessions.filter((s) => s.status === "COMPLETED").length;
    const withScores = sessions.filter((s) => s.submittedCount > 0);
    const avg =
      withScores.length > 0
        ? Number(
            (
              withScores.reduce((sum, s) => sum + s.overallAverage, 0) /
              withScores.length
            ).toFixed(2)
          )
        : 0;
    const totalSubmittedForms = sessions.reduce(
      (sum, s) => sum + s.submittedCount,
      0
    );
    return { total, completed, avg, totalSubmittedForms };
  }, [sessions]);

  function openEvaluateForSession(session: PresentationSessionSummary) {
    setSelectedSessionId(session.id);
    setEvalDate(session.presentationDate);
    setEvalParticipantName(session.participantName);
    setEvalParticipantDept(session.participantDept);
    setActiveTab("FORM");
  }

  function handleSelectSessionInForm(sessionId: string) {
    setSelectedSessionId(sessionId);
    const found = sessions.find((s) => s.id === sessionId);
    if (found) {
      setEvalDate(found.presentationDate);
      setEvalParticipantName(found.participantName);
      setEvalParticipantDept(found.participantDept);
    }
  }

  function handleAddPanelist(emp: DirectoryEmployeeOption) {
    if (
      selectedPanelists.some(
        (p) => p.name.toLowerCase() === emp.name.toLowerCase()
      )
    ) {
      setPanelistSearch("");
      return;
    }
    setSelectedPanelists((prev) => [
      ...prev,
      {
        nik: emp.nik,
        name: emp.name,
        email: emp.email && emp.email !== "-" ? emp.email : "",
      },
    ]);
    setPanelistSearch("");
  }

  async function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    if (!assignParticipantName.trim() || selectedPanelists.length === 0) {
      toast.error("Pilih peserta dan minimal 1 panelist.");
      return;
    }
    setAssigning(true);
    try {
      const res = await fetch("/api/presentation/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: assignParticipantName,
          participantNik: assignParticipantNik,
          participantDept: assignParticipantDept || "-",
          presentationType: assignType,
          title: assignTitle,
          presentationDate: assignDate,
          presentationTime: assignTime,
          location: assignLocation,
          panelists: selectedPanelists,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal membuat sesi presentasi.");
      }
      setSessions(json.sessions);
      const sentCount = (json.emailResults as Array<{ sent: boolean }>).filter(
        (r) => r.sent
      ).length;
      toast.success(
        `Sesi presentasi dibuat! Notifikasi email terkirim ke ${sentCount}/${selectedPanelists.length} panelist.`
      );
      setAssignParticipantName("");
      setAssignParticipantNik("");
      setAssignParticipantDept("");
      setAssignParticipantEmail("");
      setAssignTitle("");
      setAssignTime("");
      setAssignLocation("");
      setAssignStep(1);
      setSelectedPanelists([]);
      if (lockedMode === "ASSIGN") {
        router.push("/panelist-presentation");
        router.refresh();
      } else {
        setActiveTab("MONITORING");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal membuat sesi presentasi."
      );
    } finally {
      setAssigning(false);
    }
  }

  async function handleSubmitEvaluation(e: React.FormEvent) {
    e.preventDefault();
    if (!evalParticipantName.trim() || !evalPanelistName.trim() || !evalDate) {
      toast.error("Mohon lengkapi Tanggal, Nama Penilai, dan Nama Peserta.");
      return;
    }
    setSubmittingEval(true);
    try {
      const res = await fetch("/api/presentation/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: selectedSessionId || undefined,
          presentationDate: evalDate,
          panelistName: evalPanelistName,
          panelistEmail: currentUserEmail,
          participantName: evalParticipantName,
          participantDept: evalParticipantDept || "-",
          scores,
          strength,
          weakness,
          conclusion,
          additionalNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan penilaian.");
      }
      setSessions(json.sessions);
      toast.success(`Penilaian untuk ${evalParticipantName} berhasil disimpan.`);
      setStrength("");
      setWeakness("");
      setAdditionalNote("");
      const resetScores: Record<string, number> = {};
      for (const k of ALL_CRITERIA_KEYS) resetScores[k] = 3;
      setScores(resetScores);
      setActiveTab("MONITORING");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan penilaian."
      );
    } finally {
      setSubmittingEval(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSession) return;
    if (editingSession.panelists.length === 0) {
      toast.error("Minimal 1 panelist harus dipilih.");
      return;
    }
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/presentation/sessions/${editingSession.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantName: editingSession.participantName,
          participantNik: editingSession.participantNik || null,
          participantDept: editingSession.participantDept,
          presentationType: editingSession.presentationType,
          title: editingSession.title,
          presentationDate: editingSession.presentationDate,
          presentationTime: editingSession.presentationTime,
          location: editingSession.location,
          panelists: editingSession.panelists,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memperbarui sesi presentasi.");
      }
      setSessions(json.sessions);
      setEditingSession(null);
      const emailResults = Array.isArray(json.emailResults)
        ? (json.emailResults as Array<{ sent: boolean }>)
        : [];
      if (emailResults.length > 0) {
        const sentCount = emailResults.filter((r) => r.sent).length;
        toast.success(
          `Data sesi diperbarui. Notifikasi email terkirim ke ${sentCount}/${emailResults.length} panelist baru.`
        );
      } else {
        toast.success("Data sesi presentasi berhasil diperbarui.");
      }
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui sesi.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleUpdateFinalResult(sessionId: string, finalResult: string) {
    setSavingResultId(sessionId);
    try {
      const res = await fetch(`/api/presentation/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ finalResult: finalResult || null }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memperbarui hasil akhir.");
      }
      setSessions(json.sessions);
      toast.success("Hasil keputusan HR berhasil disimpan.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan hasil.");
    } finally {
      setSavingResultId(null);
    }
  }

  async function handleDeleteSession(s: PresentationSessionSummary) {
    const ok = window.confirm(
      `Hapus sesi presentasi "${s.participantName}" (${s.presentationDate})? Semua penilaian terkait sesi ini juga akan terhapus.`
    );
    if (!ok) return;

    setDeletingId(s.id);
    try {
      const res = await fetch(`/api/presentation/sessions/${s.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menghapus sesi presentasi.");
      }
      setSessions(json.sessions);
      toast.success(`Sesi "${s.participantName}" berhasil dihapus.`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus sesi.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards (Monitoring view) */}
      {activeTab === "MONITORING" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Sesi Presentasi</p>
              <p className="text-xl font-bold text-slate-900">{kpi.total} sesi</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Penilaian Masuk</p>
              <p className="text-xl font-bold text-slate-900">
                {kpi.totalSubmittedForms} form
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Rata-rata Skor</p>
              <p className="text-xl font-bold text-slate-900">
                {kpi.avg.toFixed(2)}{" "}
                <span className="text-xs font-normal text-slate-500">/ 4.00</span>
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-700">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Sesi Lengkap</p>
              <p className="text-xl font-bold text-slate-900">
                {kpi.completed} / {kpi.total}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
      )}

      {/* TAB 1: MONITORING PESERTA */}
      {activeTab === "MONITORING" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama peserta, departemen, atau panelist..."
                className="h-9 pl-9 text-xs"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <option value="ALL">Semua Jenis Presentasi</option>
              {PRESENTATION_TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <Button
              asChild
              size="sm"
              className="h-9 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
            >
              <Link href="/panelist-presentation/assign">
                <Plus className="h-3.5 w-3.5" />
                Buat Sesi &amp; Tugaskan Panelis
              </Link>
            </Button>
          </div>

          {filteredSessions.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-14 text-center space-y-3">
                <ClipboardCheck className="mx-auto h-10 w-10 text-slate-300" />
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    Belum ada sesi presentasi
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    HR dapat menugaskan panelis melalui tab <strong>Tugaskan Panelis &amp; Kirim Email</strong>.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="overflow-hidden border-slate-200 bg-white shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1180px] text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="min-w-[180px] px-4 py-3">Peserta</th>
                      <th className="min-w-[150px] px-3 py-3">Jenis &amp; Topik</th>
                      <th className="px-3 py-3 whitespace-nowrap">Tanggal</th>
                      <th className="min-w-[160px] px-3 py-3">Panelist</th>
                      <th className="px-3 py-3 whitespace-nowrap">Rata-rata</th>
                      <th className="min-w-[185px] px-3 py-3">Hasil (HR)</th>
                      <th className="px-3 py-3 text-right whitespace-nowrap">Aksi</th>
                      <th className="px-4 py-3 text-center whitespace-nowrap">Berita Acara</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSessions.map((s) => (
                      <tr key={s.id} className="align-middle hover:bg-emerald-50/40 transition-colors">
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-slate-900 truncate" title={s.participantName}>
                            {s.participantName}
                          </p>
                          <p className="text-[11px] text-slate-500 line-clamp-2" title={s.participantDept || "-"}>
                            {s.participantDept || "-"}
                          </p>
                        </td>

                        <td className="max-w-[220px] px-3 py-3.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge
                              variant="outline"
                              className="border-blue-200 bg-blue-50 text-[10.5px] font-semibold text-blue-800 whitespace-nowrap"
                            >
                              {s.presentationType}
                            </Badge>
                            {s.hasAiSummary && (
                              <Badge
                                variant="outline"
                                className="gap-1 border-violet-200 bg-violet-50 text-[10px] text-violet-700 whitespace-nowrap"
                              >
                                <Sparkles className="h-2.5 w-2.5" /> AI
                              </Badge>
                            )}
                          </div>
                          {s.title && (
                            <p className="mt-1 text-xs text-slate-600 whitespace-normal break-words leading-snug" title={s.title}>
                              {s.title}
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3.5 text-xs font-medium text-slate-700">
                          <p className="whitespace-nowrap">{s.presentationDate}</p>
                          {s.presentationTime && (
                            <p className="text-[11px] text-slate-500 whitespace-nowrap">{s.presentationTime}</p>
                          )}
                          {s.location && (
                            <p className="text-[11px] text-slate-500 truncate" title={s.location}>
                              {s.location}
                            </p>
                          )}
                        </td>

                        <td className="max-w-[220px] px-3 py-3.5">
                          {s.assignments.length === 0 ? (
                            <span className="text-xs text-slate-400">-</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {s.assignments.map((a) => (
                                <span
                                  key={a.id}
                                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                                    a.status === "SUBMITTED"
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                      : "border-slate-200 bg-slate-50 text-slate-600"
                                  }`}
                                >
                                  {a.status === "SUBMITTED" ? (
                                    <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />
                                  ) : (
                                    <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                                  )}
                                  {a.panelistName}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="max-w-[220px] px-3 py-3.5">
                          <div className="space-y-0.5">
                            <p className="text-xs font-bold text-slate-900 whitespace-nowrap">
                              {s.submittedCount > 0
                                ? `${s.overallAverage.toFixed(2)} / 4.00 (${s.ratingLabel})`
                                : "Belum ada nilai"}
                            </p>
                            <p className="text-[11px] text-slate-500 whitespace-nowrap">
                              {s.submittedCount}/{s.assignedCount || s.submittedCount} Panelis
                            </p>
                            {s.voteBreakdown && (
                              <p className="text-[10.5px] font-medium text-slate-600 truncate" title={s.voteBreakdown}>
                                {s.voteBreakdown}
                              </p>
                            )}
                          </div>
                        </td>

                        <td className="max-w-[220px] px-3 py-3.5">
                          <select
                            aria-label={`Hasil akhir ${s.participantName}`}
                            value={s.finalResult ?? ""}
                            disabled={savingResultId === s.id}
                            onChange={(e) => handleUpdateFinalResult(s.id, e.target.value)}
                            className={`h-8 w-[180px] min-w-[180px] rounded-lg border px-2 text-[11px] font-semibold transition-colors ${
                              s.finalResult
                                ? conclusionBadgeClass(s.finalResult)
                                : "border-slate-200 bg-slate-50 text-slate-600"
                            }`}
                          >
                            <option value="">Belum Diputuskan</option>
                            {CONCLUSION_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-3 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              asChild
                              size="sm"
                              className="h-8 gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5"
                            >
                              <Link href={`/panelist-presentation/${s.id}`}>
                                Lihat Detail
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setEditPanelistSearch("");
                                setEditingSession({
                                  id: s.id,
                                  participantName: s.participantName,
                                  participantNik: s.participantNik || "",
                                  participantDept: s.participantDept,
                                  presentationType: s.presentationType,
                                  title: s.title || "",
                                  presentationDate: s.presentationDate,
                                  presentationTime: s.presentationTime || "",
                                  location: s.location || "",
                                  panelists: s.assignments.map((a) => ({
                                    nik: a.panelistNik || "",
                                    name: a.panelistName,
                                    email: a.panelistEmail || "",
                                  })),
                                });
                              }}
                              className="h-8 w-8 p-0 text-slate-600 hover:text-slate-900"
                              title="Edit Sesi"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={deletingId === s.id}
                              onClick={() => handleDeleteSession(s)}
                              className="h-8 w-8 p-0 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              title="Hapus Sesi"
                            >
                              {deletingId === s.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 text-center whitespace-nowrap">
                          <PresentationBeritaAcaraButton sessionId={s.id} compact label="Unduh" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: HR ASSIGN PANELISTS & SEND EMAIL */}
      {activeTab === "ASSIGN" && (
        <form onSubmit={handleCreateSession}>
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="border-b bg-slate-50/80 pb-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900">
                    Tugaskan Panelist &amp; Kirim Notifikasi Email
                  </CardTitle>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Isi data peserta dan jadwal presentasi terlebih dahulu, lalu lanjut memilih panelist penilai.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setAssignStep(1)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition-colors ${
                      assignStep === 1
                        ? "bg-emerald-700 text-white"
                        : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                    }`}
                  >
                    <span>1.</span> Peserta &amp; Jadwal
                  </button>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <button
                    type="button"
                    onClick={() => {
                      if (!assignParticipantName.trim() || !assignDate) {
                        toast.error("Lengkapi nama peserta dan tanggal presentasi terlebih dahulu.");
                        return;
                      }
                      setAssignStep(2);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition-colors ${
                      assignStep === 2
                        ? "bg-sky-700 text-white"
                        : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                    }`}
                  >
                    <span>2.</span> Pilih Panelist ({selectedPanelists.length})
                  </button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-5 sm:p-6 space-y-6">
              {/* STEP 1: PESERTA PRESENTASI */}
              {assignStep === 1 && (
                <>
                  <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/30 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/70 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                      1
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Peserta yang Akan Presentasi
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Pilih karyawan yang akan mempresentasikan materi beserta detail jadwalnya.
                      </p>
                    </div>
                  </div>
                  {assignParticipantNik && (
                    <Badge variant="outline" className="border-emerald-300 bg-white text-[11px] text-emerald-800">
                      NIK/NPK: {assignParticipantNik}
                    </Badge>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <EmployeeSearchPicker
                    required
                    label="Nama Peserta (Data Karyawan) *"
                    placeholder="Ketik nama / NIK peserta..."
                    value={assignParticipantName}
                    options={employees}
                    onChange={setAssignParticipantName}
                    onSelect={(emp) => {
                      setAssignParticipantName(emp.name);
                      setAssignParticipantNik(emp.nik);
                      setAssignParticipantDept(emp.department || "");
                      setAssignParticipantEmail(emp.email && emp.email !== "-" ? emp.email : "");
                    }}
                    onClear={() => {
                      setAssignParticipantName("");
                      setAssignParticipantNik("");
                      setAssignParticipantDept("");
                      setAssignParticipantEmail("");
                    }}
                  />
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Email Peserta
                    </label>
                    <Input
                      type="email"
                      value={assignParticipantEmail}
                      onChange={(e) => setAssignParticipantEmail(e.target.value)}
                      placeholder="Otomatis terisi atau ketik manual..."
                      className="mt-1 h-9 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Departemen Peserta *
                    </label>
                    <Input
                      required
                      value={assignParticipantDept}
                      onChange={(e) => setAssignParticipantDept(e.target.value)}
                      placeholder="Otomatis dari Data Karyawan"
                      className="mt-1 h-9 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Jenis Presentasi *
                    </label>
                    <select
                      value={assignType}
                      onChange={(e) => setAssignType(e.target.value)}
                      className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800"
                    >
                      {PRESENTATION_TYPE_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Tanggal Presentasi *
                    </label>
                    <Input
                      type="date"
                      required
                      value={assignDate}
                      onChange={(e) => setAssignDate(e.target.value)}
                      className="mt-1 h-9 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Jam Presentasi
                    </label>
                    <PresentationTimeField
                      value={assignTime}
                      onChange={setAssignTime}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Lokasi / Link Meeting
                    </label>
                    <Input
                      value={assignLocation}
                      onChange={(e) => setAssignLocation(e.target.value)}
                      placeholder="Contoh: Ruang Meeting Lt. 2 / MS Teams"
                      className="mt-1 h-9 bg-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="text-xs font-semibold text-slate-700">
                      Topik / Judul Presentasi (Opsional)
                    </label>
                    <Input
                      value={assignTitle}
                      onChange={(e) => setAssignTitle(e.target.value)}
                      placeholder="Contoh: Project Improvement / Promosi..."
                      className="mt-1 h-9 bg-white text-xs"
                    />
                  </div>
                </div>
              </div>

                  <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        if (lockedMode === "ASSIGN") {
                          router.push("/panelist-presentation");
                        } else {
                          setActiveTab("MONITORING");
                        }
                      }}
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        if (!assignParticipantName.trim()) {
                          toast.error("Pilih atau isi Nama Peserta terlebih dahulu.");
                          return;
                        }
                        if (!assignParticipantDept.trim()) {
                          toast.error("Departemen Peserta wajib diisi.");
                          return;
                        }
                        if (!assignDate) {
                          toast.error("Tanggal Presentasi wajib diisi.");
                          return;
                        }
                        setAssignStep(2);
                      }}
                      className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      Lanjut ke Pilih Panelist
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </>
              )}

              {/* STEP 2: DAFTAR PANELIST PENILAI */}
              {assignStep === 2 && (
                <>
                  {/* Ringkasan Peserta dari Step 1 */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-900">
                        Peserta: {assignParticipantName}{" "}
                        <span className="font-normal text-slate-600">
                          ({assignParticipantDept || "-"})
                        </span>
                      </p>
                      <p className="text-slate-600">
                        {assignType} · {assignDate}
                        {assignTime ? ` (${assignTime})` : ""}
                        {assignLocation ? ` · ${assignLocation}` : ""}
                        {assignTitle ? ` · Topik: ${assignTitle}` : ""}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setAssignStep(1)}
                      className="h-7 bg-white text-[11px]"
                    >
                      Ubah Data Peserta
                    </Button>
                  </div>

                  <div className="rounded-2xl border border-sky-200/80 bg-sky-50/30 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200/70 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-700 text-xs font-bold text-white">
                      2
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Panelist Penilai &amp; Email Notifikasi
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Pilih karyawan yang ditunjuk sebagai panelist. Email terisi otomatis dan dapat diedit sebelum notifikasi dikirim.
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="border-sky-300 bg-white text-[11px] text-sky-800">
                    {selectedPanelists.length} Panelist Dipilih
                  </Badge>
                </div>

                <EmployeeSearchPicker
                  label="Cari &amp; Tambah Panelist dari Data Karyawan (Dakar)"
                  placeholder="Ketik nama, NIK, atau email panelist dari Data Karyawan..."
                  value={panelistSearch}
                  options={employees}
                  onChange={setPanelistSearch}
                  onSelect={handleAddPanelist}
                  onClear={() => setPanelistSearch("")}
                />

                {/* Input Manual Panelis Non-Dakar */}
                <div className="rounded-xl border border-dashed border-sky-300 bg-white/80 p-3 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-700">
                    Tambah Panelist Non-Dakar / Eksternal (Input Manual)
                  </p>
                  <div className="grid gap-2 sm:grid-cols-[1fr_1.2fr_auto]">
                    <Input
                      value={manualPanelistName}
                      onChange={(e) => setManualPanelistName(e.target.value)}
                      placeholder="Nama lengkap panelist..."
                      className="h-8 text-xs bg-white"
                    />
                    <Input
                      type="email"
                      value={manualPanelistEmail}
                      onChange={(e) => setManualPanelistEmail(e.target.value)}
                      placeholder="Email panelist..."
                      className="h-8 text-xs bg-white"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const name = manualPanelistName.trim();
                        const email = manualPanelistEmail.trim();
                        if (!name) {
                          toast.error("Nama panelist wajib diisi.");
                          return;
                        }
                        if (!email) {
                          toast.error("Email panelist wajib diisi.");
                          return;
                        }
                        const exists = selectedPanelists.some(
                          (p) =>
                            p.name.toLowerCase() === name.toLowerCase() ||
                            (p.email && p.email.toLowerCase() === email.toLowerCase())
                        );
                        if (exists) {
                          toast.info(`${name} sudah ada di daftar panelist.`);
                          return;
                        }
                        setSelectedPanelists((prev) => [
                          ...prev,
                          { nik: "", name, email },
                        ]);
                        setManualPanelistName("");
                        setManualPanelistEmail("");
                      }}
                      className="h-8 gap-1 border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah
                    </Button>
                  </div>
                </div>

                {selectedPanelists.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-sky-200 bg-white/80 px-4 py-6 text-center text-xs text-muted-foreground">
                    Belum ada panelist dipilih. Gunakan kolom pencarian di atas untuk menambahkan panelist.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedPanelists.map((p, idx) => (
                      <div
                        key={`${p.name}-${idx}`}
                        className="grid gap-3 items-center rounded-xl border border-slate-200 bg-white p-3 shadow-2xs sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[10px] font-bold text-sky-800">
                              {idx + 1}
                            </span>
                            <p className="truncate text-xs font-bold text-slate-900">
                              {p.name}
                            </p>
                          </div>
                          {p.nik && (
                            <p className="mt-0.5 pl-7 text-[11px] text-slate-500">
                              NIK/NPK: {p.nik}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="mb-1 block text-[10.5px] font-semibold text-slate-500 sm:hidden">
                            Email Notifikasi
                          </label>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <Input
                              type="email"
                              required
                              value={p.email}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSelectedPanelists((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, email: val } : item
                                  )
                                );
                              }}
                              placeholder="Masukkan email panelist..."
                              className={`h-8 pl-8 text-xs ${
                                !p.email.trim()
                                  ? "border-amber-300 bg-amber-50/40"
                                  : "bg-slate-50/60"
                              }`}
                            />
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setSelectedPanelists((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="h-8 px-2 text-xs text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Hapus panelist"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-between gap-2 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAssignStep(1)}
                >
                  ← Kembali ke Peserta
                </Button>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (lockedMode === "ASSIGN") {
                        router.push("/panelist-presentation");
                      } else {
                        setActiveTab("MONITORING");
                      }
                    }}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={assigning}
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {assigning ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Simpan &amp; Kirim Email Notifikasi ({selectedPanelists.length})
                  </Button>
                </div>
              </div>
                </>
              )}
            </CardContent>
          </Card>
        </form>
      )}

      {/* TAB 3: FORM PENILAIAN PANELIST */}
      {activeTab === "FORM" && (
        <form onSubmit={handleSubmitEvaluation} className="space-y-5">
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="border-b bg-slate-50/80 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900">
                    Form Penilaian Presentasi Panelist
                  </CardTitle>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Skala: 1 = Kurang, 2 = Cukup, 3 = Baik, 4 = Baik Sekali.
                  </p>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5">
                  <span className="text-[11px] font-medium text-emerald-800">
                    Rata-rata Sementara:
                  </span>
                  <span className="text-sm font-bold text-emerald-900">
                    {liveAverage.toFixed(2)} / 4.00 ({ratingValueToLabel(liveAverage)})
                  </span>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-5 space-y-5">
              {/* Session Selector */}
              {sessions.length > 0 && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5">
                  <label className="text-xs font-semibold text-blue-900">
                    Pilih Sesi Presentasi yang Ditugaskan
                  </label>
                  <select
                    value={selectedSessionId}
                    onChange={(e) => handleSelectSessionInForm(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-lg border border-blue-200 bg-white px-3 text-xs font-medium text-slate-800"
                  >
                    <option value="">-- Input Manual / Tanpa Sesi --</option>
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.presentationType}] {s.participantName} ({s.participantDept}) — {s.presentationDate}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Tanggal Presentasi *
                  </label>
                  <Input
                    type="date"
                    required
                    value={evalDate}
                    onChange={(e) => setEvalDate(e.target.value)}
                    className="mt-1 h-9 text-xs"
                  />
                </div>
                <EmployeeSearchPicker
                  required
                  label="Nama Penilai (Panelist) *"
                  placeholder="Ketik nama / NIK panelist..."
                  value={evalPanelistName}
                  options={employees}
                  onChange={setEvalPanelistName}
                  onSelect={(emp) => setEvalPanelistName(emp.name)}
                  onClear={() => setEvalPanelistName("")}
                />
                <EmployeeSearchPicker
                  required
                  label="Nama Peserta (Data Karyawan) *"
                  placeholder="Ketik nama / NIK peserta..."
                  value={evalParticipantName}
                  options={employees}
                  onChange={setEvalParticipantName}
                  onSelect={(emp) => {
                    setEvalParticipantName(emp.name);
                    if (emp.department) setEvalParticipantDept(emp.department);
                  }}
                  onClear={() => {
                    setEvalParticipantName("");
                    setEvalParticipantDept("");
                  }}
                />
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Departemen Peserta *
                  </label>
                  <Input
                    required
                    value={evalParticipantDept}
                    onChange={(e) => setEvalParticipantDept(e.target.value)}
                    placeholder="Departemen"
                    className="mt-1 h-9 text-xs"
                  />
                </div>
              </div>

              {/* 5 Dimensions & 21 Criteria */}
              <div className="space-y-4">
                {PANELIST_DIMENSIONS.map((dim) => (
                  <div
                    key={dim.id}
                    className="rounded-xl border border-slate-200 overflow-hidden"
                  >
                    <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        {dim.title}
                      </h4>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {dim.criteria.map((crit) => (
                        <div
                          key={crit.key}
                          className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <span className="text-xs font-medium text-slate-800">
                            {crit.label}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {RATING_OPTIONS.map((opt) => {
                              const selected = scores[crit.key] === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() =>
                                    setScores((prev) => ({
                                      ...prev,
                                      [crit.key]: opt.value,
                                    }))
                                  }
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                                    selected
                                      ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                  }`}
                                >
                                  {opt.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Kekuatan (Strength)
                  </label>
                  <textarea
                    rows={3}
                    value={strength}
                    onChange={(e) => setStrength(e.target.value)}
                    placeholder="Kekuatan utama peserta..."
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Hal yang perlu dikembangkan (Weakness)
                  </label>
                  <textarea
                    rows={3}
                    value={weakness}
                    onChange={(e) => setWeakness(e.target.value)}
                    placeholder="Area pengembangan..."
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Kesimpulan *
                  </label>
                  <select
                    value={conclusion}
                    onChange={(e) => setConclusion(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800"
                  >
                    {CONCLUSION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Catatan Tambahan (Additional Note)
                  </label>
                  <Input
                    value={additionalNote}
                    onChange={(e) => setAdditionalNote(e.target.value)}
                    placeholder="Opsional..."
                    className="mt-1 h-9 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveTab("MONITORING")}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={submittingEval}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {submittingEval ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Simpan Penilaian Panelist
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      )}

      {/* Modal Edit Sesi Presentasi */}
      {editingSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border-slate-200 bg-white shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold text-slate-900">
                Edit Sesi Presentasi
              </CardTitle>
              <button
                type="button"
                onClick={() => setEditingSession(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <form onSubmit={handleSaveEdit}>
              <CardContent className="space-y-4 pt-4">
                <EmployeeSearchPicker
                  required
                  label="Nama Peserta (Data Karyawan) *"
                  placeholder="Ketik nama / NIK peserta..."
                  value={editingSession.participantName}
                  options={employees}
                  onChange={(val) =>
                    setEditingSession((prev) =>
                      prev ? { ...prev, participantName: val } : prev
                    )
                  }
                  onSelect={(emp) =>
                    setEditingSession((prev) =>
                      prev
                        ? {
                            ...prev,
                            participantName: emp.name,
                            participantNik: emp.nik || prev.participantNik,
                            participantDept: emp.department || prev.participantDept,
                          }
                        : prev
                    )
                  }
                  onClear={() =>
                    setEditingSession((prev) =>
                      prev
                        ? { ...prev, participantName: "", participantNik: "", participantDept: "" }
                        : prev
                    )
                  }
                />
                <div>
                  <label className="text-xs font-semibold text-slate-700">Departemen Peserta *</label>
                  <Input
                    required
                    value={editingSession.participantDept}
                    onChange={(e) =>
                      setEditingSession((prev) =>
                        prev ? { ...prev, participantDept: e.target.value } : prev
                      )
                    }
                    className="mt-1 h-9 text-xs"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Jenis Presentasi *</label>
                    <select
                      value={editingSession.presentationType}
                      onChange={(e) =>
                        setEditingSession((prev) =>
                          prev ? { ...prev, presentationType: e.target.value } : prev
                        )
                      }
                      className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800"
                    >
                      {PRESENTATION_TYPE_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Tanggal Presentasi *</label>
                    <Input
                      type="date"
                      required
                      value={editingSession.presentationDate}
                      onChange={(e) =>
                        setEditingSession((prev) =>
                          prev ? { ...prev, presentationDate: e.target.value } : prev
                        )
                      }
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Jam Presentasi</label>
                    <PresentationTimeField
                      value={editingSession.presentationTime}
                      onChange={(next) =>
                        setEditingSession((prev) =>
                          prev ? { ...prev, presentationTime: next } : prev
                        )
                      }
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Lokasi / Link Meeting</label>
                    <Input
                      value={editingSession.location}
                      onChange={(e) =>
                        setEditingSession((prev) =>
                          prev ? { ...prev, location: e.target.value } : prev
                        )
                      }
                      placeholder="Contoh: Ruang Meeting Lt. 2 / MS Teams"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Topik / Judul Presentasi</label>
                  <Input
                    value={editingSession.title}
                    onChange={(e) =>
                      setEditingSession((prev) =>
                        prev ? { ...prev, title: e.target.value } : prev
                      )
                    }
                    className="mt-1 h-9 text-xs"
                  />
                </div>

                {/* Edit Daftar Panelist */}
                <div className="rounded-xl border border-sky-200/80 bg-sky-50/30 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      Panelist Penilai ({editingSession.panelists.length})
                    </span>
                  </div>

                  <EmployeeSearchPicker
                    label="Tambah Panelist (Dakar) *"
                    placeholder="Ketik nama, NIK, atau email panelist..."
                    value={editPanelistSearch}
                    options={employees}
                    onChange={setEditPanelistSearch}
                    onSelect={(emp) => {
                      setEditingSession((prev) => {
                        if (!prev) return prev;
                        const exists = prev.panelists.some(
                          (p) =>
                            (emp.nik && p.nik === emp.nik) ||
                            p.name.toLowerCase() === emp.name.toLowerCase()
                        );
                        if (exists) return prev;
                        return {
                          ...prev,
                          panelists: [
                            ...prev.panelists,
                            {
                              nik: emp.nik,
                              name: emp.name,
                              email: emp.email && emp.email !== "-" ? emp.email : "",
                            },
                          ],
                        };
                      });
                      setEditPanelistSearch("");
                    }}
                    onClear={() => setEditPanelistSearch("")}
                  />

                  <div className="rounded-lg border border-dashed border-slate-300 bg-white p-2.5 space-y-2">
                    <p className="text-[11px] font-semibold text-slate-700">
                      Tambah Panelist Non-Dakar (Manual)
                    </p>
                    <div className="grid gap-2 sm:grid-cols-[1fr_1.2fr_auto]">
                      <Input
                        value={editManualPanelistName}
                        onChange={(e) => setEditManualPanelistName(e.target.value)}
                        placeholder="Nama panelist..."
                        className="h-8 text-xs"
                      />
                      <Input
                        type="email"
                        value={editManualPanelistEmail}
                        onChange={(e) => setEditManualPanelistEmail(e.target.value)}
                        placeholder="Email panelist..."
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const name = editManualPanelistName.trim();
                          const email = editManualPanelistEmail.trim();
                          if (!name || !email) {
                            toast.error("Nama dan email panelist wajib diisi.");
                            return;
                          }
                          setEditingSession((prev) => {
                            if (!prev) return prev;
                            const exists = prev.panelists.some(
                              (p) =>
                                p.name.toLowerCase() === name.toLowerCase() ||
                                (p.email && p.email.toLowerCase() === email.toLowerCase())
                            );
                            if (exists) {
                              toast.info(`${name} sudah ada di daftar panelist.`);
                              return prev;
                            }
                            return {
                              ...prev,
                              panelists: [...prev.panelists, { nik: "", name, email }],
                            };
                          });
                          setEditManualPanelistName("");
                          setEditManualPanelistEmail("");
                        }}
                        className="h-8 gap-1 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Tambah
                      </Button>
                    </div>
                  </div>

                  {editingSession.panelists.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Belum ada panelist dipilih.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {editingSession.panelists.map((p, idx) => (
                        <div
                          key={`${p.name}-${idx}`}
                          className="grid gap-2 items-center rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900">
                              {p.name}
                            </p>
                            {p.nik && (
                              <p className="text-[10.5px] text-slate-500">NIK: {p.nik}</p>
                            )}
                          </div>
                          <Input
                            type="email"
                            required
                            value={p.email}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditingSession((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      panelists: prev.panelists.map((item, i) =>
                                        i === idx ? { ...item, email: val } : item
                                      ),
                                    }
                                  : prev
                              );
                            }}
                            placeholder="Email panelist..."
                            className="h-8 text-xs"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setEditingSession((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      panelists: prev.panelists.filter((_, i) => i !== idx),
                                    }
                                  : prev
                              )
                            }
                            className="h-8 w-8 p-0 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Hapus panelist"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingSession(null)}
                    disabled={savingEdit}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={savingEdit}
                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Simpan Perubahan
                  </Button>
                </div>
              </CardContent>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
