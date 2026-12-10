"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardEdit,
  Loader2,
  Search,
  Sparkles,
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
import type { ParticipantSummaryRow } from "@/lib/services/panelist-coaching.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface DashboardPayload {
  totalEvaluations: number;
  totalParticipants: number;
  globalAverage: number;
  passRate: number;
  participants: ParticipantSummaryRow[];
}

function conclusionBadgeClass(conclusion: string) {
  const c = conclusion.toLowerCase();
  if (c.includes("tidak lolos") || c.includes("not passed")) {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  if (c.includes("mengulang") || c.includes("need review")) {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-emerald-200 bg-emerald-50 text-emerald-800";
}

function scoreColorClass(score: number) {
  if (score >= 3.5) return "text-emerald-700";
  if (score >= 2.5) return "text-blue-700";
  if (score >= 1.5) return "text-amber-700";
  return "text-rose-700";
}

interface EmployeeOption {
  nik?: string;
  name: string;
  department: string;
  position?: string;
}

function EmployeeSearchDropdown({
  label,
  placeholder,
  value,
  options,
  onChange,
  onSelect,
  onClear,
}: {
  label: string;
  placeholder: string;
  value: string;
  options: EmployeeOption[];
  onChange: (val: string) => void;
  onSelect: (emp: EmployeeOption) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    const list = q
      ? options.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            (e.nik || "").toLowerCase().includes(q) ||
            e.department.toLowerCase().includes(q) ||
            (e.position || "").toLowerCase().includes(q)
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
          required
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
        {value && (
          <button
            type="button"
            onClick={() => {
              onClear();
              setOpen(true);
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            aria-label={`Hapus ${label}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {open && (
        <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {filtered.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-muted-foreground">
              Karyawan tidak ditemukan di Data Karyawan (tetap bisa disimpan sebagai input manual).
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
                  {emp.position ? ` · ${emp.position}` : ""}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function PanelistCoachingView({
  initialData,
  defaultPanelistName,
  employeeSuggestions,
}: {
  initialData: DashboardPayload;
  defaultPanelistName: string;
  employeeSuggestions: Array<{
    nik?: string;
    name: string;
    department: string;
    position?: string;
  }>;
}) {
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [activeTab, setActiveTab] = useState<"SUMMARY" | "FORM">("SUMMARY");
  const [searchQuery, setSearchQuery] = useState("");
  const [conclusionFilter, setConclusionFilter] = useState("ALL");
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);

  // Form State
  const todayStr = new Date().toISOString().slice(0, 10);
  const [presentationDate, setPresentationDate] = useState(todayStr);
  const [panelistName, setPanelistName] = useState(defaultPanelistName);
  const [participantName, setParticipantName] = useState("");
  const [participantDept, setParticipantDept] = useState("");
  const [scores, setScores] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const key of ALL_CRITERIA_KEYS) init[key] = 3;
    return init;
  });
  const [strength, setStrength] = useState("");
  const [weakness, setWeakness] = useState("");
  const [conclusion, setConclusion] = useState<string>(CONCLUSION_OPTIONS[0]);
  const [additionalNote, setAdditionalNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const liveAverage = useMemo(() => {
    const vals = ALL_CRITERIA_KEYS.map((k) => scores[k] ?? 0).filter(
      (v) => v >= 1 && v <= 4
    );
    if (vals.length === 0) return 0;
    return Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2));
  }, [scores]);

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.participants.filter((p) => {
      if (conclusionFilter !== "ALL") {
        const mc = p.majorityConclusion.toLowerCase();
        if (conclusionFilter === "PASSED" && !mc.includes("lolos presentasi")) {
          return false;
        }
        if (conclusionFilter === "REVIEW" && !mc.includes("mengulang")) {
          return false;
        }
        if (conclusionFilter === "FAILED" && !mc.includes("tidak lolos")) {
          return false;
        }
      }
      if (!q) return true;
      return (
        p.participantName.toLowerCase().includes(q) ||
        p.departments.some((d) => d.toLowerCase().includes(q)) ||
        p.evaluations.some((e) => e.panelistName.toLowerCase().includes(q))
      );
    });
  }, [data.participants, searchQuery, conclusionFilter]);

  function handleSelectParticipant(emp: EmployeeOption) {
    setParticipantName(emp.name);
    if (emp.department) {
      setParticipantDept(emp.department);
    }
  }

  function handleParticipantChange(val: string) {
    setParticipantName(val);
    const match = employeeSuggestions.find(
      (e) => e.name.toLowerCase() === val.trim().toLowerCase()
    );
    if (match && match.department) {
      setParticipantDept(match.department);
    }
  }

  function handleSetAllScore(val: number) {
    const next: Record<string, number> = {};
    for (const k of ALL_CRITERIA_KEYS) next[k] = val;
    setScores(next);
  }

  async function handleSubmitForm(e: React.FormEvent) {
    e.preventDefault();
    if (!participantName.trim() || !panelistName.trim() || !presentationDate) {
      toast.error("Mohon lengkapi Tanggal, Nama Penilai, dan Nama Peserta.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/panelist-coaching", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          presentationDate,
          panelistName,
          participantName,
          participantDept: participantDept || "-",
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
      setData(json.dashboard);
      toast.success(`Penilaian untuk ${participantName} berhasil disimpan.`);
      setParticipantName("");
      setParticipantDept("");
      setStrength("");
      setWeakness("");
      setAdditionalNote("");
      handleSetAllScore(3);
      setActiveTab("SUMMARY");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan penilaian."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGenerateAiSummary(participantKey: string) {
    setAiLoadingKey(participantKey);
    try {
      const res = await fetch("/api/panelist-coaching/ai-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantKey }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal membuat AI Summary.");
      }
      setData((prev) => ({
        ...prev,
        participants: prev.participants.map((p) =>
          p.participantKey === participantKey
            ? { ...p, aiSummary: json.aiSummary }
            : p
        ),
      }));
      setExpandedKeys((prev) => ({ ...prev, [participantKey]: true }));
      toast.success("Ringkasan AI berhasil diperbarui.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal membuat AI Summary."
      );
    } finally {
      setAiLoadingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Peserta Dinilai</p>
              <p className="text-xl font-bold text-slate-900">
                {data.totalParticipants} orang
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-2xs">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <ClipboardEdit className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Form Masuk</p>
              <p className="text-xl font-bold text-slate-900">
                {data.totalEvaluations} penilaian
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
              <p className="text-xs text-muted-foreground">Rata-rata Skor Global</p>
              <p className="text-xl font-bold text-slate-900">
                {data.globalAverage.toFixed(2)}{" "}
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
              <p className="text-xs text-muted-foreground">Tingkat Kelulusan</p>
              <p className="text-xl font-bold text-slate-900">{data.passRate}%</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("SUMMARY")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
              activeTab === "SUMMARY"
                ? "bg-white text-emerald-800 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Summary Per Karyawan &amp; AI ({data.totalParticipants})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("FORM")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
              activeTab === "FORM"
                ? "bg-white text-emerald-800 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ClipboardEdit className="h-4 w-4" />
            Isi Form Penilaian Panelist
          </button>
        </div>
      </div>

      {activeTab === "SUMMARY" ? (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama peserta, departemen, atau nama panelist..."
                className="h-9 pl-9 text-xs"
              />
            </div>
            <select
              value={conclusionFilter}
              onChange={(e) => setConclusionFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="ALL">Semua Kesimpulan</option>
              <option value="PASSED">Lolos Presentasi (Passed)</option>
              <option value="REVIEW">Mengulang Presentasi (Need Review)</option>
              <option value="FAILED">Tidak Lolos Presentasi (Not Passed)</option>
            </select>
          </div>

          {/* Participant Summary Cards */}
          {filteredParticipants.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-14 text-center space-y-3">
                <ClipboardEdit className="mx-auto h-10 w-10 text-slate-300" />
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    Belum ada data penilaian coaching panelist
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Klik tab <strong>Isi Form Penilaian Panelist</strong> untuk mulai menginput penilaian baru.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => setActiveTab("FORM")}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                >
                  Isi Form Penilaian Sekarang
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredParticipants.map((p) => {
                const isExpanded = !!expandedKeys[p.participantKey];
                const isGenerating = aiLoadingKey === p.participantKey;

                return (
                  <Card
                    key={p.participantKey}
                    className="border-slate-200 bg-white shadow-2xs overflow-hidden"
                  >
                    <CardContent className="p-5 space-y-4">
                      {/* Header Row */}
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900">
                              {p.participantName}
                            </h3>
                            <Badge
                              variant="outline"
                              className={`text-[11px] font-semibold ${conclusionBadgeClass(
                                p.majorityConclusion
                              )}`}
                            >
                              {p.majorityConclusion}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            Dept: <strong className="text-slate-700">{p.departments.join(", ")}</strong> ·{" "}
                            {p.evaluationCount} Panelist · Presentasi terakhir {p.latestPresentationDate}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-right">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Rata-rata Skor
                            </p>
                            <p className={`text-lg font-bold ${scoreColorClass(p.overallAverage)}`}>
                              {p.overallAverage.toFixed(2)}{" "}
                              <span className="text-xs font-normal text-slate-500">
                                / 4.00 ({p.ratingLabel})
                              </span>
                            </p>
                          </div>

                          <Button
                            type="button"
                            size="sm"
                            disabled={isGenerating}
                            onClick={() => handleGenerateAiSummary(p.participantKey)}
                            className="h-9 gap-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs"
                          >
                            {isGenerating ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            {p.aiSummary ? "Perbarui AI Summary" : "Generate AI Summary"}
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setExpandedKeys((prev) => ({
                                ...prev,
                                [p.participantKey]: !prev[p.participantKey],
                              }))
                            }
                            className="h-9 gap-1 text-xs"
                          >
                            {isExpanded ? (
                              <>
                                Tutup Detail <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                Detail ({p.evaluationCount}) <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      {/* 5-Dimension Progress Bars */}
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                        {p.dimensionAverages.map((dim) => (
                          <div
                            key={dim.id}
                            className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-semibold text-slate-700 truncate">
                                {dim.title}
                              </span>
                              <span className={`text-xs font-bold ${scoreColorClass(dim.average)}`}>
                                {dim.average.toFixed(2)}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-emerald-600"
                                style={{ width: `${Math.min(100, (dim.average / 4) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* AI Summary Box */}
                      {p.aiSummary && (
                        <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-violet-900">
                              <Sparkles className="h-4 w-4 text-violet-600" />
                              Ringkasan Analisis AI (Sintesis {p.aiSummary.evaluationCount} Panelist)
                            </div>
                            <span className="text-[10px] font-mono text-violet-700">
                              {p.aiSummary.modelUsed || "AI"}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-800">
                            {p.aiSummary.summaryText}
                          </p>
                          <div className="grid gap-2.5 sm:grid-cols-3 pt-1">
                            <div className="rounded-lg border border-emerald-200 bg-white p-2.5">
                              <p className="text-[10px] font-bold uppercase text-emerald-700">
                                Kekuatan Utama
                              </p>
                              <p className="mt-1 text-xs text-slate-700">
                                {p.aiSummary.strengthsSummary}
                              </p>
                            </div>
                            <div className="rounded-lg border border-amber-200 bg-white p-2.5">
                              <p className="text-[10px] font-bold uppercase text-amber-700">
                                Area Pengembangan
                              </p>
                              <p className="mt-1 text-xs text-slate-700">
                                {p.aiSummary.weaknessSummary}
                              </p>
                            </div>
                            <div className="rounded-lg border border-blue-200 bg-white p-2.5">
                              <p className="text-[10px] font-bold uppercase text-blue-700">
                                Rekomendasi Coaching
                              </p>
                              <p className="mt-1 text-xs text-slate-700">
                                {p.aiSummary.recommendation}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Expandable Panelist Breakdown */}
                      {isExpanded && (
                        <div className="space-y-2.5 border-t border-slate-100 pt-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Rincian Penilaian per Panelist
                          </p>
                          <div className="grid gap-3 md:grid-cols-2">
                            {p.evaluations.map((ev) => (
                              <div
                                key={ev.id}
                                className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2 text-xs"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-bold text-slate-900">
                                      Panelist: {ev.panelistName}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      Tanggal: {ev.presentationDate}
                                    </p>
                                  </div>
                                  <div className="text-right">
                                    <span className={`font-bold ${scoreColorClass(ev.averageScore)}`}>
                                      {ev.averageScore.toFixed(2)} / 4.00
                                    </span>
                                    <div className="mt-0.5">
                                      <Badge
                                        variant="outline"
                                        className={`text-[10px] ${conclusionBadgeClass(ev.conclusion)}`}
                                      >
                                        {ev.conclusion}
                                      </Badge>
                                    </div>
                                  </div>
                                </div>
                                {ev.strength && (
                                  <p className="text-slate-700">
                                    <strong className="text-emerald-700">Kekuatan:</strong> {ev.strength}
                                  </p>
                                )}
                                {ev.weakness && (
                                  <p className="text-slate-700">
                                    <strong className="text-amber-700">Pengembangan:</strong> {ev.weakness}
                                  </p>
                                )}
                                {ev.additionalNote && (
                                  <p className="text-slate-600 italic">
                                    <strong>Catatan:</strong> {ev.additionalNote}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* FORM PENILAIAN PANELIST */
        <form onSubmit={handleSubmitForm} className="space-y-5">
          <Card className="border-slate-200 bg-white shadow-2xs">
            <CardHeader className="border-b bg-slate-50/80 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900">
                    Form Penilaian Coaching &amp; Presentasi Panelist
                  </CardTitle>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Skala penilaian: 1 = Kurang, 2 = Cukup, 3 = Baik, 4 = Baik Sekali.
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
              {/* Metadata Peserta & Penilai */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Tanggal Presentasi *
                  </label>
                  <Input
                    type="date"
                    required
                    value={presentationDate}
                    onChange={(e) => setPresentationDate(e.target.value)}
                    className="mt-1 h-9 text-xs"
                  />
                </div>
                <EmployeeSearchDropdown
                  label="Nama Penilai (Panelist) *"
                  placeholder="Ketik nama atau NIK panelist..."
                  value={panelistName}
                  options={employeeSuggestions}
                  onChange={setPanelistName}
                  onSelect={(emp) => setPanelistName(emp.name)}
                  onClear={() => setPanelistName("")}
                />
                <EmployeeSearchDropdown
                  label="Nama Peserta (Data Karyawan) *"
                  placeholder="Ketik nama atau NIK karyawan..."
                  value={participantName}
                  options={employeeSuggestions}
                  onChange={handleParticipantChange}
                  onSelect={handleSelectParticipant}
                  onClear={() => {
                    setParticipantName("");
                    setParticipantDept("");
                  }}
                />
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Departemen Peserta *
                  </label>
                  <Input
                    required
                    value={participantDept}
                    onChange={(e) => setParticipantDept(e.target.value)}
                    placeholder="Contoh: G&H, Mining Operation, HRGS..."
                    className="mt-1 h-9 text-xs"
                  />
                </div>
              </div>

              {/* Quick Fill Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="text-xs font-medium text-slate-600">
                  Isi cepat semua kriteria dengan nilai awal:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {RATING_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSetAllScore(opt.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300"
                    >
                      Set Semua {opt.label} ({opt.value})
                    </button>
                  ))}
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

              {/* Qualitative Feedback & Conclusion */}
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Kekuatan (Strength)
                  </label>
                  <textarea
                    rows={3}
                    value={strength}
                    onChange={(e) => setStrength(e.target.value)}
                    placeholder="Contoh: Analisa teknikal kuat, komunikasi & koordinasi baik..."
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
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
                    placeholder="Contoh: Ketajaman problem solving, kepercayaan diri saat forum..."
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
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
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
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
                  onClick={() => setActiveTab("SUMMARY")}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {submitting ? (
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
    </div>
  );
}
