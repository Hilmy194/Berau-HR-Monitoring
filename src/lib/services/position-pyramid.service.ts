import { prisma } from "@/lib/prisma";
import { resolveCareerLayerRank } from "@/lib/services/career-options-sync.service";
import { getConfirmedSoRecords } from "@/lib/services/bc-org-override";

export interface HierarchyEmployeeRecord {
  personnelNumber: string;
  positionName: string;
  layer: string | null;
  psLevel: string | null;
  businessUnit: string;
  direktorat: string;
  divisi: string;
  department: string;
  personnelArea: string;
  tierRank: number;
}

export interface HierarchyTierMeta {
  rank: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const HIERARCHY_TIERS: HierarchyTierMeta[] = [
  { rank: 8, label: "BU / SU Head", shortLabel: "BU / SU Head", description: "Eksekutif puncak, Director, Chief & Kepala Unit Bisnis" },
  { rank: 7, label: "Division Head", shortLabel: "Division Head", description: "General Manager, Division Head & Master Expert" },
  { rank: 6, label: "Senior Manager", shortLabel: "Senior Manager", description: "Senior Manager & Sub Division Head" },
  { rank: 5, label: "Department Head", shortLabel: "Department Head", description: "Department Head, Manager & Expert" },
  { rank: 4, label: "Section Head", shortLabel: "Section Head", description: "Superintendent, Section Head & Sr. Specialist" },
  { rank: 3, label: "Team Leader", shortLabel: "Team Leader", description: "Supervisor, Team Leader, Foreman & Specialist" },
  { rank: 2, label: "Officer", shortLabel: "Officer", description: "Officer, Engineer, Analyst, Geologist & Planner" },
  { rank: 1, label: "Staff", shortLabel: "Staff", description: "Staff, Operator, Driver, Technician & Crew" },
  { rank: 0, label: "Lainnya", shortLabel: "Lainnya", description: "Posisi belum terpetakan ke layer standar" },
];

type RawPyramidRow = {
  personnel_number: string;
  position_name: string | null;
  layer: string | null;
  ps_level: string | null;
  business_unit: string | null;
  company: string | null;
  direktorat: string | null;
  divisi: string | null;
  department: string | null;
  personnel_area: string | null;
};

function clean(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed && trimmed !== "-" ? trimmed : "";
}

export async function getPositionHierarchyPyramidData() {
  const rows = await prisma.$queryRawUnsafe<RawPyramidRow[]>(`
    WITH latest_period AS (
      SELECT MAX(data_period) AS max_period FROM bq_raw.p_emps
    )
    SELECT
      btrim(personnel_number) AS personnel_number,
      (array_agg(position_name ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(position_name), '') IS NOT NULL))[1] AS position_name,
      (array_agg(layer ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(layer), '') IS NOT NULL))[1] AS layer,
      (array_agg(ps_level ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(ps_level), '') IS NOT NULL))[1] AS ps_level,
      (array_agg(business_unit ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(business_unit), '') IS NOT NULL))[1] AS business_unit,
      (array_agg(company ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(company), '') IS NOT NULL))[1] AS company,
      (array_agg(direktorat ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(direktorat), '') IS NOT NULL))[1] AS direktorat,
      (array_agg(divisi ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(divisi), '') IS NOT NULL))[1] AS divisi,
      (array_agg(department ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(department), '') IS NOT NULL))[1] AS department,
      (array_agg(personnel_area ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(personnel_area), '') IS NOT NULL))[1] AS personnel_area
    FROM bq_raw.p_emps
    WHERE personnel_number IS NOT NULL
      AND btrim(personnel_number) <> ''
      AND data_period = (SELECT max_period FROM latest_period)
    GROUP BY btrim(personnel_number)
  `);

  const records: HierarchyEmployeeRecord[] = rows.map((row) => {
    const positionName = clean(row.position_name) || "Belum Ada Posisi";
    const layer = clean(row.layer) || null;
    const psLevel = clean(row.ps_level) || null;
    const businessUnit = clean(row.business_unit) || clean(row.company) || "BERAU COAL";
    const direktorat = clean(row.direktorat) || "Lainnya";
    const divisi = clean(row.divisi) || "Lainnya";
    const department = clean(row.department) || "Lainnya";
    const personnelArea = clean(row.personnel_area) || "Lainnya";
    const tierRank = resolveCareerLayerRank(layer, psLevel, positionName);

    return {
      personnelNumber: row.personnel_number,
      positionName,
      layer,
      psLevel,
      businessUnit,
      direktorat,
      divisi,
      department,
      personnelArea,
      tierRank,
    };
  });

  const byNik = new Map<string, HierarchyEmployeeRecord>();
  for (const rec of records) {
    byNik.set(rec.personnelNumber, rec);
  }

  for (const r of getConfirmedSoRecords()) {
    const dirName = r.directorate || "OPERATION & HSE DIRECTORATE";
    const divName = r.division || "Lainnya";
    const deptName = r.department || r.subDivision || divName || "Lainnya";
    const buName = r.bu || "BC";
    const posLabel = r.isVacant ? `${r.position} (Vacant)` : r.position;

    const existing = r.nik ? byNik.get(r.nik) : undefined;
    if (existing) {
      existing.positionName = posLabel;
      existing.businessUnit = buName || existing.businessUnit;
      existing.direktorat = dirName;
      existing.divisi = divName;
      existing.department = deptName;
      existing.tierRank = resolveCareerLayerRank(existing.layer, existing.psLevel, r.position);
    } else {
      const added: HierarchyEmployeeRecord = {
        personnelNumber: r.nik || `VACANT-${r.row}`,
        positionName: posLabel,
        layer: null,
        psLevel: null,
        businessUnit: buName,
        direktorat: dirName,
        divisi: divName,
        department: deptName,
        personnelArea: "Lainnya",
        tierRank: resolveCareerLayerRank(null, null, r.position),
      };
      records.push(added);
      if (r.nik) byNik.set(r.nik, added);
    }
  }

  const businessUnits = Array.from(new Set(records.map((r) => r.businessUnit))).sort();
  const directorates = Array.from(new Set(records.map((r) => r.direktorat))).sort();

  return {
    records,
    businessUnits,
    directorates,
    tiers: HIERARCHY_TIERS,
  };
}
