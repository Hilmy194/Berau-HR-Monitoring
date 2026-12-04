"use client";

import { useMemo, useState } from "react";
import { Layers, RotateCcw, Search, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { HierarchyEmployeeRecord, HierarchyTierMeta } from "@/lib/services/position-pyramid.service";

interface Props {
  records: HierarchyEmployeeRecord[];
  businessUnits: string[];
  directorates: string[];
  tiers: HierarchyTierMeta[];
}

const ALL = "ALL";

// Trapezoid clip-path geometry so stacked tiers form a continuous true triangle
const TIER_TRAPEZOID: Record<number, { topPct: number; bottomPct: number; bg: string; text: string; accent: string }> = {
  8: { topPct: 0, bottomPct: 16, bg: "linear-gradient(135deg, #064e3b 0%, #065f46 100%)", text: "text-white", accent: "bg-emerald-950" },
  7: { topPct: 17, bottomPct: 28, bg: "linear-gradient(135deg, #065f46 0%, #047857 100%)", text: "text-white", accent: "bg-emerald-900" },
  6: { topPct: 29, bottomPct: 40, bg: "linear-gradient(135deg, #047857 0%, #059669 100%)", text: "text-white", accent: "bg-emerald-800" },
  5: { topPct: 41, bottomPct: 52, bg: "linear-gradient(135deg, #059669 0%, #10b981 100%)", text: "text-white", accent: "bg-emerald-700" },
  4: { topPct: 53, bottomPct: 64, bg: "linear-gradient(135deg, #10b981 0%, #34d399 100%)", text: "text-emerald-950", accent: "bg-emerald-500" },
  3: { topPct: 65, bottomPct: 76, bg: "linear-gradient(135deg, #34d399 0%, #6ee7b7 100%)", text: "text-emerald-950", accent: "bg-emerald-400" },
  2: { topPct: 77, bottomPct: 88, bg: "linear-gradient(135deg, #6ee7b7 0%, #a7f3d0 100%)", text: "text-emerald-950", accent: "bg-emerald-300" },
  1: { topPct: 89, bottomPct: 100, bg: "linear-gradient(135deg, #a7f3d0 0%, #d1fae5 100%)", text: "text-emerald-950", accent: "bg-emerald-200" },
};

function getTrapezoidClipPath(topPct: number, bottomPct: number): string {
  const topLeft = 50 - topPct / 2;
  const topRight = 50 + topPct / 2;
  const botLeft = 50 - bottomPct / 2;
  const botRight = 50 + bottomPct / 2;
  return `polygon(${topLeft}% 0%, ${topRight}% 0%, ${botRight}% 100%, ${botLeft}% 100%)`;
}

export function PositionHierarchyPyramid({ records, businessUnits, tiers }: Props) {
  const [businessUnit, setBusinessUnit] = useState(ALL);
  const [direktorat, setDirektorat] = useState(ALL);
  const [divisi, setDivisi] = useState(ALL);
  const [department, setDepartment] = useState(ALL);
  const [personnelArea, setPersonnelArea] = useState(ALL);
  const [psLevel, setPsLevel] = useState(ALL);
  const [globalQuery, setGlobalQuery] = useState("");
  const [selectedRank, setSelectedRank] = useState<number>(5);
  const [posSearch, setPosSearch] = useState("");

  const availableDirectorates = useMemo(
    () =>
      Array.from(
        new Set(
          records
            .filter((r) => businessUnit === ALL || r.businessUnit === businessUnit)
            .map((r) => r.direktorat)
        )
      ).sort(),
    [businessUnit, records]
  );

  const availableDivisions = useMemo(
    () =>
      Array.from(
        new Set(
          records
            .filter(
              (r) =>
                (businessUnit === ALL || r.businessUnit === businessUnit) &&
                (direktorat === ALL || r.direktorat === direktorat)
            )
            .map((r) => r.divisi)
        )
      ).sort(),
    [businessUnit, direktorat, records]
  );

  const availableDepartments = useMemo(
    () =>
      Array.from(
        new Set(
          records
            .filter(
              (r) =>
                (businessUnit === ALL || r.businessUnit === businessUnit) &&
                (direktorat === ALL || r.direktorat === direktorat) &&
                (divisi === ALL || r.divisi === divisi)
            )
            .map((r) => r.department)
        )
      ).sort(),
    [businessUnit, direktorat, divisi, records]
  );

  const availableAreas = useMemo(
    () => Array.from(new Set(records.map((r) => r.personnelArea))).sort(),
    [records]
  );

  const availablePsLevels = useMemo(
    () =>
      Array.from(new Set(records.map((r) => r.psLevel).filter((v): v is string => Boolean(v)))).sort(),
    [records]
  );

  const hasActiveFilter =
    businessUnit !== ALL ||
    direktorat !== ALL ||
    divisi !== ALL ||
    department !== ALL ||
    personnelArea !== ALL ||
    psLevel !== ALL ||
    globalQuery.trim() !== "";

  const resetFilters = () => {
    setBusinessUnit(ALL);
    setDirektorat(ALL);
    setDivisi(ALL);
    setDepartment(ALL);
    setPersonnelArea(ALL);
    setPsLevel(ALL);
    setGlobalQuery("");
  };

  const filteredRecords = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    return records.filter(
      (r) =>
        (businessUnit === ALL || r.businessUnit === businessUnit) &&
        (direktorat === ALL || r.direktorat === direktorat) &&
        (divisi === ALL || r.divisi === divisi) &&
        (department === ALL || r.department === department) &&
        (personnelArea === ALL || r.personnelArea === personnelArea) &&
        (psLevel === ALL || r.psLevel === psLevel) &&
        (!q ||
          r.positionName.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q) ||
          r.divisi.toLowerCase().includes(q))
    );
  }, [businessUnit, department, direktorat, divisi, globalQuery, personnelArea, psLevel, records]);

  const tierSummaries = useMemo(() => {
    const byRank = new Map<number, Map<string, number>>();
    for (const r of filteredRecords) {
      let posMap = byRank.get(r.tierRank);
      if (!posMap) {
        posMap = new Map();
        byRank.set(r.tierRank, posMap);
      }
      posMap.set(r.positionName, (posMap.get(r.positionName) ?? 0) + 1);
    }

    const totalHeadcount = filteredRecords.length;

    return tiers
      .map((tier) => {
        const posMap = byRank.get(tier.rank) ?? new Map<string, number>();
        const positions = Array.from(posMap.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
        const headcount = positions.reduce((sum, p) => sum + p.count, 0);
        const pct = totalHeadcount > 0 ? Math.round((headcount / totalHeadcount) * 1000) / 10 : 0;

        return {
          ...tier,
          uniquePositions: positions.length,
          headcount,
          pct,
          positions,
        };
      })
      .filter((t) => t.rank !== 0 || t.headcount > 0);
  }, [filteredRecords, tiers]);

  const pyramidTiers = useMemo(() => tierSummaries.filter((t) => t.rank > 0), [tierSummaries]);
  const unmappedTier = useMemo(() => tierSummaries.find((t) => t.rank === 0), [tierSummaries]);

  const totalUniquePositions = useMemo(
    () => new Set(filteredRecords.map((r) => r.positionName)).size,
    [filteredRecords]
  );

  const activeTier =
    tierSummaries.find((t) => t.rank === selectedRank) ??
    tierSummaries.find((t) => t.headcount > 0) ??
    tierSummaries[0];

  const filteredDetailPositions = useMemo(() => {
    if (!activeTier) return [];
    const q = posSearch.trim().toLowerCase();
    if (!q) return activeTier.positions;
    return activeTier.positions.filter((p) => p.name.toLowerCase().includes(q));
  }, [activeTier, posSearch]);

  return (
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardHeader className="border-b border-slate-100 pb-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                <Layers className="h-4.5 w-4.5" />
              </span>
              <div>
                <CardTitle className="text-base font-bold text-slate-900">
                  Piramida Hirarki Posisi Organisasi
                </CardTitle>
                <CardDescription className="text-xs">
                  Visualisasi struktur piramida jabatan dari level eksekutif hingga operasional. Klik tingkat mana saja untuk melihat daftar posisi.
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 font-medium">
                Pemegang Jabatan: <span className="ml-1 font-bold text-slate-900">{filteredRecords.length} org</span>
              </Badge>
              <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-200 font-medium">
                Posisi Unik: <span className="ml-1 font-bold">{totalUniquePositions} posisi</span>
              </Badge>
              <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 font-medium">
                Layer Aktif: <span className="ml-1 font-bold text-slate-900">{tierSummaries.filter((t) => t.headcount > 0).length} tingkat</span>
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Cari posisi / unit..."
                className="h-8 bg-white pl-8 text-xs"
              />
            </div>

            <Select
              value={businessUnit}
              onValueChange={(value) => {
                setBusinessUnit(value);
                setDirektorat(ALL);
                setDivisi(ALL);
                setDepartment(ALL);
              }}
            >
              <SelectTrigger className="h-8 bg-white text-xs">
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
              value={direktorat}
              onValueChange={(value) => {
                setDirektorat(value);
                setDivisi(ALL);
                setDepartment(ALL);
              }}
            >
              <SelectTrigger className="h-8 bg-white text-xs">
                <SelectValue placeholder="Semua Direktorat" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua Direktorat</SelectItem>
                {availableDirectorates.map((dir) => (
                  <SelectItem key={dir} value={dir}>
                    {dir}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={divisi}
              onValueChange={(value) => {
                setDivisi(value);
                setDepartment(ALL);
              }}
            >
              <SelectTrigger className="h-8 bg-white text-xs">
                <SelectValue placeholder="Semua Divisi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua Divisi</SelectItem>
                {availableDivisions.map((div) => (
                  <SelectItem key={div} value={div}>
                    {div}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="h-8 bg-white text-xs">
                <SelectValue placeholder="Semua Departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua Departemen</SelectItem>
                {availableDepartments.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={personnelArea} onValueChange={setPersonnelArea}>
              <SelectTrigger className="h-8 bg-white text-xs">
                <SelectValue placeholder="Semua Lokasi / Site" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua Lokasi / Site</SelectItem>
                {availableAreas.map((area) => (
                  <SelectItem key={area} value={area}>
                    {area}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-1.5">
              <Select value={psLevel} onValueChange={setPsLevel}>
                <SelectTrigger className="h-8 flex-1 bg-white text-xs">
                  <SelectValue placeholder="Semua Golongan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Semua Golongan</SelectItem>
                  {availablePsLevels.map((lvl) => (
                    <SelectItem key={lvl} value={lvl}>
                      Gol. {lvl}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {hasActiveFilter && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetFilters}
                  title="Reset semua filter"
                  className="h-8 px-2 bg-white text-xs shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Segitiga Piramida + Callout Label Sejajar */}
          <div className="lg:col-span-7 space-y-2">
            <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-50/80 to-white p-4 sm:p-5 space-y-1.5">
              {pyramidTiers.map((tier) => {
                const geom = TIER_TRAPEZOID[tier.rank] ?? TIER_TRAPEZOID[1];
                const isSelected = activeTier?.rank === tier.rank;
                const clipPath = getTrapezoidClipPath(geom.topPct, geom.bottomPct);

                return (
                  <button
                    key={tier.rank}
                    type="button"
                    onClick={() => setSelectedRank(tier.rank)}
                    className={`group grid w-full grid-cols-1 sm:grid-cols-[minmax(190px,1.05fr)_minmax(0,1fr)] items-center gap-2 sm:gap-3 rounded-xl px-2 py-1 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "bg-emerald-50/90 ring-1 ring-emerald-300"
                        : "hover:bg-slate-100/70"
                    }`}
                  >
                    {/* True Geometric Trapezoid Slice */}
                    <div className="relative h-11 w-full flex items-center justify-center drop-shadow-xs">
                      <div
                        className="h-full w-full transition-transform duration-200 group-hover:scale-[1.015] flex items-center justify-center"
                        style={{
                          clipPath,
                          background: geom.bg,
                        }}
                      >
                        <span
                          className={`text-[11px] font-extrabold tracking-wide ${geom.text} ${
                            tier.rank === 8 ? "mt-2.5" : ""
                          }`}
                        >
                          L{tier.rank}
                        </span>
                      </div>
                    </div>

                    {/* Aligned Callout Info */}
                    <div className="flex items-center justify-between gap-2 pr-1">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`h-2 w-2 rounded-full shrink-0 ${geom.accent}`} />
                          <span
                            className={`truncate text-xs sm:text-sm font-bold ${
                              isSelected ? "text-emerald-950" : "text-slate-800"
                            }`}
                          >
                            {tier.shortLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 pl-3.5">
                          <span className="font-semibold text-slate-700">{tier.uniquePositions}</span> posisi unik
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            isSelected
                              ? "border-emerald-300 bg-emerald-600 text-white"
                              : "border-slate-200 bg-white text-slate-800"
                          }`}
                        >
                          {tier.headcount} org
                        </span>
                        <p className="text-[10px] font-medium text-slate-400 mt-0.5">{tier.pct}%</p>
                      </div>
                    </div>
                  </button>
                );
              })}

              {unmappedTier && unmappedTier.headcount > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedRank(0)}
                  className={`mt-2 flex w-full items-center justify-between rounded-xl border border-dashed px-3.5 py-2 text-xs transition-all cursor-pointer ${
                    activeTier?.rank === 0
                      ? "border-emerald-400 bg-emerald-50 text-emerald-950"
                      : "border-slate-300 bg-slate-50/60 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <span className="font-semibold">Lainnya (Belum Terpetakan) — {unmappedTier.uniquePositions} posisi unik</span>
                  <Badge variant="outline" className="bg-white text-[10px] font-bold">
                    {unmappedTier.headcount} org ({unmappedTier.pct}%)
                  </Badge>
                </button>
              )}
            </div>
          </div>

          {/* Detail Posisi di Tier Terpilih */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            {activeTier ? (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-700">
                      {activeTier.rank > 0 ? `Layer ${activeTier.rank}` : "Lainnya"}
                    </p>
                    <h4 className="text-sm font-bold text-slate-900">{activeTier.label}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">{activeTier.description}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-right shrink-0">
                    <p className="text-lg font-bold text-emerald-900 leading-none">{activeTier.uniquePositions}</p>
                    <p className="text-[10px] font-medium text-emerald-700 mt-0.5">posisi unik</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Users className="h-3.5 w-3.5 text-emerald-600" />
                    {activeTier.headcount} pemegang jabatan ({activeTier.pct}% dari organisasi)
                  </span>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    value={posSearch}
                    onChange={(e) => setPosSearch(e.target.value)}
                    placeholder="Cari nama posisi di layer ini..."
                    className="h-8 bg-white pl-8 text-xs"
                  />
                </div>

                <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white">
                  {filteredDetailPositions.length === 0 ? (
                    <p className="p-4 text-center text-xs text-slate-400">
                      Tidak ada posisi di layer ini.
                    </p>
                  ) : (
                    filteredDetailPositions.map((pos) => (
                      <div
                        key={pos.name}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-slate-50"
                      >
                        <span className="font-medium text-slate-800 leading-snug">{pos.name}</span>
                        <Badge
                          variant="outline"
                          className="shrink-0 bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px] font-semibold"
                        >
                          {pos.count} org
                        </Badge>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
