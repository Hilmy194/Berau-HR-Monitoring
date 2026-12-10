import { Award, CheckCircle2, GraduationCap, Users } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ModuleHero, TableShell, EmptyState } from "@/components/admin/hr-module-ui";
import { CascadingFilterBar } from "@/components/admin/cascading-filter-bar";
import { getDevelopmentProgramPageData } from "@/lib/services/hr-modules.service";
import { formatDate } from "@/lib/utils";
import { isTalentRetentionName } from "@/lib/data/talent-retention-list";
import { getSession } from "@/lib/session";
import { isSuperAdmin } from "@/lib/roles";
import {
  getLeaderSubordinateScope,
  isSubordinateEmployee,
} from "@/lib/services/leader-scope.service";

export const metadata = { title: "Development Program - Harmoni" };

function getRatingBadge(rating?: string | null) {
  if (!rating) return <span className="text-slate-400">-</span>;
  const normalized = rating.toUpperCase();
  if (normalized.includes("HIGH") || normalized.includes("EXCELLENT") || normalized.includes("PASS") || normalized.includes("LULUS")) {
    return (
      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-medium whitespace-nowrap">
        {rating}
      </Badge>
    );
  }
  if (normalized.includes("SATISFACTORY") || normalized.includes("GOOD") || normalized.includes("BAIK")) {
    return (
      <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] font-medium whitespace-nowrap">
        {rating}
      </Badge>
    );
  }
  if (normalized.includes("REVISE") || normalized.includes("EXTEND") || normalized.includes("DEVELOP")) {
    return (
      <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] font-medium whitespace-nowrap">
        {rating}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 text-[10px] font-medium whitespace-nowrap">
      {rating}
    </Badge>
  );
}

