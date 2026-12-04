"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BadgeCheck,
  Car,
  CheckCircle2,
  Download,
  ExternalLink,
  HeartPulse,
  IdCard,
  RotateCcw,
  Search,
  UsersRound,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HsectDashboardEmployeeRow } from "@/lib/services/hsect-dashboard.service";

interface Props {
  summary: {
    totalEmployees: number;
    sidCount: number;
    sidMissingCount: number;
    mcuCount: number;
    mcuMissingCount: number;
    simperCount: number;
    simperMissingCount: number;
    completeAllCount: number;
    expiredDocEmployees: number;
    lastSyncAt: string | null;
    lastSyncStatus: string | null;
  };
  mcuDistribution: Array<{ name: string; count: number }>;
  simperDistribution: Array<{ name: string; count: number }>;
  employees: HsectDashboardEmployeeRow[];
  businessUnits: string[];
  directorates: string[];
  mcuStatusOptions: string[];
  simperStatusOptions: string[];
}

type FocusMode =
  | "ALL"
  | "NO_SID"
  | "HAS_SID"
  | "NO_MCU"
  | "HAS_MCU"
  | "NO_SIMPER"
  | "HAS_SIMPER"
  | "COMPLETE_ALL"
  | "DOC_EXPIRED";

const ALL = "ALL";
const PAGE_SIZE = 30;
const MCU_COLORS = ["#10b981", "#0ea5e9", "#f59e0b", "#6366f1", "#8b5cf6", "#f43f5e"];
const SIMPER_COLORS = ["#f59e0b", "#10b981", "#0ea5e9", "#6366f1", "#8b5cf6", "#94a3b8"];

function shortenLabel(label: string, max = 18): string {
  const cleaned = label.replace(/\s*DIRECTORATE\s*/i, "").trim();
  return cleaned.length > max ? `${cleaned.slice(0, max - 1)}…` : cleaned;
}

