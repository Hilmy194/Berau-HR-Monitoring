"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileBadge2,
  HeartPulse,
  IdCard,
  LayoutGrid,
  MapPin,
  Search,
  ShieldCheck,
  Table2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface CertificationMatrixRow {
  id: string;
  orderIndex: number;
  categoryNumber: number;
  category: string;
  workPermitPosition: string;
  license: string | null;
  employeeIdentity: string | null;
  internalCertificates: string | null;
  externalCertificates: string | null;
  healthRequirement: string | null;
  location: string | null;
}

const CATEGORY_BADGES: Record<number, string> = {
  1: "border-slate-200 bg-slate-100 text-slate-700",
  2: "border-emerald-200 bg-emerald-50 text-emerald-800",
  3: "border-cyan-200 bg-cyan-50 text-cyan-800",
  4: "border-blue-200 bg-blue-50 text-blue-800",
  5: "border-amber-200 bg-amber-50 text-amber-800",
  6: "border-purple-200 bg-purple-50 text-purple-800",
};

function splitInternal(val: string | null): string[] {
  if (!val) return [];
  return val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitExternal(val: string | null): string[] {
  if (!val) return [];
  return val
    .split(/\||;/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function cleanCategoryName(cat: string) {
  return cat.replace(" (Jabatan Fungsional - Foreman Up)", "");
}

export function CertificationsBranchExplorer({
  rows,
}: {
  rows: CertificationMatrixRow[];
}) {
  const [viewMode, setViewMode] = useState<"CARDS" | "TABLE">("CARDS");
  const [localSearch, setLocalSearch] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  const categoryGroups = useMemo(() => {
    const map = new Map<
      number,
      { categoryNumber: number; category: string; count: number }
    >();
    for (const r of rows) {
      const existing = map.get(r.categoryNumber);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(r.categoryNumber, {
          categoryNumber: r.categoryNumber,
          category: cleanCategoryName(r.category),
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => a.categoryNumber - b.categoryNumber
    );
  }, [rows]);

  const [selectedCat, setSelectedCat] = useState<string>("ALL");
  const [selectedLicense, setSelectedLicense] = useState<string>("ALL");
  const [selectedInternal, setSelectedInternal] = useState<string>("ALL");
  const [selectedExternal, setSelectedExternal] = useState<string>("ALL");
  const [selectedLocation, setSelectedLocation] = useState<string>("ALL");

  const filterOptions = useMemo(() => {
    const licenses = new Set<string>();
    const internals = new Set<string>();
    const externals = new Set<string>();
    const locations = new Set<string>();

    for (const r of rows) {
      if (r.license && r.license.trim() && r.license.trim() !== "-") {
        licenses.add(r.license.trim());
      }
      for (const item of splitInternal(r.internalCertificates)) {
        if (item !== "-") internals.add(item);
      }
      for (const item of splitExternal(r.externalCertificates)) {
        if (item !== "-") externals.add(item);
      }
      if (r.location && r.location.trim() && r.location.trim() !== "-") {
        locations.add(r.location.trim());
      }
    }

    return {
      licenses: Array.from(licenses).sort((a, b) => a.localeCompare(b)),
      internals: Array.from(internals).sort((a, b) => a.localeCompare(b)),
      externals: Array.from(externals).sort((a, b) => a.localeCompare(b)),
      locations: Array.from(locations).sort((a, b) => a.localeCompare(b)),
    };
  }, [rows]);

  const hasActiveFilters =
    selectedCat !== "ALL" ||
    selectedLicense !== "ALL" ||
    selectedInternal !== "ALL" ||
    selectedExternal !== "ALL" ||
    selectedLocation !== "ALL" ||
    localSearch.trim().length > 0;

  const filteredRows = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return rows.filter((r) => {
      if (selectedCat !== "ALL" && String(r.categoryNumber) !== selectedCat) {
        return false;
      }
      if (selectedLicense === "HAS_ANY" && (!r.license || r.license.trim() === "-")) {
        return false;
      }
      if (selectedLicense !== "ALL" && selectedLicense !== "HAS_ANY") {
        if ((r.license || "").trim() !== selectedLicense) return false;
      }

      const intList = splitInternal(r.internalCertificates).filter((x) => x !== "-");
      if (selectedInternal === "HAS_ANY" && intList.length === 0) return false;
      if (selectedInternal === "NONE" && intList.length > 0) return false;
      if (
        selectedInternal !== "ALL" &&
        selectedInternal !== "HAS_ANY" &&
        selectedInternal !== "NONE"
      ) {
        if (!intList.includes(selectedInternal)) return false;
      }

      const extList = splitExternal(r.externalCertificates).filter((x) => x !== "-");
      if (selectedExternal === "HAS_ANY" && extList.length === 0) return false;
      if (selectedExternal === "NONE" && extList.length > 0) return false;
      if (
        selectedExternal !== "ALL" &&
        selectedExternal !== "HAS_ANY" &&
        selectedExternal !== "NONE"
      ) {
        if (!extList.includes(selectedExternal)) return false;
      }

      if (selectedLocation !== "ALL" && (r.location || "").trim() !== selectedLocation) {
        return false;
      }

      if (!q) return true;
      return (
        r.workPermitPosition.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        (r.license || "").toLowerCase().includes(q) ||
        (r.internalCertificates || "").toLowerCase().includes(q) ||
        (r.externalCertificates || "").toLowerCase().includes(q) ||
        (r.location || "").toLowerCase().includes(q)
      );
    });
  }, [
    rows,
    selectedCat,
    selectedLicense,
    selectedInternal,
    selectedExternal,
    selectedLocation,
    localSearch,
  ]);

  const activeIndex = useMemo(
    () => (activeId ? filteredRows.findIndex((r) => r.id === activeId) : -1),
    [activeId, filteredRows]
  );
  const activeRow = activeIndex >= 0 ? filteredRows[activeIndex] : null;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!activeRow) return;
      if (e.key === "Escape") setActiveId(null);
      if (e.key === "ArrowRight" && activeIndex < filteredRows.length - 1) {
        setActiveId(filteredRows[activeIndex + 1].id);
      }
      if (e.key === "ArrowLeft" && activeIndex > 0) {
        setActiveId(filteredRows[activeIndex - 1].id);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeRow, activeIndex, filteredRows]);

  return (
    <div className="space-y-4">
      {/* Unified Header Toolbar + Category Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex w-fit items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
            <button
              type="button"
              onClick={() => setViewMode("CARDS")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                viewMode === "CARDS"
                  ? "bg-white text-emerald-800 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
              Katalog
            </button>
            <button
              type="button"
              onClick={() => setViewMode("TABLE")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                viewMode === "TABLE"
                  ? "bg-white text-emerald-800 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Table2 className="h-4 w-4" />
              Tabel Matriks ({filteredRows.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[240px] sm:w-72 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Cari posisi, lisensi, sertifikat..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
            <Badge variant="outline" className="h-9 px-3 text-xs font-mono bg-slate-50 text-slate-600">
              Dokumen: S-HCT-04.01 Rev. 3
            </Badge>
          </div>
        </div>

        {/* Additional Dropdown Filters */}
        <div className="grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label="Filter Lisensi"
            value={selectedLicense}
            onChange={(e) => setSelectedLicense(e.target.value)}
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-700 focus:bg-white focus:outline-none focus:border-emerald-500"
          >
            <option value="ALL">Semua Lisensi</option>
            <option value="HAS_ANY">Wajib Lisensi</option>
            {filterOptions.licenses.map((lic) => (
              <option key={lic} value={lic}>
                {lic}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Sertifikat Internal"
            value={selectedInternal}
            onChange={(e) => setSelectedInternal(e.target.value)}
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-700 focus:bg-white focus:outline-none focus:border-emerald-500"
          >
            <option value="ALL">Semua Sertifikat Internal</option>
            <option value="HAS_ANY">Ada Sertifikat Internal</option>
            <option value="NONE">Tanpa Sertifikat Internal</option>
            {filterOptions.internals.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Sertifikat Eksternal"
            value={selectedExternal}
            onChange={(e) => setSelectedExternal(e.target.value)}
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-700 focus:bg-white focus:outline-none focus:border-emerald-500"
          >
            <option value="ALL">Semua Sertifikat Eksternal</option>
            <option value="HAS_ANY">Ada Sertifikat Eksternal</option>
            <option value="NONE">Tanpa Sertifikat Eksternal</option>
            {filterOptions.externals.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Lokasi"
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-700 focus:bg-white focus:outline-none focus:border-emerald-500"
          >
            <option value="ALL">Semua Lokasi</option>
            {filterOptions.locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            disabled={!hasActiveFilters}
            onClick={() => {
              setSelectedCat("ALL");
              setSelectedLicense("ALL");
              setSelectedInternal("ALL");
              setSelectedExternal("ALL");
              setSelectedLocation("ALL");
              setLocalSearch("");
            }}
            className="h-9 w-full rounded-xl border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-45"
          >
            <X className="mr-1.5 h-3.5 w-3.5" />
            Reset Filter
          </Button>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setSelectedCat("ALL")}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
              selectedCat === "ALL"
                ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100"
            }`}
          >
            Semua ({rows.length})
          </button>
          {categoryGroups.map((g) => {
            const isActive = selectedCat === String(g.categoryNumber);
            return (
              <button
                key={g.categoryNumber}
                type="button"
                onClick={() => setSelectedCat(String(g.categoryNumber))}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                  isActive
                    ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                    : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {g.categoryNumber}. {g.category} ({g.count})
              </button>
            );
          })}
        </div>
      </div>

      {viewMode === "CARDS" ? (
        filteredRows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-muted-foreground">
            Tidak ditemukan posisi atau sertifikat yang sesuai dengan filter.
          </div>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRows.map((row) => {
              const intList = splitInternal(row.internalCertificates);
              const extList = splitExternal(row.externalCertificates);
              const catBadge =
                CATEGORY_BADGES[row.categoryNumber] ?? CATEGORY_BADGES[1];

              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setActiveId(row.id)}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition-all hover:border-emerald-400 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-bold leading-snug text-slate-900 group-hover:text-emerald-800">
                        {row.workPermitPosition}
                      </h4>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-400">
                        #{row.orderIndex}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-800">
                        <ShieldCheck className="h-3 w-3 text-emerald-600" />
                        {intList.length} Internal
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-2 py-0.5 text-purple-800">
                        <Award className="h-3 w-3 text-purple-600" />
                        {extList.length} Eksternal
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 opacity-80 group-hover:opacity-100">
                      Detail
                      <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
        /* TABEL MATRIKS LENGKAP */
        <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/40 text-muted-foreground uppercase text-[11px] font-semibold border-b">
                <tr>
                  <th className="p-3.5 w-12 text-center">No</th>
                  <th className="p-3.5 w-64">Kategori &amp; Work Permit (Posisi)</th>
                  <th className="p-3.5 min-w-[220px]">Lisensi &amp; Identitas</th>
                  <th className="p-3.5 min-w-[200px]">Sertifikat Internal</th>
                  <th className="p-3.5 min-w-[240px]">Sertifikat Eksternal</th>
                  <th className="p-3.5 w-44">Kesehatan &amp; Lokasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-muted-foreground">
                      Tidak ditemukan persyaratan sertifikasi yang sesuai dengan kriteria filter.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => setActiveId(row.id)}
                      className="cursor-pointer hover:bg-emerald-50/40 transition-colors"
                    >
                      <td className="p-3.5 text-center font-mono font-medium text-muted-foreground">
                        {row.orderIndex}
                      </td>
                      <td className="p-3.5">
                        <div className="font-semibold text-foreground text-xs leading-snug">
                          {row.workPermitPosition}
                        </div>
                        <div className="text-[10px] text-muted-foreground mt-0.5 font-medium">
                          {row.category}
                        </div>
                      </td>
                      <td className="p-3.5 space-y-1.5">
                        {row.license && (
                          <div>
                            <span className="inline-block max-w-full rounded-md border border-blue-200 bg-blue-500/10 px-2.5 py-1 font-mono text-[10px] font-medium leading-relaxed text-blue-700 whitespace-normal break-words">
                              {row.license}
                            </span>
                          </div>
                        )}
                        {row.employeeIdentity && (
                          <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <span>🪪</span> {row.employeeIdentity}
                          </div>
                        )}
                        {!row.license && !row.employeeIdentity && (
                          <span className="text-muted-foreground/50 text-[11px]">-</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        {row.internalCertificates ? (
                          <div className="flex flex-wrap gap-1">
                            {splitInternal(row.internalCertificates).map((c, i) => (
                              <span
                                key={i}
                                className="inline-block px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-800 border border-emerald-200 text-[10px] font-medium"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground/50 text-[11px]">-</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        {row.externalCertificates ? (
                          <div className="flex flex-wrap gap-1">
                            {splitExternal(row.externalCertificates).map((c, i) => (
                              <span
                                key={i}
                                className="inline-block px-2 py-0.5 rounded bg-purple-500/10 text-purple-800 border border-purple-200 text-[10px] font-medium"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground/50 text-[11px]">-</span>
                        )}
                      </td>
                      <td className="p-3.5 space-y-1">
                        {row.healthRequirement && (
                          <div className="text-[10px] text-emerald-700 font-medium flex items-start gap-1">
                            <CheckCircle2 className="h-3 w-3 mt-0.5 shrink-0 text-emerald-600" />
                            <span>{row.healthRequirement}</span>
                          </div>
                        )}
                        {row.location && (
                          <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <span>📍</span> {row.location}
                          </div>
                        )}
                        {!row.healthRequirement && !row.location && (
                          <span className="text-muted-foreground/50 text-[11px]">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SLIDE-OVER DETAIL DRAWER */}
      {activeRow && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setActiveId(null)}
        >
          <div
            className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="border-b bg-slate-50 px-5 py-4 flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={`text-[11px] font-semibold ${
                      CATEGORY_BADGES[activeRow.categoryNumber] ?? CATEGORY_BADGES[1]
                    }`}
                  >
                    {activeRow.categoryNumber}. {cleanCategoryName(activeRow.category)}
                  </Badge>
                  <span className="font-mono text-xs text-slate-400">
                    Posisi #{activeRow.orderIndex}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-bold leading-snug text-slate-900">
                  {activeRow.workPermitPosition}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                aria-label="Tutup detail"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Lisensi & Identitas */}
              {(activeRow.license || activeRow.employeeIdentity) && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
                    <IdCard className="h-4 w-4 text-blue-600" />
                    Lisensi &amp; Identitas Kerja
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {activeRow.license && (
                      <span className="rounded-lg border border-blue-200 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-blue-800">
                        {activeRow.license}
                      </span>
                    )}
                    {activeRow.employeeIdentity && (
                      <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
                        🪪 {activeRow.employeeIdentity}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Sertifikat Internal */}
              <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Sertifikat Internal Wajib
                  </div>
                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-800">
                    {splitInternal(activeRow.internalCertificates).length} item
                  </Badge>
                </div>
                {splitInternal(activeRow.internalCertificates).length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {splitInternal(activeRow.internalCertificates).map((cert, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 rounded-lg bg-emerald-50/60 px-3 py-2 text-xs font-medium text-emerald-950"
                      >
                        <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" />
                        <span>{cert}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Tidak ada persyaratan sertifikat internal khusus.
                  </p>
                )}
              </div>

              {/* Sertifikat Eksternal */}
              <div className="rounded-xl border border-purple-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-purple-900">
                    <FileBadge2 className="h-4 w-4 text-purple-600" />
                    Sertifikat Eksternal / Regulasi
                  </div>
                  <Badge variant="outline" className="border-purple-200 bg-purple-50 text-[11px] text-purple-800">
                    {splitExternal(activeRow.externalCertificates).length} item
                  </Badge>
                </div>
                {splitExternal(activeRow.externalCertificates).length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {splitExternal(activeRow.externalCertificates).map((cert, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 rounded-lg bg-purple-50/60 px-3 py-2 text-xs font-medium text-purple-950"
                      >
                        <Award className="h-4 w-4 mt-0.5 shrink-0 text-purple-600" />
                        <span>{cert}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Tidak ada persyaratan sertifikat eksternal khusus.
                  </p>
                )}
              </div>

              {/* Kesehatan & Lokasi */}
              {(activeRow.healthRequirement || activeRow.location) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/30 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                    <HeartPulse className="h-4 w-4 text-amber-600" />
                    Persyaratan Kesehatan &amp; Lokasi Operasi
                  </div>
                  <div className="mt-2.5 space-y-2 text-xs">
                    {activeRow.healthRequirement && (
                      <div className="flex items-start gap-2 rounded-lg bg-white px-3 py-2 font-medium text-emerald-900 border border-emerald-100">
                        <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" />
                        <span>{activeRow.healthRequirement}</span>
                      </div>
                    )}
                    {activeRow.location && (
                      <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 font-medium text-slate-800 border border-amber-100">
                        <MapPin className="h-4 w-4 shrink-0 text-amber-600" />
                        <span>{activeRow.location}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer: Prev / Next */}
            <div className="border-t bg-slate-50 px-5 py-3 flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={activeIndex <= 0}
                onClick={() =>
                  activeIndex > 0 && setActiveId(filteredRows[activeIndex - 1].id)
                }
                className="gap-1 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Sebelumnya
              </Button>
              <span className="text-xs text-muted-foreground">
                {activeIndex + 1} / {filteredRows.length}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={activeIndex >= filteredRows.length - 1}
                onClick={() =>
                  activeIndex < filteredRows.length - 1 &&
                  setActiveId(filteredRows[activeIndex + 1].id)
                }
                className="gap-1 text-xs"
              >
                Berikutnya
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
