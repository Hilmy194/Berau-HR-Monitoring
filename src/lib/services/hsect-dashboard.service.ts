import { prisma } from "@/lib/prisma";

type RawHsectEmployeeRow = {
  personnel_number: string;
  employee_name: string | null;
  position_name: string | null;
  business_unit: string | null;
  company: string | null;
  direktorat: string | null;
  divisi: string | null;
  department: string | null;
  sid: string | null;
  mcu_status: string | null;
  mcu_description: string | null;
  simper_status: string | null;
  simper_summary: string | null;
  last_synced_at: Date | null;
  doc_count: number;
  expired_doc_count: number;
  expiring_soon_doc_count: number;
};

type RawSyncRun = {
  status: string;
  started_at: Date;
  completed_at: Date | null;
  rows_read: number | null;
  rows_inserted: number | null;
  rows_updated: number | null;
};

export interface HsectDashboardEmployeeRow {
  id: string;
  nik: string;
  name: string;
  position: string;
  businessUnit: string;
  directorate: string;
  division: string;
  department: string;
  sid: string | null;
  hasSid: boolean;
  mcuStatus: string;
  mcuDescription: string | null;
  hasMcu: boolean;
  simperStatus: string;
  simperSummary: string | null;
  hasSimper: boolean;
  docCount: number;
  expiredDocCount: number;
  expiringSoonDocCount: number;
  lastSyncedAt: string | null;
}

function clean(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed && trimmed !== "-" ? trimmed : "";
}

function isPositiveStatus(value: string | null | undefined): boolean {
  const v = clean(value).toLowerCase();
  if (!v) return false;
  if (
    v === "belum" ||
    v === "belum ada" ||
    v === "belum terdata" ||
    v === "tidak ada" ||
    v === "tidak punya" ||
    v === "none" ||
    v === "n/a" ||
    v === "null"
  ) {
    return false;
  }
  return true;
}

