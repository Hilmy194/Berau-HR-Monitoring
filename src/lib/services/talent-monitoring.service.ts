import { prisma } from "@/lib/prisma";
import { listEmployeeDirectory, type EmployeeDirectoryItem } from "@/lib/services/employee-directory.service";
import { ALL_TALENT_RETENTION, normalizeName, type TalentRetentionItem } from "@/lib/data/talent-retention-list";

export interface TalentTierHistoryEntry {
  year: number;
  tier: string;
  notes?: string | null;
}

export interface TalentMonitoringEmployeeItem extends EmployeeDirectoryItem {
  talentKey: string;
  retentionNo: number;
  uniqueKey: string;
  supervisor?: string;
  currentTier: string;
  currentTierYear: number;
  tierHistory: TalentTierHistoryEntry[];
}

type RawTierHistoryRow = {
  talent_key: string;
  retention_no: number | null;
  personnel_number: string | null;
  employee_name: string;
  normalized_name: string;
  year: number;
  tier: string;
  golongan: string | null;
  title: string | null;
  directorate: string | null;
  division: string | null;
  department: string | null;
  supervisor: string | null;
  notes: string | null;
};

let tableEnsured = false;

async function ensureTierHistoryTable() {
  if (tableEnsured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS public.talent_retention_tier_history (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      talent_key TEXT NOT NULL,
      retention_no INTEGER,
      personnel_number TEXT,
      employee_name TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      year INTEGER NOT NULL,
      tier TEXT NOT NULL,
      golongan TEXT,
      title TEXT,
      directorate TEXT,
      division TEXT,
      department TEXT,
      supervisor TEXT,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT talent_retention_tier_history_talent_key_year_key UNIQUE (talent_key, year)
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS talent_retention_tier_history_year_idx ON public.talent_retention_tier_history (year)
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS talent_retention_tier_history_tier_idx ON public.talent_retention_tier_history (tier)
  `);
  tableEnsured = true;
}

function matchDirectoryEmployee(
  retention: TalentRetentionItem,
  directoryByNormName: Map<string, EmployeeDirectoryItem[]>,
  directoryByNik?: Map<string, EmployeeDirectoryItem>
): EmployeeDirectoryItem | undefined {
  if (retention.nik && directoryByNik) {
    const byNik = directoryByNik.get(retention.nik.trim());
    if (byNik) return byNik;
  }

  const normRetentionName = normalizeName(retention.name);
  let candidates = directoryByNormName.get(normRetentionName) ?? [];

  if (candidates.length === 0) {
    for (const [normKey, list] of directoryByNormName.entries()) {
      if (normKey.includes(normRetentionName) || normRetentionName.includes(normKey)) {
        candidates = candidates.concat(list);
      }
    }
  }

  if (candidates.length <= 1) return candidates[0];

  const normTitle = normalizeName(retention.title);
  const exactTitleMatch = candidates.find((c) => {
    const pos = normalizeName(c.position || "");
    return pos && (pos.includes(normTitle) || normTitle.includes(pos));
  });
  return exactTitleMatch ?? candidates[0];
}

function buildTalentKey(
  retention: TalentRetentionItem,
  matchedEmp?: EmployeeDirectoryItem,
  isDuplicateName = false
): string {
  const nik = matchedEmp?.nik && matchedEmp.nik !== "-" ? matchedEmp.nik : retention.nik;
  if (nik && nik !== "-") {
    return `nik:${nik}`;
  }
  const normName = normalizeName(retention.name);
  return isDuplicateName ? `name:${normName}:${retention.tier}:${retention.no}` : `name:${normName}`;
}

function formatTierLabel(rawTier: string): string {
  const cleaned = rawTier.trim();
  if (/^[123]$/.test(cleaned)) return `Tier ${cleaned}`;
  if (/^tier\s*[123]$/i.test(cleaned)) {
    const num = cleaned.match(/[123]/)?.[0] ?? cleaned;
    return `Tier ${num}`;
  }
  return cleaned;
}

async function ensure2026Seeded(
  directoryByNormName: Map<string, EmployeeDirectoryItem[]>,
  duplicateNormNames: Set<string>,
  directoryByNik?: Map<string, EmployeeDirectoryItem>
) {
  await ensureTierHistoryTable();

  const validTalentKeys = new Set<string>();

  for (const item of ALL_TALENT_RETENTION) {
    const normName = normalizeName(item.name);
    const matched = matchDirectoryEmployee(item, directoryByNormName, directoryByNik);
    const talentKey = buildTalentKey(item, matched, duplicateNormNames.has(normName));
    validTalentKeys.add(talentKey);

    await prisma.$executeRawUnsafe(
      `
      INSERT INTO public.talent_retention_tier_history (
        talent_key, retention_no, personnel_number, employee_name, normalized_name,
        year, tier, golongan, title, directorate, division, department, supervisor, notes
      ) VALUES ($1, $2, $3, $4, $5, 2026, $6, $7, $8, $9, $10, $11, $12, $13)
      ON CONFLICT (talent_key, year) DO UPDATE SET
        retention_no = EXCLUDED.retention_no,
        tier = EXCLUDED.tier,
        golongan = EXCLUDED.golongan,
        title = EXCLUDED.title,
        personnel_number = COALESCE(EXCLUDED.personnel_number, talent_retention_tier_history.personnel_number),
        directorate = COALESCE(NULLIF(EXCLUDED.directorate, ''), talent_retention_tier_history.directorate),
        division = COALESCE(NULLIF(EXCLUDED.division, ''), talent_retention_tier_history.division),
        department = COALESCE(NULLIF(EXCLUDED.department, ''), talent_retention_tier_history.department),
        supervisor = COALESCE(NULLIF(EXCLUDED.supervisor, ''), talent_retention_tier_history.supervisor)
      `,
      talentKey,
      item.no,
      item.nik ?? matched?.nik ?? null,
      item.name,
      normName,
      item.tier,
      item.golongan,
      item.title,
      item.directorate,
      item.division,
      item.department,
      item.supervisor,
      "Baseline Talent Retention 2026"
    );
  }

  // Prune any legacy 2026 baseline records that are no longer part of ALL_TALENT_RETENTION
  if (validTalentKeys.size > 0) {
    const keyArray = Array.from(validTalentKeys);
    await prisma.$executeRawUnsafe(
      `DELETE FROM public.talent_retention_tier_history WHERE year = 2026 AND notes = 'Baseline Talent Retention 2026' AND NOT (talent_key = ANY($1::text[]))`,
      keyArray
    );
  }
}

/**
 * Automatically checks BigQuery landing tables (bq_raw.p_talent_profile / bq_raw.p_emps)
 * for any tier/retention_tier column. Whenever BigQuery provides tier data for a year
 * (e.g. 2026, 2027, etc.), it automatically upserts into public.talent_retention_tier_history
 * without overwriting historical records from previous years.
 */
async function syncTierHistoryFromBigQuery() {
  await ensureTierHistoryTable();

  const candidateCols = await prisma.$queryRawUnsafe<Array<{ table_name: string; column_name: string }>>(`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'bq_raw'
      AND table_name IN ('p_talent_profile', 'p_emps')
      AND (column_name ILIKE '%tier%' OR column_name ILIKE '%retention_tier%')
    ORDER BY CASE WHEN table_name = 'p_talent_profile' THEN 0 ELSE 1 END, column_name
  `);

  if (candidateCols.length === 0) return;

  const col = candidateCols[0];
  const safeCol = `"${col.column_name.replace(/"/g, '""')}"`;

  if (col.table_name === "p_talent_profile") {
    const bqRows = await prisma.$queryRawUnsafe<
      Array<{
        personnel_number: string;
        employee_name: string | null;
        year: number;
        raw_tier: string;
      }>
    >(`
      SELECT DISTINCT ON (btrim(personnel_number), talent_year)
        btrim(personnel_number) AS personnel_number,
        btrim(employee_name) AS employee_name,
        talent_year::int AS year,
        btrim(${safeCol}::text) AS raw_tier
      FROM bq_raw.p_talent_profile
      WHERE personnel_number IS NOT NULL
        AND btrim(personnel_number) <> ''
        AND talent_year IS NOT NULL
        AND talent_year >= 2026
        AND ${safeCol} IS NOT NULL
        AND btrim(${safeCol}::text) NOT IN ('', '-', 'null', 'NULL')
      ORDER BY btrim(personnel_number), talent_year DESC
    `);

    for (const row of bqRows) {
      const empName = row.employee_name || row.personnel_number;
      const tier = formatTierLabel(row.raw_tier);
      const talentKey = `nik:${row.personnel_number}`;
      const normName = normalizeName(empName);
      await prisma.$executeRawUnsafe(
        `
        INSERT INTO public.talent_retention_tier_history (
          talent_key, personnel_number, employee_name, normalized_name,
          year, tier, notes, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, now())
        ON CONFLICT (talent_key, year)
        DO UPDATE SET
          tier = EXCLUDED.tier,
          notes = EXCLUDED.notes,
          updated_at = now()
        `,
        talentKey,
        row.personnel_number,
        empName,
        normName,
        row.year,
        tier,
        `Sync otomatis dari BigQuery (p_talent_profile.${col.column_name})`
      );
    }
  } else if (col.table_name === "p_emps") {
    const bqRows = await prisma.$queryRawUnsafe<
      Array<{
        personnel_number: string;
        employee_name: string | null;
        year: number;
        raw_tier: string;
      }>
    >(`
      SELECT DISTINCT ON (btrim(personnel_number), EXTRACT(YEAR FROM data_period))
        btrim(personnel_number) AS personnel_number,
        btrim(employee_name) AS employee_name,
        EXTRACT(YEAR FROM data_period)::int AS year,
        btrim(${safeCol}::text) AS raw_tier
      FROM bq_raw.p_emps
      WHERE personnel_number IS NOT NULL
        AND btrim(personnel_number) <> ''
        AND data_period IS NOT NULL
        AND EXTRACT(YEAR FROM data_period) >= 2026
        AND ${safeCol} IS NOT NULL
        AND btrim(${safeCol}::text) NOT IN ('', '-', 'null', 'NULL')
      ORDER BY btrim(personnel_number), EXTRACT(YEAR FROM data_period) DESC, data_period DESC
    `);

    for (const row of bqRows) {
      const empName = row.employee_name || row.personnel_number;
      const tier = formatTierLabel(row.raw_tier);
      const talentKey = `nik:${row.personnel_number}`;
      const normName = normalizeName(empName);
      await prisma.$executeRawUnsafe(
        `
        INSERT INTO public.talent_retention_tier_history (
          talent_key, personnel_number, employee_name, normalized_name,
          year, tier, notes, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, now())
        ON CONFLICT (talent_key, year)
        DO UPDATE SET
          tier = EXCLUDED.tier,
          notes = EXCLUDED.notes,
          updated_at = now()
        `,
        talentKey,
        row.personnel_number,
        empName,
        normName,
        row.year,
        tier,
        `Sync otomatis dari BigQuery (p_emps.${col.column_name})`
      );
    }
  }
}

