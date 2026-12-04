import { prisma } from "@/lib/prisma";
import { listEmployeeDirectory } from "@/lib/services/employee-directory.service";
import { evaluateMandatoryCertifications } from "@/lib/services/certification-compliance.service";

type CertProfileRow = {
  personnel_number: string;
  certification: string | null;
};

type PsLevelRow = {
  personnel_number: string;
  ps_level: string | null;
};

export interface TalentDictCertEmployeeRow {
  id: string;
  nik: string;
  name: string;
  position: string;
  businessUnit: string;
  directorate: string;
  division: string;
  department: string;
  isCriticalPosition: boolean;
  isRetireSoon: boolean;
  aspirationCompleted: boolean;
  reviewCompleted: boolean;
  overallStatus: "COMPLETE" | "WARNING";
  matchedCount: number;
  totalRequired: number;
  applicableRoles: string[];
  fulfilledCerts: string[];
  missingCerts: string[];
}

export interface MandatoryCertBreakdownItem {
  name: string;
  type: "Lisensi" | "Internal" | "Eksternal";
  requiredCount: number;
  fulfilledCount: number;
  missingCount: number;
  compliancePct: number;
}

export async function getTalentDictDashboardData() {
  const [employees, certRows, psLevelRows, requirements, approvedTrainings] = await Promise.all([
    listEmployeeDirectory(),
    prisma.$queryRawUnsafe<CertProfileRow[]>(`
      SELECT btrim(personnel_number) AS personnel_number,
        string_agg(DISTINCT certification, E'\n') FILTER (WHERE NULLIF(btrim(certification), '') IS NOT NULL AND btrim(certification) <> '-') AS certification
      FROM bq_raw.p_talent_profile
      WHERE personnel_number IS NOT NULL AND btrim(personnel_number) <> ''
      GROUP BY btrim(personnel_number)
    `).catch(() => [] as CertProfileRow[]),
    prisma.$queryRawUnsafe<PsLevelRow[]>(`
      WITH latest_period AS (
        SELECT MAX(data_period) AS max_period FROM bq_raw.p_emps
      )
      SELECT btrim(personnel_number) AS personnel_number,
        (array_agg(ps_level ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(ps_level), '') IS NOT NULL))[1] AS ps_level
      FROM bq_raw.p_emps
      WHERE personnel_number IS NOT NULL AND btrim(personnel_number) <> ''
        AND data_period = (SELECT max_period FROM latest_period)
      GROUP BY btrim(personnel_number)
    `).catch(() => [] as PsLevelRow[]),
    prisma.positionCertificationRequirement.findMany({
      orderBy: { orderIndex: "asc" },
    }).catch(() => []),
    prisma.employeeTrainingRequest.findMany({
      where: { status: "APPROVED_BY_LEADER" },
      select: { employeePersonnelNumber: true, employeeName: true, trainingTitle: true, skill: true },
    }).catch(() => []),
  ]);

  const certMap = new Map<string, string[]>();
  for (const row of certRows) {
    if (!row.certification) continue;
    const lines = row.certification
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s && s !== "-");
    if (lines.length) certMap.set(row.personnel_number, lines);
  }

  const psLevelMap = new Map<string, string>();
  for (const row of psLevelRows) {
    if (row.ps_level) psLevelMap.set(row.personnel_number, row.ps_level);
  }

  const approvedByNik = new Map<string, string[]>();
  const approvedByName = new Map<string, string[]>();
  for (const req of approvedTrainings) {
    const label = `${req.trainingTitle} (${req.skill})`;
    if (req.employeePersonnelNumber) {
      const list = approvedByNik.get(req.employeePersonnelNumber.trim()) ?? [];
      list.push(label);
      approvedByNik.set(req.employeePersonnelNumber.trim(), list);
    }
    if (req.employeeName) {
      const key = req.employeeName.trim().toLowerCase();
      const list = approvedByName.get(key) ?? [];
      list.push(label);
      approvedByName.set(key, list);
    }
  }

  const certBreakdownMap = new Map<
    string,
    { name: string; type: "Lisensi" | "Internal" | "Eksternal"; requiredCount: number; fulfilledCount: number; missingCount: number }
  >();

  const rows: TalentDictCertEmployeeRow[] = employees.map((emp) => {
    const rawCerts = certMap.get(emp.nik) ?? [];
    const trainingEvidence = [
      ...(approvedByNik.get(emp.nik) ?? []),
      ...(approvedByName.get(emp.name.trim().toLowerCase()) ?? []),
    ];
    const evidenceList = [...rawCerts, ...trainingEvidence].filter(Boolean);
    const jobLevel = psLevelMap.get(emp.nik) ?? "";

    const result = evaluateMandatoryCertifications({
      position: emp.position,
      jobLevel,
      evidenceList,
      requirements,
    });

    const fulfilledCerts: string[] = [];
    const missingCerts: string[] = [];

    for (const item of result.items) {
      if (item.status === "TERPENUHI") {
        fulfilledCerts.push(item.name);
      } else {
        missingCerts.push(item.name);
      }

      const existing = certBreakdownMap.get(item.name) ?? {
        name: item.name,
        type: item.type,
        requiredCount: 0,
        fulfilledCount: 0,
        missingCount: 0,
      };
      existing.requiredCount += 1;
      if (item.status === "TERPENUHI") {
        existing.fulfilledCount += 1;
      } else {
        existing.missingCount += 1;
      }
      certBreakdownMap.set(item.name, existing);
    }

    const reviewCompleted = emp.strengthCompleted && emp.weaknessCompleted && emp.commentCompleted;

    return {
      id: emp.id,
      nik: emp.nik,
      name: emp.name,
      position: emp.position,
      businessUnit: emp.businessUnit,
      directorate: emp.directorate,
      division: emp.division,
      department: emp.department,
      isCriticalPosition: emp.isCriticalPosition,
      isRetireSoon: emp.isRetireSoon,
      aspirationCompleted: emp.aspirationCompleted,
      reviewCompleted,
      overallStatus: result.overallStatus,
      matchedCount: result.matchedCount,
      totalRequired: result.totalRequired,
      applicableRoles: result.applicableRoles,
      fulfilledCerts,
      missingCerts,
    };
  });

  const certBreakdown: MandatoryCertBreakdownItem[] = Array.from(certBreakdownMap.values())
    .map((item) => ({
      ...item,
      compliancePct: item.requiredCount > 0 ? Math.round((item.fulfilledCount / item.requiredCount) * 100) : 0,
    }))
    .sort((a, b) => b.requiredCount - a.requiredCount || a.name.localeCompare(b.name));

  const checkedRows = rows.filter((r) => r.totalRequired > 0);
  const completeCount = checkedRows.filter((r) => r.overallStatus === "COMPLETE").length;
  const warningCount = checkedRows.filter((r) => r.overallStatus === "WARNING").length;

  const dictionarySummary = {
    totalEmployees: rows.length,
    criticalPositions: rows.filter((r) => r.isCriticalPosition).length,
    retireSoonCount: rows.filter((r) => r.isRetireSoon).length,
    aspirationCompletedCount: rows.filter((r) => r.aspirationCompleted).length,
    reviewCompletedCount: rows.filter((r) => r.reviewCompleted).length,
    completeDataCount: rows.filter((r) => r.aspirationCompleted && r.reviewCompleted).length,
  };

  const certSummary = {
    totalMatrixRules: requirements.length,
    totalChecked: checkedRows.length,
    completeCount,
    warningCount,
    compliancePct: checkedRows.length > 0 ? Math.round((completeCount / checkedRows.length) * 100) : 0,
  };

  return {
    dictionarySummary,
    certSummary,
    certBreakdown,
    rows,
    businessUnits: Array.from(new Set(rows.map((r) => r.businessUnit).filter(Boolean))).sort(),
    directorates: Array.from(new Set(rows.map((r) => r.directorate).filter(Boolean))).sort(),
  };
}