export async function getHsectDashboardData() {
  const [rows, syncRuns] = await Promise.all([
    prisma.$queryRawUnsafe<RawHsectEmployeeRow[]>(`
      WITH latest_period AS (
        SELECT MAX(data_period) AS max_period FROM bq_raw.p_emps
      ),
      latest_emps AS (
        SELECT
          btrim(personnel_number) AS personnel_number,
          (array_agg(employee_name ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(employee_name), '') IS NOT NULL))[1] AS employee_name,
          (array_agg(position_name ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(position_name), '') IS NOT NULL))[1] AS position_name,
          (array_agg(business_unit ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(business_unit), '') IS NOT NULL))[1] AS business_unit,
          (array_agg(company ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(company), '') IS NOT NULL))[1] AS company,
          (array_agg(direktorat ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(direktorat), '') IS NOT NULL))[1] AS direktorat,
          (array_agg(divisi ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(divisi), '') IS NOT NULL))[1] AS divisi,
          (array_agg(department ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(department), '') IS NOT NULL))[1] AS department
        FROM bq_raw.p_emps
        WHERE personnel_number IS NOT NULL
          AND btrim(personnel_number) <> ''
          AND data_period = (SELECT max_period FROM latest_period)
        GROUP BY btrim(personnel_number)
      ),
      doc_stats AS (
        SELECT
          employee_id,
          COUNT(*)::int AS doc_count,
          COUNT(*) FILTER (WHERE expires_at IS NOT NULL AND expires_at < CURRENT_DATE)::int AS expired_doc_count,
          COUNT(*) FILTER (WHERE expires_at IS NOT NULL AND expires_at >= CURRENT_DATE AND expires_at <= CURRENT_DATE + INTERVAL '60 days')::int AS expiring_soon_doc_count
        FROM hr_hsect_document_records
        GROUP BY employee_id
      )
      SELECT
        e.personnel_number,
        e.employee_name,
        e.position_name,
        e.business_unit,
        e.company,
        e.direktorat,
        e.divisi,
        e.department,
        h.sid,
        h.mcu_status,
        h.mcu_description,
        h.simper_status,
        h.simper_summary,
        h.last_synced_at,
        COALESCE(ds.doc_count, 0)::int AS doc_count,
        COALESCE(ds.expired_doc_count, 0)::int AS expired_doc_count,
        COALESCE(ds.expiring_soon_doc_count, 0)::int AS expiring_soon_doc_count
      FROM latest_emps e
      LEFT JOIN hr_employee_profiles hp ON hp.personnel_number = e.personnel_number
      LEFT JOIN hr_hsect_employee_links h ON h.employee_id = hp.id
      LEFT JOIN doc_stats ds ON ds.employee_id = hp.id
      ORDER BY e.employee_name NULLS LAST, e.personnel_number
    `),
    prisma.$queryRawUnsafe<RawSyncRun[]>(`
      SELECT status, started_at, completed_at, rows_read, rows_inserted, rows_updated
      FROM hr_integration_sync_runs
      WHERE source_name = 'HSECT'
      ORDER BY started_at DESC
      LIMIT 1
    `).catch(() => [] as RawSyncRun[]),
  ]);

  const employees: HsectDashboardEmployeeRow[] = rows.map((row) => {
    const sid = clean(row.sid) || null;
    const mcuRaw = clean(row.mcu_status);
    const mcuDesc = clean(row.mcu_description) || null;
    const simperRaw = clean(row.simper_status);
    const simperSum = clean(row.simper_summary) || null;

    const hasSid = Boolean(sid);
    const hasMcu = isPositiveStatus(mcuRaw) || isPositiveStatus(mcuDesc);
    const hasSimper = isPositiveStatus(simperRaw) || isPositiveStatus(simperSum);

    return {
      id: row.personnel_number,
      nik: row.personnel_number,
      name: clean(row.employee_name) || row.personnel_number,
      position: clean(row.position_name) || "-",
      businessUnit: clean(row.business_unit) || clean(row.company) || "BERAU COAL",
      directorate: clean(row.direktorat) || "-",
      division: clean(row.divisi) || "-",
      department: clean(row.department) || "-",
      sid,
      hasSid,
      mcuStatus: mcuRaw || "Belum Terdata",
      mcuDescription: mcuDesc,
      hasMcu,
      simperStatus: simperRaw || "Belum Terdata",
      simperSummary: simperSum,
      hasSimper,
      docCount: row.doc_count ?? 0,
      expiredDocCount: row.expired_doc_count ?? 0,
      expiringSoonDocCount: row.expiring_soon_doc_count ?? 0,
      lastSyncedAt: row.last_synced_at?.toISOString() ?? null,
    };
  });

  const mcuDistributionMap = new Map<string, number>();
  const simperDistributionMap = new Map<string, number>();

  for (const emp of employees) {
    mcuDistributionMap.set(emp.mcuStatus, (mcuDistributionMap.get(emp.mcuStatus) ?? 0) + 1);
    simperDistributionMap.set(emp.simperStatus, (simperDistributionMap.get(emp.simperStatus) ?? 0) + 1);
  }

  const total = employees.length;
  const sidCount = employees.filter((e) => e.hasSid).length;
  const mcuCount = employees.filter((e) => e.hasMcu).length;
  const simperCount = employees.filter((e) => e.hasSimper).length;
  const completeAllCount = employees.filter((e) => e.hasSid && e.hasMcu && e.hasSimper).length;
  const expiredDocEmployees = employees.filter((e) => e.expiredDocCount > 0).length;

  const latestSync = syncRuns[0] ?? null;

  return {
    summary: {
      totalEmployees: total,
      sidCount,
      sidMissingCount: total - sidCount,
      mcuCount,
      mcuMissingCount: total - mcuCount,
      simperCount,
      simperMissingCount: total - simperCount,
      completeAllCount,
      expiredDocEmployees,
      lastSyncAt: (latestSync?.completed_at ?? latestSync?.started_at)?.toISOString() ?? null,
      lastSyncStatus: latestSync?.status ?? null,
    },
    mcuDistribution: Array.from(mcuDistributionMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    simperDistribution: Array.from(simperDistributionMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    employees,
    businessUnits: Array.from(new Set(employees.map((e) => e.businessUnit).filter(Boolean))).sort(),
    directorates: Array.from(new Set(employees.map((e) => e.directorate).filter((d) => d && d !== "-"))).sort(),
    mcuStatusOptions: Array.from(mcuDistributionMap.keys()).sort(),
    simperStatusOptions: Array.from(simperDistributionMap.keys()).sort(),
  };
}