export default async function DevelopmentProgramPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [filters, session] = await Promise.all([
    searchParams,
    getSession(),
  ]);
  const isSuper = isSuperAdmin(session?.user?.role);
  const [{ rows: rawRows, options }, leaderScope] = await Promise.all([
    getDevelopmentProgramPageData(filters),
    session?.user ? getLeaderSubordinateScope(session.user) : Promise.resolve(null),
  ]);
  const rows =
    leaderScope?.isLeaderScoped
      ? rawRows.filter((r) =>
          isSubordinateEmployee(leaderScope, {
            name: r.employeeName,
          })
        )
      : rawRows;

  // Group DP rows by employee so 1 employee = 1 row (with stacked DP history on the right)
  const groupedMap = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = row.profileId || row.employeeName.trim().toLowerCase();
    const list = groupedMap.get(key) ?? [];
    list.push(row);
    groupedMap.set(key, list);
  }
  const groupedEmployees = Array.from(groupedMap.values()).map((items) => {
    const sorted = [...items].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    return {
      lead: sorted[0],
      items: sorted,
    };
  });

  // Compute quick summary stats
  const uniqueEmployees = groupedEmployees.length;
  const uniquePrograms = new Set(rows.map((r) => r.programName)).size;
  const scores = rows.map((r) => r.finalScore).filter((s): s is number => typeof s === "number" && !isNaN(s));
  const avgScore = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : "-";

  return (
    <div className="space-y-5">
      <ModuleHero
        eyebrow="Talent Management"
        title="Development Program"
        description="Rekam jejak program pengembangan karyawan (BigQuery p_dp_history), mencakup batch, tahun pelaksanaan, hasil evaluasi, masa kerja, dan tahun bergabung."
        icon={GraduationCap}
      />

      {/* Summary KPI Mini Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Total Catatan DP</span>
            <Award className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">{rows.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Karyawan Terdaftar</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">{uniqueEmployees} orang</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Program Unik</span>
            <GraduationCap className="h-4 w-4 text-purple-600" />
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">{uniquePrograms} program</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Rata-rata Skor</span>
            <CheckCircle2 className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">{avgScore}</div>
        </div>
      </div>

      {/* Historical BigQuery Employee Participation & Evaluation */}
      <div className="space-y-4">
        <div>
          <h4 className="text-base font-bold text-slate-900 tracking-tight">
            Riwayat Partisipasi &amp; Evaluasi Karyawan (BigQuery p_dp_history)
          </h4>
          <p className="text-xs text-slate-500">
            Daftar catatan partisipasi individual karyawan pada program pengembangan sebelumnya, hasil evaluasi, dan masa jabatan.
          </p>
        </div>

        {/* Cascading Filter Bar with Join Year, DP Year & Talent */}
        <CascadingFilterBar
          q={filters.q}
          selectedBusinessUnit={filters.businessUnit ?? filters.bu}
          selectedDirectorate={filters.directorate}
          businessUnits={(options as { businessUnits?: string[] }).businessUnits}
          selectedDivision={filters.division}
          selectedDepartment={filters.department}
          selectedJoinYear={filters.joinYear}
          selectedDpYear={filters.dpYear}
          selectedTalent={filters.talent}
          showJoinYear={true}
          showDpYear={true}
          showTalent={isSuper}
          joinYears={(options as any).joinYears ?? []}
          dpYears={(options as any).dpYears ?? []}
          qPlaceholder="Cari nama karyawan, jabatan, atau program..."
          orgOptions={options.orgOptions}
          resetHref="/talent/development-program"
        />

        {/* Compact High-Density Table */}
        <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
          <span>
            Menampilkan <strong>{groupedEmployees.length}</strong> karyawan ({rows.length} catatan program pengembangan)
          </span>
          <span className="text-[11px] text-slate-400">1 baris per karyawan · riwayat multi-DP tersusun ke bawah</span>
        </div>

        {groupedEmployees.length === 0 ? (
          <EmptyState message="Tidak ada data program pengembangan yang cocok dengan filter yang dipilih." />
        ) : (
          <TableShell>
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 w-10 text-center text-slate-400">No</th>
                  <th className="px-3 py-2.5">Karyawan</th>
                  <th className="px-3 py-2.5 text-center">Tahun Join</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Promosi Terakhir</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Masa di Posisi</th>
                  <th className="px-3 py-2.5 border-l border-slate-200/80">Posisi saat DP</th>
                  <th className="px-3 py-2.5">Departemen &amp; Divisi saat DP</th>
                  <th className="px-3 py-2.5">Program &amp; Batch</th>
                  <th className="px-3 py-2.5 text-center">Tahun DP</th>
                  <th className="px-3 py-2.5 text-center">Hasil &amp; Skor</th>
                </tr>
              </thead>
              <tbody className="bg-white">
                {groupedEmployees.map(({ lead, items }, groupIndex) =>
                  items.map((row, subIndex) => {
                    const isFirst = subIndex === 0;
                    const isLast = subIndex === items.length - 1;
                    return (
                      <tr
                        key={`${lead.profileId}-${row.programName}-${row.year ?? "no-year"}-${row.programBatch ?? "no-batch"}-${subIndex}`}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          isLast ? "border-b border-slate-200" : "border-b border-slate-100"
                        }`}
                      >
                        {isFirst && (
                          <>
                            {/* No */}
                            <td
                              rowSpan={items.length}
                              className="px-3 py-2.5 text-center align-top text-slate-400 font-mono text-[11px] border-b border-slate-200"
                            >
                              {groupIndex + 1}
                            </td>

                            {/* Employee & Current Position */}
                            <td
                              rowSpan={items.length}
                              className="px-3 py-2.5 align-top border-b border-slate-200"
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Link
                                  href={`/admin/employee-management/${lead.profileId}`}
                                  className="font-semibold text-slate-900 hover:text-emerald-700 hover:underline"
                                >
                                  {lead.employeeName}
                                </Link>
                                {items.length > 1 && (
                                  <span className="rounded-full bg-purple-50 border border-purple-200 px-1.5 py-0 text-[9.5px] font-bold text-purple-700">
                                    {items.length} DP
                                  </span>
                                )}
                                {isSuper && isTalentRetentionName(lead.employeeName) && (
                                  <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300 text-[9px] font-bold px-1.5 py-0">
                                    👑 Talent
                                  </Badge>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 line-clamp-1" title={lead.currentPosition}>
                                Saat ini: {lead.currentPosition}
                              </div>
                              <div className="text-[10px] text-slate-400 line-clamp-1" title={`${lead.department} · ${lead.division}`}>
                                {lead.department}
                              </div>
                            </td>

                            {/* Join Year */}
                            <td
                              rowSpan={items.length}
                              className="px-3 py-2.5 text-center align-top whitespace-nowrap font-mono text-[11px] text-slate-700 border-b border-slate-200"
                            >
                              {lead.joinYear ? (
                                <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700 font-medium">
                                  {lead.joinYear}
                                </span>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>

                            {/* Last Promotion Date */}
                            <td
                              rowSpan={items.length}
                              className="px-3 py-2.5 text-right align-top whitespace-nowrap text-[11px] text-slate-600 border-b border-slate-200"
                            >
                              {formatDate(lead.lastPromotionDate)}
                            </td>

                            {/* Time in Current Position */}
                            <td
                              rowSpan={items.length}
                              className="px-3 py-2.5 text-right align-top whitespace-nowrap text-[11px] font-medium text-slate-700 border-b border-slate-200"
                            >
                              {lead.timeInCurrentPosition ?? "-"}
                            </td>
                          </>
                        )}

                        {/* Position & Department/Division AT THE TIME of this DP (per row) */}
                        <td className="px-3 py-2.5 border-l border-slate-200/80 align-top">
                          <div className="font-medium text-slate-800 line-clamp-2" title={row.positionAtDp}>
                            {row.positionAtDp}
                          </div>
                          {row.positionAtDp !== row.currentPosition && (
                            <span className="mt-0.5 inline-block rounded bg-amber-50 border border-amber-200 px-1.5 py-0 text-[9.5px] font-semibold text-amber-700">
                              Berbeda dari posisi saat ini
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <div className="font-medium text-slate-800 line-clamp-1" title={row.departmentAtDp}>
                            {row.departmentAtDp}
                          </div>
                          <div className="text-[10px] text-slate-400 line-clamp-1" title={`${row.divisionAtDp} · ${row.directorateAtDp}`}>
                            {row.divisionAtDp}
                          </div>
                        </td>

                        {/* Program & Batch (Stacked per DP) */}
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            {items.length > 1 && (
                              <span className="text-[10px] font-bold text-slate-400 font-mono">
                                #{subIndex + 1}
                              </span>
                            )}
                            <span className="font-medium text-slate-900 line-clamp-1" title={row.programName}>
                              {row.programName}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {row.programBatch ? (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                                Batch {row.programBatch}
                              </span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </div>
                        </td>

                        {/* Year of DP */}
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          {row.year ? (
                            <span className="inline-flex items-center rounded-md bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700 border border-purple-200">
                              {row.year}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>

                        {/* Score & Rating */}
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          <div className="flex flex-col items-center gap-0.5">
                            {row.finalScore !== null && row.finalScore !== undefined ? (
                              <span className="font-bold text-slate-900 text-xs">
                                {row.finalScore}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[11px]">-</span>
                            )}
                            {getRatingBadge(row.finalRating)}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </TableShell>
        )}
        </div>
      </div>
    </div>
  );
}