function pct(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const s = String(value ?? "");
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function HsectDashboardView({
  summary,
  mcuDistribution,
  simperDistribution,
  employees,
  businessUnits,
  directorates,
  mcuStatusOptions,
  simperStatusOptions,
}: Props) {
  const [query, setQuery] = useState("");
  const [focusMode, setFocusMode] = useState<FocusMode>("ALL");
  const [businessUnit, setBusinessUnit] = useState(ALL);
  const [directorate, setDirectorate] = useState(ALL);
  const [mcuFilter, setMcuFilter] = useState(ALL);
  const [simperFilter, setSimperFilter] = useState(ALL);
  const [showAllRows, setShowAllRows] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return employees.filter((emp) => {
      if (businessUnit !== ALL && emp.businessUnit !== businessUnit) return false;
      if (directorate !== ALL && emp.directorate !== directorate) return false;
      if (mcuFilter !== ALL && emp.mcuStatus !== mcuFilter) return false;
      if (simperFilter !== ALL && emp.simperStatus !== simperFilter) return false;

      if (focusMode === "NO_SID" && emp.hasSid) return false;
      if (focusMode === "HAS_SID" && !emp.hasSid) return false;
      if (focusMode === "NO_MCU" && emp.hasMcu) return false;
      if (focusMode === "HAS_MCU" && !emp.hasMcu) return false;
      if (focusMode === "NO_SIMPER" && emp.hasSimper) return false;
      if (focusMode === "HAS_SIMPER" && !emp.hasSimper) return false;
      if (focusMode === "COMPLETE_ALL" && !(emp.hasSid && emp.hasMcu && emp.hasSimper)) return false;
      if (focusMode === "DOC_EXPIRED" && emp.expiredDocCount === 0) return false;

      if (q) {
        const hay = `${emp.name} ${emp.nik} ${emp.sid ?? ""} ${emp.position} ${emp.directorate} ${emp.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [businessUnit, directorate, employees, focusMode, mcuFilter, query, simperFilter]);

  const visibleRows = showAllRows ? filtered : filtered.slice(0, PAGE_SIZE);
  const hasFilter =
    query.trim() !== "" ||
    focusMode !== "ALL" ||
    businessUnit !== ALL ||
    directorate !== ALL ||
    mcuFilter !== ALL ||
    simperFilter !== ALL;

  const resetFilters = () => {
    setQuery("");
    setFocusMode("ALL");
    setBusinessUnit(ALL);
    setDirectorate(ALL);
    setMcuFilter(ALL);
    setSimperFilter(ALL);
    setShowAllRows(false);
  };

  const coverageChartData = useMemo(
    () => [
      { name: "SID", terdata: summary.sidCount, belum: summary.sidMissingCount },
      { name: "MCU", terdata: summary.mcuCount, belum: summary.mcuMissingCount },
      { name: "SIMPER", terdata: summary.simperCount, belum: summary.simperMissingCount },
    ],
    [summary]
  );

  const directorateChartData = useMemo(() => {
    const map = new Map<string, { fullName: string; name: string; total: number; sid: number; mcu: number; simper: number }>();
    for (const emp of employees) {
      const dir = emp.directorate || "Lainnya";
      const cur = map.get(dir) ?? {
        fullName: dir,
        name: shortenLabel(dir, 16),
        total: 0,
        sid: 0,
        mcu: 0,
        simper: 0,
      };
      cur.total += 1;
      if (emp.hasSid) cur.sid += 1;
      if (emp.hasMcu) cur.mcu += 1;
      if (emp.hasSimper) cur.simper += 1;
      map.set(dir, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [employees]);

  const mcuPieData = useMemo(
    () =>
      mcuDistribution.slice(0, 6).map((item, idx) => ({
        ...item,
        color: item.name === "Belum Terdata" ? "#f43f5e" : MCU_COLORS[idx % (MCU_COLORS.length - 1)],
      })),
    [mcuDistribution]
  );

  const simperPieData = useMemo(
    () =>
      simperDistribution.slice(0, 6).map((item, idx) => ({
        ...item,
        color: item.name === "Belum Terdata" ? "#94a3b8" : SIMPER_COLORS[idx % (SIMPER_COLORS.length - 1)],
      })),
    [simperDistribution]
  );

  const handleDownloadCsv = () => {
    const headers = [
      "NIK",
      "Nama Karyawan",
      "Jabatan",
      "Business Unit",
      "Direktorat",
      "Departemen",
      "SID",
      "Status MCU",
      "Keterangan MCU",
      "Status SIMPER",
      "Ringkasan SIMPER",
      "Total Dokumen HSE-CT",
      "Dokumen Expired",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...filtered.map((emp) =>
        [
          emp.nik,
          emp.name,
          emp.position,
          emp.businessUnit,
          emp.directorate,
          emp.department,
          emp.sid ?? "Belum Terdata",
          emp.mcuStatus,
          emp.mcuDescription ?? "",
          emp.simperStatus,
          emp.simperSummary ?? "",
          emp.docCount,
          emp.expiredDocCount,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "monitoring-hsect-mcu-sid-simper.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const syncLabel = summary.lastSyncAt
    ? new Date(summary.lastSyncAt).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Belum tercatat";

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setFocusMode("ALL")}
          className={`text-left rounded-xl border bg-white p-4 shadow-sm transition-all cursor-pointer ${
            focusMode === "ALL" ? "border-emerald-400 ring-1 ring-emerald-300" : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Karyawan Aktif</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <UsersRound className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{summary.totalEmployees}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Lengkap (SID + MCU + SIMPER): <span className="font-semibold text-emerald-700">{summary.completeAllCount}</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFocusMode(focusMode === "NO_SID" ? "HAS_SID" : "NO_SID")}
          className={`text-left rounded-xl border bg-white p-4 shadow-sm transition-all cursor-pointer ${
            focusMode === "NO_SID" || focusMode === "HAS_SID"
              ? "border-blue-400 ring-1 ring-blue-300"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">SID Card</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <IdCard className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="text-2xl font-bold text-slate-900">{summary.sidCount}</p>
            <span className="text-xs font-semibold text-blue-700">
              ({pct(summary.sidCount, summary.totalEmployees)}% terdata)
            </span>
          </div>
          <p className="mt-1 text-[11px] text-rose-700 font-medium">
            Belum ada SID: {summary.sidMissingCount} orang
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFocusMode(focusMode === "NO_MCU" ? "HAS_MCU" : "NO_MCU")}
          className={`text-left rounded-xl border bg-white p-4 shadow-sm transition-all cursor-pointer ${
            focusMode === "NO_MCU" || focusMode === "HAS_MCU"
              ? "border-emerald-400 ring-1 ring-emerald-300"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Status MCU</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <HeartPulse className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="text-2xl font-bold text-slate-900">{summary.mcuCount}</p>
            <span className="text-xs font-semibold text-emerald-700">
              ({pct(summary.mcuCount, summary.totalEmployees)}% terdata)
            </span>
          </div>
          <p className="mt-1 text-[11px] text-rose-700 font-medium">
            Belum MCU / belum terdata: {summary.mcuMissingCount} orang
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFocusMode(focusMode === "NO_SIMPER" ? "HAS_SIMPER" : "NO_SIMPER")}
          className={`text-left rounded-xl border bg-white p-4 shadow-sm transition-all cursor-pointer ${
            focusMode === "NO_SIMPER" || focusMode === "HAS_SIMPER"
              ? "border-amber-400 ring-1 ring-amber-300"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">SIMPER</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Car className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="text-2xl font-bold text-slate-900">{summary.simperCount}</p>
            <span className="text-xs font-semibold text-amber-700">
              ({pct(summary.simperCount, summary.totalEmployees)}% punya)
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Belum / tidak punya SIMPER: {summary.simperMissingCount} orang
          </p>
        </button>
      </div>

      {/* Visualisasi Cakupan HSE-CT */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <IdCard className="h-4 w-4 text-sky-600" />
              Perbandingan Cakupan SID, MCU &amp; SIMPER
            </CardTitle>
            <CardDescription className="text-xs">
              Proporsi karyawan yang sudah terdata vs belum terdata di masing-masing aspek HSE-CT.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={coverageChartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#334155", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                      boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                    }}
                    formatter={(value: number, name: string) => [`${value} karyawan (${pct(value, summary.totalEmployees)}%)`, name]}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="terdata" name="Sudah Terdata" stackId="a" fill="#10b981" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="belum" name="Belum Terdata" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UsersRound className="h-4 w-4 text-indigo-600" />
              Cakupan HSE-CT per Direktorat (Top 6)
            </CardTitle>
            <CardDescription className="text-xs">
              Klik bar direktorat untuk menyaring tabel karyawan pada direktorat tersebut.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={directorateChartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                  onClick={(state) => {
                    const clicked = state?.activePayload?.[0]?.payload as { fullName?: string } | undefined;
                    if (clicked?.fullName) {
                      setDirectorate((prev) => (prev === clicked.fullName ? ALL : clicked.fullName!));
                      setShowAllRows(false);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: "#475569" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                      boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                    }}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ""}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="sid" name="SID" fill="#0ea5e9" radius={[3, 3, 0, 0]} className="cursor-pointer" />
                  <Bar dataKey="mcu" name="MCU" fill="#10b981" radius={[3, 3, 0, 0]} className="cursor-pointer" />
                  <Bar dataKey="simper" name="SIMPER" fill="#f59e0b" radius={[3, 3, 0, 0]} className="cursor-pointer" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Distribusi Status MCU & SIMPER (Pie Chart + Legend) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <HeartPulse className="h-4 w-4 text-emerald-600" />
              Distribusi Status MCU
            </CardTitle>
            <CardDescription className="text-xs">
              Klik slice chart atau kategori status MCU untuk menyaring daftar karyawan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid items-center gap-4 sm:grid-cols-12">
              <div className="relative h-[210px] sm:col-span-5">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={mcuPieData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                      onClick={(entry) => {
                        if (entry?.name) {
                          setMcuFilter((prev) => (prev === entry.name ? ALL : entry.name));
                          setShowAllRows(false);
                        }
                      }}
                      className="cursor-pointer outline-none"
                    >
                      {mcuPieData.map((entry, idx) => (
                        <Cell key={`mcu-${idx}`} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        `${value} org (${pct(value, summary.totalEmployees)}%)`,
                        name,
                      ]}
                      contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-extrabold text-slate-900">{pct(summary.mcuCount, summary.totalEmployees)}%</span>
                  <span className="text-[10px] font-medium text-slate-500">Terdata MCU</span>
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-7">
                {mcuPieData.map((item) => {
                  const ratio = pct(item.count, summary.totalEmployees);
                  const isSelected = mcuFilter === item.name;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => {
                        setMcuFilter(isSelected ? ALL : item.name);
                        setShowAllRows(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-all cursor-pointer ${
                        isSelected ? "border-emerald-500 bg-emerald-50/80 ring-1 ring-emerald-400" : "border-slate-100 hover:bg-slate-50"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate font-medium text-slate-800">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="shrink-0 font-bold text-slate-700">
                        {item.count} ({ratio}%)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Car className="h-4 w-4 text-amber-600" />
              Distribusi Status SIMPER
            </CardTitle>
            <CardDescription className="text-xs">
              Klik slice chart atau kategori status SIMPER untuk menyaring daftar karyawan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid items-center gap-4 sm:grid-cols-12">
              <div className="relative h-[210px] sm:col-span-5">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={simperPieData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                      onClick={(entry) => {
                        if (entry?.name) {
                          setSimperFilter((prev) => (prev === entry.name ? ALL : entry.name));
                          setShowAllRows(false);
                        }
                      }}
                      className="cursor-pointer outline-none"
                    >
                      {simperPieData.map((entry, idx) => (
                        <Cell key={`simper-${idx}`} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        `${value} org (${pct(value, summary.totalEmployees)}%)`,
                        name,
                      ]}
                      contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-extrabold text-slate-900">{pct(summary.simperCount, summary.totalEmployees)}%</span>
                  <span className="text-[10px] font-medium text-slate-500">Punya SIMPER</span>
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-7">
                {simperPieData.map((item) => {
                  const ratio = pct(item.count, summary.totalEmployees);
                  const isSelected = simperFilter === item.name;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => {
                        setSimperFilter(isSelected ? ALL : item.name);
                        setShowAllRows(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-all cursor-pointer ${
                        isSelected ? "border-amber-500 bg-amber-50/80 ring-1 ring-amber-400" : "border-slate-100 hover:bg-slate-50"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate font-medium text-slate-800">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="shrink-0 font-bold text-slate-700">
                        {item.count} ({ratio}%)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabel Detail Karyawan */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">
                Monitoring HSE-CT per Karyawan ({filtered.length} orang)
              </CardTitle>
              <CardDescription className="text-xs">
                Sync HSE-CT terakhir: <span className="font-semibold text-slate-700">{syncLabel}</span>
                {summary.lastSyncStatus ? ` (${summary.lastSyncStatus})` : ""}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {hasFilter && (
                <Button variant="outline" size="sm" onClick={resetFilters} className="h-8 gap-1 text-xs">
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={handleDownloadCsv} className="h-8 gap-1.5 text-xs">
                <Download className="h-3.5 w-3.5" />
                Download CSV
              </Button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowAllRows(false);
                }}
                placeholder="Cari nama, NIK, SID..."
                className="h-8 bg-slate-50/70 pl-8 text-xs"
              />
            </div>

            <Select
              value={focusMode}
              onValueChange={(v) => {
                setFocusMode(v as FocusMode);
                setShowAllRows(false);
              }}
            >
              <SelectTrigger className="h-8 bg-slate-50/70 text-xs">
                <SelectValue placeholder="Fokus Kelengkapan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Karyawan</SelectItem>
                <SelectItem value="NO_SID">Belum Punya SID ({summary.sidMissingCount})</SelectItem>
                <SelectItem value="HAS_SID">Sudah Punya SID ({summary.sidCount})</SelectItem>
                <SelectItem value="NO_MCU">Belum MCU ({summary.mcuMissingCount})</SelectItem>
                <SelectItem value="HAS_MCU">Sudah MCU ({summary.mcuCount})</SelectItem>
                <SelectItem value="NO_SIMPER">Belum Punya SIMPER ({summary.simperMissingCount})</SelectItem>
                <SelectItem value="HAS_SIMPER">Punya SIMPER ({summary.simperCount})</SelectItem>
                <SelectItem value="COMPLETE_ALL">Lengkap SID + MCU + SIMPER ({summary.completeAllCount})</SelectItem>
                <SelectItem value="DOC_EXPIRED">Ada Dokumen Expired ({summary.expiredDocEmployees})</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={businessUnit}
              onValueChange={(v) => {
                setBusinessUnit(v);
                setShowAllRows(false);
              }}
            >
              <SelectTrigger className="h-8 bg-slate-50/70 text-xs">
                <SelectValue placeholder="Semua Business Unit" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua Business Unit</SelectItem>
                {businessUnits.map((bu) => (
                  <SelectItem key={bu} value={bu}>
                    {bu === "MUTIARA TANJUNG LESTARI" ? "MTL" : bu}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={directorate}
              onValueChange={(v) => {
                setDirectorate(v);
                setShowAllRows(false);
              }}
            >
              <SelectTrigger className="h-8 bg-slate-50/70 text-xs">
                <SelectValue placeholder="Semua Direktorat" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua Direktorat</SelectItem>
                {directorates.map((dir) => (
                  <SelectItem key={dir} value={dir}>
                    {dir}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={mcuFilter}
              onValueChange={(v) => {
                setMcuFilter(v);
                setShowAllRows(false);
              }}
            >
              <SelectTrigger className="h-8 bg-slate-50/70 text-xs">
                <SelectValue placeholder="Semua Status MCU" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua Status MCU</SelectItem>
                {mcuStatusOptions.map((st) => (
                  <SelectItem key={st} value={st}>
                    MCU: {st}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={simperFilter}
              onValueChange={(v) => {
                setSimperFilter(v);
                setShowAllRows(false);
              }}
            >
              <SelectTrigger className="h-8 bg-slate-50/70 text-xs">
                <SelectValue placeholder="Semua Status SIMPER" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua Status SIMPER</SelectItem>
                {simperStatusOptions.map((st) => (
                  <SelectItem key={st} value={st}>
                    SIMPER: {st}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="p-3">Karyawan</th>
                  <th className="p-3">Jabatan &amp; Organisasi</th>
                  <th className="p-3">SID</th>
                  <th className="p-3">Status MCU</th>
                  <th className="p-3">Status SIMPER</th>
                  <th className="p-3 text-right">Dokumen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-400">
                      Tidak ada karyawan yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((emp) => (
                    <tr key={emp.id} className="align-top hover:bg-slate-50/80">
                      <td className="p-3">
                        <Link
                          href={`/admin/employee-management/${emp.id}`}
                          className="font-bold text-slate-900 hover:text-emerald-700 hover:underline inline-flex items-center gap-1"
                        >
                          {emp.name}
                          <ExternalLink className="h-3 w-3 opacity-50" />
                        </Link>
                        <p className="text-[11px] text-slate-500 mt-0.5">NIK: {emp.nik}</p>
                      </td>

                      <td className="p-3">
                        <p className="font-semibold text-slate-800">{emp.position}</p>
                        <p className="text-[11px] text-slate-500">
                          {emp.businessUnit === "MUTIARA TANJUNG LESTARI" ? "MTL" : emp.businessUnit}
                          {emp.directorate !== "-" ? ` · ${emp.directorate}` : ""}
                        </p>
                      </td>

                      <td className="p-3">
                        {emp.hasSid ? (
                          <Badge className="bg-blue-50 text-blue-800 border-blue-200 font-mono text-[10px]">
                            <BadgeCheck className="h-3 w-3 mr-1" />
                            {emp.sid}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 text-[10px]">
                            Belum terdata
                          </Badge>
                        )}
                      </td>

                      <td className="p-3 max-w-[220px]">
                        {emp.hasMcu ? (
                          <div>
                            <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px] font-semibold">
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              {emp.mcuStatus}
                            </Badge>
                            {emp.mcuDescription && (
                              <p className="mt-1 text-[10.5px] text-slate-500 line-clamp-2">{emp.mcuDescription}</p>
                            )}
                          </div>
                        ) : (
                          <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 text-[10px]">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            {emp.mcuStatus}
                          </Badge>
                        )}
                      </td>

                      <td className="p-3 max-w-[220px]">
                        {emp.hasSimper ? (
                          <div>
                            <Badge className="bg-amber-50 text-amber-900 border-amber-200 text-[10px] font-semibold">
                              {emp.simperStatus}
                            </Badge>
                            {emp.simperSummary && (
                              <p className="mt-1 text-[10.5px] text-slate-500 line-clamp-2">{emp.simperSummary}</p>
                            )}
                          </div>
                        ) : (
                          <Badge variant="outline" className="text-slate-500 border-slate-200 text-[10px]">
                            {emp.simperStatus}
                          </Badge>
                        )}
                      </td>

                      <td className="p-3 text-right">
                        <div className="inline-flex flex-col items-end gap-1">
                          <span className="font-semibold text-slate-700">{emp.docCount} dok</span>
                          {emp.expiredDocCount > 0 && (
                            <Badge className="bg-rose-100 text-rose-800 border-rose-300 text-[9.5px]">
                              {emp.expiredDocCount} expired
                            </Badge>
                          )}
                          {emp.expiredDocCount === 0 && emp.expiringSoonDocCount > 0 && (
                            <Badge className="bg-amber-100 text-amber-800 border-amber-300 text-[9.5px]">
                              {emp.expiringSoonDocCount} seg. habis
                            </Badge>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {filtered.length > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs">
              <span className="text-slate-500">
                Menampilkan {visibleRows.length} dari {filtered.length} karyawan
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAllRows((prev) => !prev)}
                className="h-7 bg-white text-xs"
              >
                {showAllRows ? "Tampilkan Ringkas (30)" : `Tampilkan Semua (${filtered.length})`}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
