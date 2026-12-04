"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Mail,
  MessageSquareText,
  Search,
  SlidersHorizontal,
  Target,
  UsersRound,
} from "lucide-react";
import type { EmployeeDirectoryItem } from "@/lib/services/employee-directory.service";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DIRECTORATES } from "@/lib/constants";
import { formatDate, getInitials } from "@/lib/utils";
import { isTalentRetention } from "@/lib/data/talent-retention-list";
import {
  isSuccessorCandidate,
  getSuccessionDisplayInfo,
  type SuccessionTarget,
} from "@/lib/services/succession.service";
import { Compass, ShieldCheck as ShieldCheckIcon } from "lucide-react";

const ALL = "__all__";
const COMPLETE = "complete";
const INCOMPLETE = "incomplete";
const ASPIRATION_MISSING = "aspiration_missing";
const REVIEW_MISSING = "review_missing";

function isGmLevelPosition(position?: string | null): boolean {
  const pos = (position || "").trim();
  if (!pos) return false;
  if (/as+is+tent\s+to\s+gm/i.test(pos)) return false;
  return /\b(GM|General Manager)\b/i.test(pos);
}

export function EmployeeDirectory({
  employees,
  isSuperAdmin = false,
  successionTargets,
}: {
  employees: EmployeeDirectoryItem[];
  isSuperAdmin?: boolean;
  successionTargets?: SuccessionTarget[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [businessUnit, setBusinessUnit] = useState(ALL);
  const [directorate, setDirectorate] = useState(ALL);
  const [division, setDivision] = useState(ALL);
  const [department, setDepartment] = useState(ALL);
  const [talentFilter, setTalentFilter] = useState(ALL);
  const [completion, setCompletion] = useState(ALL);

  const businessUnits = useMemo(
    () => Array.from(new Set(employees.map((item) => item.businessUnit).filter(Boolean) as string[])).sort(),
    [employees]
  );

  const directorates = useMemo(
    () => Array.from(new Set([...DIRECTORATES, ...(employees
      .filter((item) => businessUnit === ALL || item.businessUnit === businessUnit)
      .map((item) => item.directorate)
      .filter(Boolean) as string[])])).sort(),
    [businessUnit, employees]
  );
  const divisions = useMemo(
    () => Array.from(new Set(employees
      .filter((item) => (businessUnit === ALL || item.businessUnit === businessUnit) && (directorate === ALL || item.directorate === directorate))
      .map((item) => item.division)
      .filter(Boolean) as string[])).sort(),
    [businessUnit, directorate, employees]
  );
  const departments = useMemo(
    () => Array.from(new Set(employees
      .filter((item) => (businessUnit === ALL || item.businessUnit === businessUnit) && (directorate === ALL || item.directorate === directorate) && (division === ALL || item.division === division))
      .map((item) => item.department)
      .filter(Boolean) as string[])).sort(),
    [businessUnit, directorate, division, employees]
  );
  const scoped = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase("id-ID");
    return employees.filter((employee) => {
      const succInfo = getSuccessionDisplayInfo(employee.name, successionTargets, employee.position);
      const targetNames = succInfo.asSuccessor.map((a) => a.targetIncumbentName).join(" ");
      const retireKeyword = employee.isRetireSoon ? "retire soon pensiun" : "";
      const matchesQuery = !keyword || [employee.name, employee.email, employee.directorate, employee.division, employee.department, employee.position, employee.businessUnit, targetNames, retireKeyword]
        .some((value) => value?.toLocaleLowerCase("id-ID").includes(keyword));
      const isTalent = isTalentRetention({ nik: employee.nik, name: employee.name });
      const isSucc = isSuccessorCandidate(employee.name, successionTargets);
      const isCriticalGm =
        (Boolean(employee.isCriticalPosition) || succInfo.isCriticalPosition) &&
        isGmLevelPosition(employee.position);
      const matchesTalent =
        !isSuperAdmin ||
        talentFilter === ALL ||
        (talentFilter === "talent"
          ? isTalent
          : talentFilter === "succession"
          ? isSucc
          : talentFilter === "critical_position"
          ? isCriticalGm
          : talentFilter === "retire_soon"
          ? Boolean(employee.isRetireSoon)
          : !isTalent);
      return matchesQuery
        && (businessUnit === ALL || employee.businessUnit === businessUnit)
        && (directorate === ALL || employee.directorate === directorate)
        && (division === ALL || employee.division === division)
        && (department === ALL || employee.department === department)
        && matchesTalent;
    });
  }, [businessUnit, department, directorate, division, employees, isSuperAdmin, query, successionTargets, talentFilter]);
  const filtered = useMemo(() => scoped.filter((employee) => {
    const reviewComplete = isReviewComplete(employee);
    const allComplete = employee.aspirationCompleted && reviewComplete;
    if (completion === COMPLETE) return allComplete;
    if (completion === INCOMPLETE) return !allComplete;
    if (completion === ASPIRATION_MISSING) return !employee.aspirationCompleted;
    if (completion === REVIEW_MISSING) return !reviewComplete;
    return true;
  }), [completion, scoped]);

  const monitoring = useMemo(() => ({
    aspiration: scoped.filter((employee) => employee.aspirationCompleted).length,
    strength: scoped.filter((employee) => employee.strengthCompleted).length,
    weakness: scoped.filter((employee) => employee.weaknessCompleted).length,
    comment: scoped.filter((employee) => employee.commentCompleted).length,
    review: scoped.filter(isReviewComplete).length,
    complete: scoped.filter((employee) => employee.aspirationCompleted && isReviewComplete(employee)).length,
  }), [scoped]);
  const followUp = scoped.length - monitoring.complete;

  return (
    <div className="space-y-5">
      <section aria-labelledby="monitoring-title" className="space-y-3">
        <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Kelengkapan data</p>
            <h3 id="monitoring-title" className="mt-1 text-xl font-bold text-slate-950">Monitoring Talent Dictionary</h3>
          </div>
          <p className="text-xs text-slate-500">Angka mengikuti pencarian dan filter organisasi.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MonitoringCard
            icon={UsersRound}
            label="Karyawan dipantau"
            value={scoped.length}
            total={scoped.length}
            description={`${monitoring.complete} profil lengkap seluruhnya`}
            tone="slate"
          />
          <MonitoringCard
            icon={Target}
            label="Aspiration terisi"
            value={monitoring.aspiration}
            total={scoped.length}
            description={`${scoped.length - monitoring.aspiration} belum mengisi aspiration`}
            tone="blue"
          />
          <MonitoringCard
            icon={MessageSquareText}
            label="People Review lengkap"
            value={monitoring.review}
            total={scoped.length}
            description={`Strength ${monitoring.strength} · Weakness ${monitoring.weakness} · Comment ${monitoring.comment}`}
            tone="emerald"
          />
          <MonitoringCard
            icon={AlertCircle}
            label="Perlu ditindaklanjuti"
            value={followUp}
            total={scoped.length}
            description="Aspiration atau People Review belum lengkap"
            tone="amber"
          />
        </div>
      </section>

      <Card className="overflow-hidden border-slate-200 bg-white shadow-sm">
        <div className="h-1 bg-gradient-to-r from-emerald-700 via-primary to-emerald-300" />
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
                <SlidersHorizontal className="h-3.5 w-3.5" /> Filter Direktori
              </p>
              <p className="mt-1 text-sm text-slate-500">Cari dan saring data karyawan sebelum membuka halaman talent card.</p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500">
              Menampilkan <span className="font-semibold text-slate-900">{filtered.length}</span> dari {employees.length}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-[minmax(200px,1.2fr)_1fr_1fr_1fr_1fr_1fr_1fr]">
            <div className="relative md:col-span-2 lg:col-span-1 2xl:col-span-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari employee, posisi, target suksesi, BU, departemen..."
                className="h-11 rounded-xl border-slate-200 bg-slate-50/70 pl-9 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus-visible:bg-white"
              />
            </div>
            <Select value={businessUnit} onValueChange={(value) => {
              setBusinessUnit(value);
              setDirectorate(ALL);
              setDivision(ALL);
              setDepartment(ALL);
            }}>
              <SelectTrigger className="h-11 min-w-[150px] rounded-xl border-slate-200 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900">
                <SelectValue placeholder="Semua Business Unit" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua Business Unit</SelectItem>
                {businessUnits.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item === "MUTIARA TANJUNG LESTARI" ? "MUTIARA TANJUNG LESTARI (MTL)" : item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={directorate} onValueChange={(value) => {
              setDirectorate(value);
              setDivision(ALL);
              setDepartment(ALL);
            }}>
              <SelectTrigger className="h-11 min-w-[150px] rounded-xl border-slate-200 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900">
                <SelectValue placeholder="Semua direktorat" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua direktorat</SelectItem>
                {directorates.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={division} onValueChange={(value) => {
              setDivision(value);
              setDepartment(ALL);
            }}>
              <SelectTrigger className="h-11 min-w-[150px] rounded-xl border-slate-200 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900">
                <SelectValue placeholder="Semua divisi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua divisi</SelectItem>
                {divisions.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="h-11 min-w-[160px] rounded-xl border-slate-200 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900">
                <SelectValue placeholder="Semua departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua departemen</SelectItem>
                {departments.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
            {isSuperAdmin && (
              <Select value={talentFilter} onValueChange={setTalentFilter}>
                <SelectTrigger className="h-11 min-w-[160px] rounded-xl border-slate-200 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900">
                  <SelectValue placeholder="Semua status talent" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Semua status talent</SelectItem>
                  <SelectItem value="talent">Khusus Talent</SelectItem>
                  <SelectItem value="succession">Khusus Succession</SelectItem>
                  <SelectItem value="critical_position">Khusus Critical Position</SelectItem>
                  <SelectItem value="retire_soon">Khusus Retire Soon</SelectItem>
                  <SelectItem value="non_talent">Bukan Talent</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select value={completion} onValueChange={setCompletion}>
              <SelectTrigger className="h-11 min-w-[165px] rounded-xl border-slate-200 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900">
                <SelectValue placeholder="Semua status data" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua status data</SelectItem>
                <SelectItem value={COMPLETE}>Data lengkap</SelectItem>
                <SelectItem value={INCOMPLETE}>Perlu ditindaklanjuti</SelectItem>
                <SelectItem value={ASPIRATION_MISSING}>Aspiration belum diisi</SelectItem>
                <SelectItem value={REVIEW_MISSING}>People Review belum lengkap</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {employees.length === 0 ? (
        <EmptyState title="Belum ada data karyawan" description="Daftar karyawan akan tampil setelah sumber data employee master terhubung." />
      ) : filtered.length === 0 ? (
        <EmptyState title="Karyawan tidak ditemukan" description="Coba ubah kata kunci atau filter yang digunakan." />
      ) : (
        <Card className="overflow-hidden border-slate-200 bg-white shadow-sm">
          <div className="w-full overflow-x-auto">
            <div className="min-w-[1060px]">
              <div className="hidden w-full grid-cols-[minmax(230px,2fr)_minmax(180px,1.5fr)_minmax(180px,1.5fr)_105px_95px_115px_85px_36px] items-center gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 xl:grid">
                <span>Karyawan &amp; Posisi</span>
                <span>Organisasi</span>
                <span>Target Suksesi</span>
                <span>Last Promotion</span>
                <span>Aspiration</span>
                <span>People Review</span>
                <span>Kelengkapan</span>
                <span className="sr-only">Aksi</span>
              </div>
              <div className="divide-y divide-slate-100">
                {filtered.map((employee) => (
                  <EmployeeRow
                    key={employee.id}
                    employee={employee}
                    isSuperAdmin={isSuperAdmin}
                    successionTargets={successionTargets}
                    onOpen={() => router.push(`/admin/employee-management/${employee.id}`)}
                  />
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

function EmployeeRow({
  employee,
  onOpen,
  isSuperAdmin = false,
  successionTargets,
}: {
  employee: EmployeeDirectoryItem;
  onOpen: () => void;
  isSuperAdmin?: boolean;
  successionTargets?: SuccessionTarget[];
}) {
  const reviewFields = [employee.strengthCompleted, employee.weaknessCompleted, employee.commentCompleted];
  const reviewCount = reviewFields.filter(Boolean).length;
  const completedFields = reviewCount + Number(employee.aspirationCompleted);
  const isTalent = isTalentRetention({ nik: employee.nik, name: employee.name });
  const succInfo = getSuccessionDisplayInfo(employee.name, successionTargets, employee.position);
  const isSucc = succInfo.isSuccessor;
  const isCriticalGm =
    (Boolean(employee.isCriticalPosition) || succInfo.isCriticalPosition) &&
    isGmLevelPosition(employee.position);
  const isReadyNow = succInfo.asSuccessor.some((a) => a.readiness === "READY_NOW");
  const isReadyLater = succInfo.asSuccessor.some((a) => a.readiness === "READY_LATER");

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left outline-none transition-all hover:bg-emerald-50/70 focus-visible:bg-emerald-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-5 xl:grid-cols-[minmax(230px,2fr)_minmax(180px,1.5fr)_minmax(180px,1.5fr)_105px_95px_115px_85px_36px]"
      aria-label={`Buka halaman talent card ${employee.name}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar className="h-9 w-9 shrink-0 border border-slate-200 shadow-sm">
          {employee.photoUrl && <AvatarImage src={employee.photoUrl} alt={employee.name} />}
          <AvatarFallback className="bg-emerald-50 text-xs font-semibold text-emerald-700">{getInitials(employee.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="truncate text-xs font-semibold text-slate-900 sm:text-sm">{employee.name}</p>
            {isSuperAdmin && isTalent && (
              <Badge className="shrink-0 rounded-full border-amber-300 bg-amber-100 text-[9px] font-semibold text-amber-900 hover:bg-amber-100 px-1.5 py-0">
                👑 Talent
              </Badge>
            )}
            {isSuperAdmin && isSucc && (
              <Badge className="shrink-0 rounded-full border-purple-300 bg-purple-100 text-[9px] font-semibold text-purple-900 hover:bg-purple-100 px-1.5 py-0">
                🎯 Succession
              </Badge>
            )}
            {isSuperAdmin && isSucc && isReadyNow && (
              <Badge className="shrink-0 rounded-full border-emerald-300 bg-emerald-100 text-[9px] font-semibold text-emerald-800 hover:bg-emerald-100 px-1.5 py-0">
                Ready Now
              </Badge>
            )}
            {isSuperAdmin && isSucc && !isReadyNow && isReadyLater && (
              <Badge className="shrink-0 rounded-full border-sky-300 bg-sky-100 text-[9px] font-semibold text-sky-800 hover:bg-sky-100 px-1.5 py-0">
                Ready Later
              </Badge>
            )}
            {isSuperAdmin && succInfo.isIncumbent && !isSucc && (
              <Badge className="shrink-0 rounded-full border-indigo-300 bg-indigo-100 text-[9px] font-semibold text-indigo-900 hover:bg-indigo-100 px-1.5 py-0">
                ⭐ Incumbent
              </Badge>
            )}
            {isSuperAdmin && isCriticalGm && (
              <Badge className="shrink-0 rounded-full border-rose-300 bg-rose-100 text-[9px] font-semibold text-rose-900 hover:bg-rose-100 px-1.5 py-0">
                🔴 Critical Position
              </Badge>
            )}
            {employee.isRetireSoon && (
              <Badge
                title={
                  employee.retirement55Date
                    ? `Usia mendekati 55 tahun (estimasi pensiun: ${formatDate(employee.retirement55Date)})`
                    : "Usia 55 tahun kurang 6 bulan atau lebih"
                }
                className="shrink-0 rounded-full border-orange-300 bg-orange-100 text-[9px] font-semibold text-orange-900 hover:bg-orange-100 px-1.5 py-0"
              >
                ⏳ Retire Soon
              </Badge>
            )}
            {!isTalent && !isSucc && !succInfo.isIncumbent && !isCriticalGm && !employee.isRetireSoon && (
              <Badge variant="outline" className="hidden shrink-0 rounded-full border-slate-200 bg-slate-50 px-1.5 py-0 text-[9px] font-medium text-slate-500 sm:inline-flex">
                {employee.employmentStatus || "Karyawan"}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-slate-500 font-medium">{employee.position || "Posisi belum tersedia"}</p>
        </div>
      </div>

      <div className="hidden min-w-0 flex-col gap-0.5 xl:flex">
        <div className="flex items-center gap-1.5 overflow-hidden">
          <p className="truncate text-xs font-medium text-slate-800" title={employee.directorate || ""}>
            {employee.directorate || "-"}
          </p>
          {employee.businessUnit && employee.businessUnit !== "BERAU COAL" && (
            <Badge variant="outline" className="shrink-0 border-emerald-300 bg-emerald-50 text-[9px] px-1.5 py-0 font-medium text-emerald-800">
              {employee.businessUnit === "MUTIARA TANJUNG LESTARI" ? "MTL" : employee.businessUnit}
            </Badge>
          )}
        </div>
        <p className="truncate text-[10px] text-slate-500" title={`${employee.division || "-"} · ${employee.department || "-"}`}>
          {employee.division ? `${employee.division}` : ""}{employee.department ? ` · ${employee.department}` : ""}
        </p>
      </div>

      <div className="hidden min-w-0 flex-col gap-0.5 xl:flex">
        {succInfo.isSuccessor ? (
          <>
            <div className="flex items-center gap-1.5 overflow-hidden">
              <Compass className="h-3.5 w-3.5 text-purple-600 shrink-0" />
              <span
                className="truncate text-xs font-semibold text-purple-950"
                title={`Disiapkan sebagai suksesor untuk: ${succInfo.asSuccessor.map((a) => `${a.targetIncumbentName} (${a.targetPositionTitle})`).join("; ")}`}
              >
                {succInfo.asSuccessor.map((a) => a.targetIncumbentName).join(", ")}
              </span>
            </div>
            <p
              className="truncate text-[10px] text-slate-500 font-medium"
              title={succInfo.asSuccessor.map((a) => a.targetPositionTitle).join("; ")}
            >
              {succInfo.asSuccessor[0]?.targetPositionTitle || "Target Suksesi"}
              {succInfo.isIncumbent && succInfo.asIncumbent ? ` · Incumbent (${succInfo.asIncumbent.successorCount})` : ""}
            </p>
          </>
        ) : succInfo.isIncumbent ? (
          <>
            <div className="flex items-center gap-1.5 overflow-hidden">
              <ShieldCheckIcon className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
              <span
                className="truncate text-xs font-semibold text-indigo-950"
                title={`Incumbent Kunci dengan ${succInfo.asIncumbent?.successorCount} calon suksesor: ${succInfo.asIncumbent?.topSuccessors.join(", ")}`}
              >
                Incumbent Kunci
              </span>
            </div>
            <p className="truncate text-[10px] text-slate-500 font-medium">
              {succInfo.asIncumbent?.successorCount} Calon Suksesor
            </p>
          </>
        ) : (
          <span className="text-xs font-normal text-slate-300">-</span>
        )}
      </div>

      <div className="hidden min-w-0 flex-col xl:flex">
        <span className="truncate text-xs font-medium text-slate-700">
          {employee.lastPromotionDate ? formatDate(employee.lastPromotionDate) : "-"}
        </span>
        <span className="text-[10px] text-slate-400">Promosi terakhir</span>
      </div>

      <div className="hidden xl:block">
        <StatusBadge complete={employee.aspirationCompleted} completeLabel="Terisi" incompleteLabel="Belum" />
      </div>

      <div className="hidden xl:block">
        <StatusBadge complete={reviewCount === 3} completeLabel="Lengkap (3/3)" incompleteLabel={`${reviewCount}/3 terisi`} />
        <p className="mt-0.5 text-[9px] text-slate-400">Strength {mark(employee.strengthCompleted)} · Weakness {mark(employee.weaknessCompleted)} · Comment {mark(employee.commentCompleted)}</p>
      </div>

      <div className="hidden xl:block">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-semibold text-slate-700">{completedFields}/4</span>
          <span className="text-slate-400">{Math.round(completedFields / 4 * 100)}%</span>
        </div>
        <Progress value={completedFields / 4 * 100} className="mt-1 h-1 bg-slate-100" />
      </div>

      <div className="col-span-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pl-11 text-[11px] text-slate-500 xl:hidden">
        <span className="inline-flex items-center gap-1">
          <Building2 className="h-3 w-3" /> {employee.directorate || "-"} / {employee.department || "-"}
        </span>
        <span className="inline-flex items-center gap-1">
          <Mail className="h-3 w-3" /> {employee.email || "-"}
        </span>
        {succInfo.isSuccessor && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-purple-900 bg-purple-50 border border-purple-200 rounded px-1.5 py-0.5">
            <Compass className="h-3 w-3 text-purple-600 shrink-0" />
            Target: {succInfo.asSuccessor.map((a) => a.targetIncumbentName).join(", ")}
          </span>
        )}
        {succInfo.isIncumbent && !succInfo.isSuccessor && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5">
            <ShieldCheckIcon className="h-3 w-3 text-indigo-600 shrink-0" />
            Incumbent ({succInfo.asIncumbent?.successorCount} suksesor)
          </span>
        )}
        <StatusBadge complete={employee.aspirationCompleted} completeLabel="Aspiration" incompleteLabel="Aspiration (-)" />
        <StatusBadge complete={reviewCount === 3} completeLabel="Review (3/3)" incompleteLabel={`Review (${reviewCount}/3)`} />
      </div>

      <span className="row-start-1 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-400 transition-all group-hover:border-primary group-hover:bg-primary group-hover:text-slate-950 xl:col-start-8 xl:row-auto">
        <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}

function MonitoringCard({
  icon: Icon,
  label,
  value,
  total,
  description,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  total: number;
  description: string;
  tone: "slate" | "blue" | "emerald" | "amber";
}) {
  const percentage = total ? Math.round(value / total * 100) : 0;
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    blue: "bg-blue-50 text-blue-700",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
  };

  return (
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{value}<span className="ml-1 text-sm font-medium text-slate-400">/{total}</span></p>
          </div>
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}><Icon className="h-5 w-5" /></span>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Progress value={percentage} className="h-1.5 flex-1 bg-slate-100" />
          <span className="text-xs font-semibold text-slate-600">{percentage}%</span>
        </div>
        <p className="mt-2 text-xs leading-5 text-slate-500">{description}</p>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ complete, completeLabel, incompleteLabel }: { complete: boolean; completeLabel: string; incompleteLabel: string }) {
  return (
    <span className={complete
      ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
      : "inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700"}
    >
      {complete ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ClipboardCheck className="h-3.5 w-3.5" />}
      {complete ? completeLabel : incompleteLabel}
    </span>
  );
}

function isReviewComplete(employee: EmployeeDirectoryItem) {
  return employee.strengthCompleted && employee.weaknessCompleted && employee.commentCompleted;
}

function mark(complete: boolean) {
  return complete ? "✓" : "–";
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <Card className="border-dashed border-slate-300 bg-white">
      <CardContent className="flex min-h-72 flex-col items-center justify-center px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary"><UsersRound className="h-7 w-7" /></div>
        <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      </CardContent>
    </Card>
  );
}
