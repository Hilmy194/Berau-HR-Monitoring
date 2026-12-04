"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type {
  MandatoryCertBreakdownItem,
  TalentDictCertEmployeeRow,
} from "@/lib/services/talent-dict-dashboard.service";

interface Props {
  dictionarySummary: {
    totalEmployees: number;
    criticalPositions: number;
    retireSoonCount: number;
    aspirationCompletedCount: number;
    reviewCompletedCount: number;
    completeDataCount: number;
  };
  certSummary: {
    totalMatrixRules: number;
    totalChecked: number;
    completeCount: number;
    warningCount: number;
    compliancePct: number;
  };
  certBreakdown: MandatoryCertBreakdownItem[];
  rows: TalentDictCertEmployeeRow[];
  businessUnits: string[];
  directorates: string[];
}

const ALL = "ALL";
const PAGE_SIZE = 25;

export function TalentDictCertificationPanel({
  dictionarySummary,
  certSummary,
  certBreakdown,
  rows,
  businessUnits,
  directorates,
}: Props) {
  const [query, setQuery] = useState("");
  const [selectedCert, setSelectedCert] = useState(ALL);
  const [certStatus, setCertStatus] = useState<"ALL" | "MISSING" | "FULFILLED">("ALL");
  const [businessUnit, setBusinessUnit] = useState(ALL);
  const [directorate, setDirectorate] = useState(ALL);
  const [specialTag, setSpecialTag] = useState<"ALL" | "CRITICAL" | "RETIRE_SOON">("ALL");
  const [showAllRows, setShowAllRows] = useState(false);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (businessUnit !== ALL && row.businessUnit !== businessUnit) return false;
      if (directorate !== ALL && row.directorate !== directorate) return false;
      if (specialTag === "CRITICAL" && !row.isCriticalPosition) return false;
      if (specialTag === "RETIRE_SOON" && !row.isRetireSoon) return false;

      if (selectedCert !== ALL) {
        const hasCert = row.fulfilledCerts.includes(selectedCert);
        const missingCert = row.missingCerts.includes(selectedCert);
        if (!hasCert && !missingCert) return false;
        if (certStatus === "FULFILLED" && !hasCert) return false;
        if (certStatus === "MISSING" && !missingCert) return false;
      } else {
        if (certStatus === "FULFILLED" && (row.totalRequired === 0 || row.overallStatus !== "COMPLETE")) {
          return false;
        }
        if (certStatus === "MISSING" && row.missingCerts.length === 0) {
          return false;
        }
      }

      if (q) {
        const hay = `${row.name} ${row.nik} ${row.position} ${row.directorate} ${row.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [businessUnit, certStatus, directorate, query, rows, selectedCert, specialTag]);

  const visibleRows = showAllRows ? filteredRows : filteredRows.slice(0, PAGE_SIZE);
  const hasFilter =
    query.trim() !== "" ||
    selectedCert !== ALL ||
    certStatus !== "ALL" ||
    businessUnit !== ALL ||
    directorate !== ALL ||
    specialTag !== "ALL";

  const resetFilters = () => {
    setQuery("");
    setSelectedCert(ALL);
    setCertStatus("ALL");
    setBusinessUnit(ALL);
    setDirectorate(ALL);
    setSpecialTag("ALL");
    setShowAllRows(false);
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Talent Dictionary &amp; Kepatuhan Sertifikasi Wajib (Matriks S-HCT-04.01)
          </h2>
          <p className="text-xs text-muted-foreground">
            Ringkasan kelengkapan profil karyawan di Talent Dictionary serta monitoring siapa yang sudah dan belum memiliki sertifikasi wajib sesuai jabatannya.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/organization-development/certifications"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 transition-colors"
          >
            <Award className="h-3.5 w-3.5" />
            <span>Matriks Sertifikasi</span>
          </Link>
          <Link
            href="/admin/employee-management"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 transition-colors"
          >
            <UsersRound className="h-3.5 w-3.5" />
            <span>Buka Talent Dictionary</span>
          </Link>
        </div>
      </div>

      {/* KPI Kepatuhan Sertifikasi */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900">
                {certSummary.totalChecked}{" "}
                <span className="text-xs font-medium text-slate-500">({certSummary.totalMatrixRules} aturan)</span>
              </p>
              <p className="text-[11px] text-muted-foreground">Karyawan Memiliki Sertifikasi Wajib</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-emerald-700">
                {certSummary.completeCount}{" "}
                <span className="text-xs font-semibold text-emerald-600">({certSummary.compliancePct}%)</span>
              </p>
              <p className="text-[11px] text-muted-foreground">Sertifikasi Wajib Lengkap</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-amber-700">{certSummary.warningCount}</p>
              <p className="text-[11px] text-muted-foreground">Ada Sertifikasi Belum Tercatat</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Rekap Per Sertifikat Wajib */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Award className="h-4 w-4 shrink-0 text-emerald-600" />
                Rekap Pemenuhan per Sertifikasi Wajib
              </CardTitle>
              <CardDescription className="text-xs">
                Pilih sertifikasi pada filter untuk melihat proporsi pemenuhan pada pie chart sekaligus menyaring daftar karyawan di bawah.
              </CardDescription>
            </div>
            <div className="shrink-0">
              <Select
                value={selectedCert}
                onValueChange={(value) => {
                  setSelectedCert(value);
                  setShowAllRows(false);
                }}
              >
                <SelectTrigger className="h-9 w-[280px] sm:w-[320px] shrink-0 bg-white text-xs font-medium [&>span]:truncate">
                  <SelectValue placeholder="Pilih Sertifikasi Wajib" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Semua Sertifikasi Wajib ({certBreakdown.length})</SelectItem>
                  {certBreakdown.map((cert) => (
                    <SelectItem key={cert.name} value={cert.name}>
                      {cert.name} ({cert.compliancePct}%)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {certBreakdown.length === 0 ? (
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-xs text-amber-900">
              Data master Matriks Sertifikasi Wajib (`position_certification_requirements`) belum terisi di database. Jalankan `npm run db:import:certifications` di server untuk mengisi matriks.
            </div>
          ) : (() => {
            const activeCert = selectedCert === ALL ? null : certBreakdown.find((c) => c.name === selectedCert) ?? null;
            const fulfilledVal = activeCert ? activeCert.fulfilledCount : certSummary.completeCount;
            const missingVal = activeCert ? activeCert.missingCount : certSummary.warningCount;
            const totalVal = activeCert ? activeCert.requiredCount : certSummary.totalChecked;
            const pctVal = activeCert ? activeCert.compliancePct : certSummary.compliancePct;
            const fulfilledLabel = activeCert ? "Sudah Ambil" : "Lengkap Semua Wajib";
            const missingLabel = activeCert ? "Belum Ambil" : "Masih Kurang";
            const pieData = [
              { name: fulfilledLabel, value: fulfilledVal, color: "#10b981", status: "FULFILLED" as const },
              { name: missingLabel, value: missingVal, color: "#f43f5e", status: "MISSING" as const },
            ].filter((d) => d.value > 0);

            return (
              <div className="grid items-center gap-6 md:grid-cols-12">
                <div className="relative h-[230px] md:col-span-5">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData.length > 0 ? pieData : [{ name: "Tidak ada data", value: 1, color: "#e2e8f0", status: "ALL" as const }]}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={62}
                        outerRadius={92}
                        paddingAngle={pieData.length > 1 ? 3 : 0}
                        onClick={(entry) => {
                          if (entry?.status === "FULFILLED" || entry?.status === "MISSING") {
                            setCertStatus((prev) => (prev === entry.status ? "ALL" : entry.status));
                            setShowAllRows(false);
                          }
                        }}
                        className="cursor-pointer outline-none"
                      >
                        {(pieData.length > 0 ? pieData : [{ color: "#e2e8f0" }]).map((entry, idx) => (
                          <Cell key={`cell-${idx}`} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number, name: string) => [
                          `${value} karyawan (${totalVal > 0 ? Math.round((value / totalVal) * 100) : 0}%)`,
                          name,
                        ]}
                        contentStyle={{
                          borderRadius: "10px",
                          border: "1px solid #e2e8f0",
                          fontSize: "12px",
                          boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-extrabold text-slate-900">{pctVal}%</span>
                    <span className="text-[11px] font-medium text-slate-500">Kepatuhan</span>
                  </div>
                </div>

                <div className="space-y-3 md:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Sertifikasi Dipilih</p>
                      <p className="text-sm font-bold text-slate-900">
                        {activeCert ? activeCert.name : "Semua Sertifikasi Wajib"}
                      </p>
                    </div>
                    <Badge variant="outline" className="bg-white text-[11px] font-semibold">
                      {activeCert ? activeCert.type : `${totalVal} Karyawan Wajib`}
                    </Badge>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCertStatus((prev) => (prev === "FULFILLED" ? "ALL" : "FULFILLED"));
                        setShowAllRows(false);
                      }}
                      className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        certStatus === "FULFILLED"
                          ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-400"
                          : "border-emerald-200/80 bg-emerald-50/40 hover:bg-emerald-50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                          {fulfilledLabel}
                        </span>
                        <span className="text-xs font-bold text-emerald-700">
                          {totalVal > 0 ? Math.round((fulfilledVal / totalVal) * 100) : 0}%
                        </span>
                      </div>
                      <p className="mt-1.5 text-xl font-extrabold text-emerald-900">{fulfilledVal}</p>
                      <p className="text-[11px] text-emerald-700/80">karyawan (klik untuk filter tabel)</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCertStatus((prev) => (prev === "MISSING" ? "ALL" : "MISSING"));
                        setShowAllRows(false);
                      }}
                      className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        certStatus === "MISSING"
                          ? "border-rose-500 bg-rose-50 ring-1 ring-rose-400"
                          : "border-rose-200/80 bg-rose-50/40 hover:bg-rose-50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                          {missingLabel}
                        </span>
                        <span className="text-xs font-bold text-rose-700">
                          {totalVal > 0 ? Math.round((missingVal / totalVal) * 100) : 0}%
                        </span>
                      </div>
                      <p className="mt-1.5 text-xl font-extrabold text-rose-900">{missingVal}</p>
                      <p className="text-[11px] text-rose-700/80">karyawan (klik untuk filter tabel)</p>
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Total target: <span className="font-semibold text-slate-700">{totalVal} karyawan</span>. Klik slice pada pie chart atau kartu status di atas untuk langsung menyaring tabel karyawan.
                  </p>
                </div>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* Tabel Monitoring Karyawan */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">
                Daftar Pemenuhan Sertifikasi Karyawan ({filteredRows.length} karyawan)
              </CardTitle>
              <CardDescription className="text-xs">
                Kelengkapan Aspiration: {dictionarySummary.aspirationCompletedCount}/{dictionarySummary.totalEmployees} · People Review 360: {dictionarySummary.reviewCompletedCount}/{dictionarySummary.totalEmployees}
              </CardDescription>
            </div>
            {hasFilter && (
              <Button variant="outline" size="sm" onClick={resetFilters} className="h-8 gap-1 text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Filter
              </Button>
            )}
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
                placeholder="Cari nama, NIK, posisi..."
                className="h-8 bg-slate-50/70 pl-8 text-xs"
              />
            </div>

            <Select
              value={selectedCert}
              onValueChange={(v) => {
                setSelectedCert(v);
                setShowAllRows(false);
              }}
            >
              <SelectTrigger className="h-8 w-full overflow-hidden bg-slate-50/70 text-xs [&>span]:truncate">
                <SelectValue placeholder="Semua Sertifikasi Wajib" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua Sertifikasi Wajib</SelectItem>
                {certBreakdown.map((c) => (
                  <SelectItem key={c.name} value={c.name}>
                    {c.name} ({c.missingCount} belum)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={certStatus}
              onValueChange={(v) => {
                setCertStatus(v as "ALL" | "MISSING" | "FULFILLED");
                setShowAllRows(false);
              }}
            >
              <SelectTrigger className="h-8 bg-slate-50/70 text-xs">
                <SelectValue placeholder="Semua Status Sertifikasi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="MISSING">Belum Ambil / Kurang</SelectItem>
                <SelectItem value="FULFILLED">Sudah Lengkap / Terpenuhi</SelectItem>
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
              value={specialTag}
              onValueChange={(v) => {
                setSpecialTag(v as "ALL" | "CRITICAL" | "RETIRE_SOON");
                setShowAllRows(false);
              }}
            >
              <SelectTrigger className="h-8 bg-slate-50/70 text-xs">
                <SelectValue placeholder="Semua Tagging" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Tagging</SelectItem>
                <SelectItem value="CRITICAL">Critical Position</SelectItem>
                <SelectItem value="RETIRE_SOON">Retire Soon</SelectItem>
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
                  <th className="p-3">Sudah Tercatat</th>
                  <th className="p-3">Belum Tercatat / Perlu Ambil</th>
                  <th className="p-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-400">
                      Tidak ada karyawan yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row) => (
                    <tr key={row.id} className="align-top hover:bg-slate-50/80">
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/admin/employee-management/${row.id}`}
                            className="font-bold text-slate-900 hover:text-emerald-700 hover:underline inline-flex items-center gap-1"
                          >
                            {row.name}
                            <ExternalLink className="h-3 w-3 opacity-50" />
                          </Link>
                          {row.isCriticalPosition && (
                            <Badge className="rounded-full border-rose-300 bg-rose-100 text-rose-900 text-[9px] px-1.5 py-0">
                              Critical
                            </Badge>
                          )}
                          {row.isRetireSoon && (
                            <Badge className="rounded-full border-orange-300 bg-orange-100 text-orange-900 text-[9px] px-1.5 py-0">
                              Retire Soon
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">NIK: {row.nik}</p>
                      </td>

                      <td className="p-3">
                        <p className="font-semibold text-slate-800">{row.position || "-"}</p>
                        <p className="text-[11px] text-slate-500">
                          {row.businessUnit === "MUTIARA TANJUNG LESTARI" ? "MTL" : row.businessUnit}
                          {row.directorate ? ` · ${row.directorate}` : ""}
                        </p>
                      </td>

                      <td className="p-3">
                        {row.fulfilledCerts.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {row.fulfilledCerts.map((cert) => (
                              <span
                                key={cert}
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800"
                              >
                                <CheckCircle2 className="h-2.5 w-2.5 shrink-0" />
                                {cert}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Belum ada</span>
                        )}
                      </td>

                      <td className="p-3">
                        {row.missingCerts.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {row.missingCerts.map((cert) => (
                              <span
                                key={cert}
                                className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800"
                              >
                                <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                                {cert}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-emerald-700 font-medium">Semua terpenuhi</span>
                        )}
                      </td>

                      <td className="p-3 text-right">
                        {row.totalRequired === 0 ? (
                          <Badge variant="outline" className="text-[10px] text-slate-500">
                            Tidak ada aturan
                          </Badge>
                        ) : row.overallStatus === "COMPLETE" ? (
                          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px] font-bold">
                            Lengkap ({row.matchedCount}/{row.totalRequired})
                          </Badge>
                        ) : (
                          <Badge className="bg-amber-100 text-amber-900 border-amber-300 text-[10px] font-bold">
                            Kurang ({row.matchedCount}/{row.totalRequired})
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {filteredRows.length > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs">
              <span className="text-slate-500">
                Menampilkan {visibleRows.length} dari {filteredRows.length} karyawan
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAllRows((prev) => !prev)}
                className="h-7 bg-white text-xs"
              >
                {showAllRows ? "Tampilkan Ringkas (25)" : `Tampilkan Semua (${filteredRows.length})`}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