export async function listTalentMonitoringEmployees(): Promise<TalentMonitoringEmployeeItem[]> {
  const directory = await listEmployeeDirectory();

  const directoryByNormName = new Map<string, EmployeeDirectoryItem[]>();
  const directoryByNik = new Map<string, EmployeeDirectoryItem>();
  for (const emp of directory) {
    if (emp.nik && emp.nik !== "-") {
      directoryByNik.set(emp.nik.trim(), emp);
    }
    if (emp.name) {
      const k = normalizeName(emp.name);
      const list = directoryByNormName.get(k) ?? [];
      list.push(emp);
      directoryByNormName.set(k, list);
    }
  }

  const nameCounts = new Map<string, number>();
  for (const r of ALL_TALENT_RETENTION) {
    const k = normalizeName(r.name);
    nameCounts.set(k, (nameCounts.get(k) ?? 0) + 1);
  }
  const duplicateNormNames = new Set(
    Array.from(nameCounts.entries())
      .filter(([, count]) => count > 1)
      .map(([name]) => name)
  );

  await ensure2026Seeded(directoryByNormName, duplicateNormNames, directoryByNik);
  await syncTierHistoryFromBigQuery();

  const historyRows = await prisma.$queryRawUnsafe<RawTierHistoryRow[]>(`
    SELECT
      talent_key, retention_no, personnel_number, employee_name, normalized_name,
      year, tier, golongan, title, directorate, division, department, supervisor, notes
    FROM public.talent_retention_tier_history
    ORDER BY year DESC, retention_no ASC NULLS LAST, employee_name ASC
  `);

  const historyByTalentKey = new Map<string, RawTierHistoryRow[]>();
  for (const row of historyRows) {
    const list = historyByTalentKey.get(row.talent_key) ?? [];
    list.push(row);
    historyByTalentKey.set(row.talent_key, list);
  }

  const results: TalentMonitoringEmployeeItem[] = [];
  const processedKeys = new Set<string>();

  for (const retention of ALL_TALENT_RETENTION) {
    const normRetentionName = normalizeName(retention.name);
    const matchedEmp = matchDirectoryEmployee(retention, directoryByNormName, directoryByNik);
    const talentKey = buildTalentKey(retention, matchedEmp, duplicateNormNames.has(normRetentionName));
    processedKeys.add(talentKey);

    const personHistoryRows = historyByTalentKey.get(talentKey) ?? [];
    const tierHistory: TalentTierHistoryEntry[] = personHistoryRows.length
      ? personHistoryRows.map((h) => ({ year: h.year, tier: h.tier, notes: h.notes }))
      : [{ year: 2026, tier: retention.tier, notes: "Baseline Talent Retention 2026" }];

    const currentTier = tierHistory[0]?.tier ?? retention.tier;
    const currentTierYear = tierHistory[0]?.year ?? 2026;
    const uniqueKey = `ret-${retention.tier.replace(/\s+/g, "")}-${retention.no}-${matchedEmp ? matchedEmp.id : "syn"}`;

    if (matchedEmp) {
      results.push({
        ...matchedEmp,
        talentKey,
        retentionNo: retention.no,
        uniqueKey,
        supervisor: retention.supervisor,
        position: matchedEmp.position || retention.title,
        directorate: matchedEmp.directorate || retention.directorate,
        division: matchedEmp.division || retention.division,
        department: matchedEmp.department || retention.department,
        currentTier,
        currentTierYear,
        tierHistory,
      });
    } else {
      const syntheticId = `ret-${retention.no}`;
      results.push({
        id: syntheticId,
        profileId: syntheticId,
        employeeId: syntheticId,
        name: retention.name,
        email: "",
        photoUrl: null,
        nik: "-",
        position: retention.title,
        currentPosition: retention.title,
        businessUnit: "BERAU COAL",
        directorate: retention.directorate,
        division: retention.division,
        department: retention.department,
        phone: "-",
        joinDate: null,
        lastPromotionDate: null,
        employmentStatus: "Talent Retention",
        workLocation: "",
        aspirationCompleted: false,
        strengthCompleted: false,
        weaknessCompleted: false,
        commentCompleted: false,
        isCriticalPosition: false,
        retirement55Date: null,
        isRetireSoon: false,
        talentKey,
        retentionNo: retention.no,
        uniqueKey,
        supervisor: retention.supervisor,
        currentTier,
        currentTierYear,
        tierHistory,
      });
    }
  }

  // Include any additional candidates synced from BigQuery Tier column
  let extraCounter = ALL_TALENT_RETENTION.length + 1;
  for (const [talentKey, personHistoryRows] of historyByTalentKey.entries()) {
    if (processedKeys.has(talentKey)) continue;
    const latest = personHistoryRows[0];
    if (!latest) continue;

    const normName = latest.normalized_name;
    const candidates = directoryByNormName.get(normName) ?? [];
    const matchedEmp = candidates.find((c) => c.nik === latest.personnel_number) ?? candidates[0];

    const tierHistory: TalentTierHistoryEntry[] = personHistoryRows.map((h) => ({
      year: h.year,
      tier: h.tier,
      notes: h.notes,
    }));
    const currentTier = latest.tier;
    const currentTierYear = latest.year;
    const retentionNo = latest.retention_no ?? extraCounter++;
    const uniqueKey = `ret-bq-${talentKey}`;

    if (matchedEmp) {
      results.push({
        ...matchedEmp,
        talentKey,
        retentionNo,
        uniqueKey,
        supervisor: latest.supervisor ?? undefined,
        position: matchedEmp.position || latest.title || "-",
        directorate: matchedEmp.directorate || latest.directorate || "-",
        division: matchedEmp.division || latest.division || "-",
        department: matchedEmp.department || latest.department || "-",
        currentTier,
        currentTierYear,
        tierHistory,
      });
    } else {
      const syntheticId = `ret-${retentionNo}`;
      results.push({
        id: syntheticId,
        profileId: syntheticId,
        employeeId: syntheticId,
        name: latest.employee_name,
        email: "",
        photoUrl: null,
        nik: latest.personnel_number ?? "-",
        position: latest.title ?? "-",
        currentPosition: latest.title ?? "-",
        businessUnit: "BERAU COAL",
        directorate: latest.directorate ?? "-",
        division: latest.division ?? "-",
        department: latest.department ?? "-",
        phone: "-",
        joinDate: null,
        lastPromotionDate: null,
        employmentStatus: "Talent Retention",
        workLocation: "",
        aspirationCompleted: false,
        strengthCompleted: false,
        weaknessCompleted: false,
        commentCompleted: false,
        isCriticalPosition: false,
        retirement55Date: null,
        isRetireSoon: false,
        talentKey,
        retentionNo,
        uniqueKey,
        supervisor: latest.supervisor ?? undefined,
        currentTier,
        currentTierYear,
        tierHistory,
      });
    }
  }

  return results;
}
