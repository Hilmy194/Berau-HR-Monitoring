import rawData from "../../../data/bc-org-structure-update.json";
import type { ReportingTreeNode } from "./reporting-structure.service";

interface BcOrgRecord {
  row: number;
  nik: string;
  name: string;
  isVacant: boolean;
  bu: string;
  company: string;
  directorate: string;
  division: string;
  subDivision: string;
  department: string;
  section: string;
  unit: string;
  position: string;
  costCenterTravel: string;
  costCenterPayroll: string;
  isHead: boolean;
}

function isConfirmedSoRecord(r: BcOrgRecord): boolean {
  // 1. Mine Ops (All Dept Confirm Update)
  if (
    r.subDivision === "Mining Operation Sub Division" ||
    r.department.includes("Mine Operation")
  ) {
    return true;
  }
  // 2. Mine Planning Div (Div level / GM)
  if (
    r.division === "MINE PLANNING & TECHNICAL SERVICES DIVISION" &&
    !r.subDivision &&
    !r.department
  ) {
    return true;
  }
  // 3. Mine Planning Sub Div
  if (r.subDivision === "Mine Planning Sub Division") {
    return true;
  }
  // 4. G&E Dept
  if (r.department === "Geology & Exploration Department") {
    return true;
  }
  // 5. G&H Dept
  if (r.department === "GEOTECHNIC & HYDROLOGY DEPT") {
    return true;
  }
  return false;
}

function getRank(position: string): number {
  const p = position.toLowerCase();
  if (p.includes("director")) return 1;
  if (p.includes("general manager")) return 2;
  if (p.includes("senior manager")) return 3;
  if (p.includes("manager")) return 4;
  if (p.includes("superintendent")) return 5;
  if (p.includes("supervisor")) return 6;
  return 7;
}

function inferJobLevel(position: string): string {
  const p = position.toLowerCase();
  if (p.includes("general manager")) return "General Manager / Div Head";
  if (p.includes("manager")) return "Manager / Dept Head";
  if (p.includes("superintendent")) return "Superintendent";
  if (p.includes("supervisor") || p.includes("specialist")) {
    return "Supervisor / Specialist";
  }
  if (
    p.includes("engineer") ||
    p.includes("officer") ||
    p.includes("analyst") ||
    p.includes("geologist")
  ) {
    return "Engineer / Officer";
  }
  return "Staff";
}

function nodeKeyFor(rec: BcOrgRecord): string {
  return rec.nik || `vacant-${rec.row}`;
}

export function getConfirmedSoRecords(): BcOrgRecord[] {
  return ((rawData as { records: BcOrgRecord[] }).records || []).filter(
    isConfirmedSoRecord
  );
}

export function applyConfirmedSoUpdateOverrides(
  nodeMap: Map<string, ReportingTreeNode>
): void {
  const records = getConfirmedSoRecords();
  if (records.length === 0) return;

  // Build head lookup maps for the confirmed 5 units
  const divHeads = new Map<string, string>();
  const subDivHeads = new Map<string, string>();
  const deptHeads = new Map<string, string>();
  const sectionHeads = new Map<string, string>();
  const unitSupervisors = new Map<string, string[]>();

  // Sort by rank ascending so highest rank wins each unit slot
  const sortedByRank = [...records].sort(
    (a, b) => getRank(a.position) - getRank(b.position)
  );

  for (const r of sortedByRank) {
    const key = nodeKeyFor(r);
    const rank = getRank(r.position);

    if (r.division && !r.subDivision && !r.department && rank <= 2) {
      if (!divHeads.has(r.division)) divHeads.set(r.division, key);
    }
    if (r.subDivision && !r.department && rank <= 3) {
      if (!subDivHeads.has(r.subDivision)) subDivHeads.set(r.subDivision, key);
    }
    if (r.department && rank <= 4) {
      if (!deptHeads.has(r.department)) deptHeads.set(r.department, key);
    }
    if (r.department && r.section && rank === 5) {
      const secKey = `${r.department}::${r.section}`;
      if (!sectionHeads.has(secKey)) sectionHeads.set(secKey, key);
    }
    if (r.department && r.section && rank === 6) {
      const unitKey = `${r.department}::${r.section}::${r.unit}`;
      const list = unitSupervisors.get(unitKey) ?? [];
      list.push(key);
      unitSupervisors.set(unitKey, list);
    }
  }

  const deputyOrDirectorFallback = nodeMap.has("11000308")
    ? "bq-11000308"
    : "bq-10000068";

  for (const r of records) {
    const key = nodeKeyFor(r);
    const existing = nodeMap.get(key);
    const rank = getRank(r.position);

    const dirName = r.directorate || "OPERATION & HSE DIRECTORATE";
    const divName = r.division || "-";
    const deptName = r.department || r.subDivision || divName || "-";

    // Determine parent key within the 5 confirmed units
    let parentKey: string | undefined;

    if (rank <= 2) {
      // Division GM (e.g. Arya Dhamar Nugraha)
      parentKey = undefined; // handled via deputyOrDirectorFallback
    } else if (rank === 3) {
      // Sub Division Senior Manager
      if (r.division && divHeads.has(r.division)) {
        parentKey = divHeads.get(r.division);
      }
    } else if (rank === 4) {
      // Department Manager
      if (r.subDivision && subDivHeads.has(r.subDivision)) {
        parentKey = subDivHeads.get(r.subDivision);
      } else if (r.division && divHeads.has(r.division)) {
        parentKey = divHeads.get(r.division);
      } else if (r.department.includes("Mine Operation") && subDivHeads.has("Mining Operation Sub Division")) {
        parentKey = subDivHeads.get("Mining Operation Sub Division");
      }
    } else if (rank === 5) {
      // Superintendent -> Department Manager
      parentKey =
        (r.department && deptHeads.get(r.department)) ||
        (r.subDivision && subDivHeads.get(r.subDivision)) ||
        (r.division && divHeads.get(r.division));
    } else if (rank === 6) {
      // Supervisor -> Section Superintendent -> Department Manager
      const secKey = `${r.department}::${r.section}`;
      parentKey =
        (r.department && r.section && sectionHeads.get(secKey)) ||
        (r.department && deptHeads.get(r.department)) ||
        (r.subDivision && subDivHeads.get(r.subDivision)) ||
        (r.division && divHeads.get(r.division));
    } else {
      // Staff / Engineer / Foreman / Operator / Vacant
      const unitKey = `${r.department}::${r.section}::${r.unit}`;
      const secKey = `${r.department}::${r.section}`;
      const unitSups = unitSupervisors.get(unitKey) ?? [];
      parentKey =
        (unitSups.length === 1 ? unitSups[0] : undefined) ||
        (r.department && r.section && sectionHeads.get(secKey)) ||
        (r.department && deptHeads.get(r.department)) ||
        (r.subDivision && subDivHeads.get(r.subDivision)) ||
        (r.division && divHeads.get(r.division));
    }

    const reportsToId =
      parentKey && parentKey !== key ? `bq-${parentKey}` : deputyOrDirectorFallback;

    if (existing) {
      existing.positionName = r.position;
      existing.jobLevel = inferJobLevel(r.position);
      existing.directorateName = dirName;
      existing.divisionName = divName;
      existing.departmentName = deptName;
      existing.businessUnit = r.bu || existing.businessUnit || "BC";
      existing.departmentId = `dept-${deptName.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
      existing.reportsToId = reportsToId;
    } else {
      nodeMap.set(key, {
        id: `bq-${key}`,
        positionCode: r.nik ? `POS-${r.nik}` : `VAC-${r.row}`,
        positionName: r.position,
        jobLevel: inferJobLevel(r.position),
        holderName: r.isVacant ? "Vacant" : r.name,
        holderNik: r.nik || "VACANT",
        departmentId: `dept-${deptName.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
        departmentName: deptName,
        divisionName: divName,
        directorateName: dirName,
        businessUnit: r.bu || "BC",
        reportsToId,
        externalSupervisor: null,
        directReportsCount: 0,
        totalSubordinatesCount: 0,
        children: [],
      });
    }
  }
}
