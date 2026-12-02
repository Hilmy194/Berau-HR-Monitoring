/**
 * Succession Planning Service - PT Berau Coal Harmoni HR Monitoring
 * Manages succession pipelines, readiness tiers, and talent successor mappings.
 */
import { prisma } from "../prisma";

export type ReadinessLevel = "READY_NOW" | "READY_LATER" | "GENERAL_CANDIDATE";
export type SuccessionSource = "INTERNAL_SUBDIV" | "OUTSIDE_ORGANIZATION" | "GENERAL";

export interface SuccessionHistoryRow {
  id: string;
  candidateName: string;
  candidateNik?: string | null;
  targetPosition: string;
  targetIncumbent: string;
  actionType: string; // INITIAL_NOMINATION | READINESS_UPDATED | PRIORITY_CHANGED | ROLE_CHANGED_IN_SO | PROMOTED | PERIOD_ARCHIVED
  periodYear: number;
  previousReadiness?: string | null;
  newReadiness?: string | null;
  previousPosition?: string | null;
  newPosition?: string | null;
  previousDepartment?: string | null;
  newDepartment?: string | null;
  previousPriority?: number | null;
  newPriority?: number | null;
  performedBy?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface SuccessorCandidate {
  id?: string;
  name: string;
  nik?: string;
  currentPosition?: string;
  golongan?: string;
  department?: string;
  readiness: ReadinessLevel;
  source: SuccessionSource;
  priorityOrder?: number;
  aiScore?: number;
  notes?: string;
}

export interface SuccessionTarget {
  id: string;
  incumbentName: string;
  incumbentNik?: string;
  positionTitle: string;
  golongan?: string;
  directorate: string;
  division: string;
  department?: string;
  status: "CRITICAL_POSITION" | "MONITORED";
  successors: SuccessorCandidate[];
}

export interface SuccessorAssignment {
  candidateId?: string;
  targetId?: string;
  targetIncumbentName: string;
  targetPositionTitle: string;
  targetGolongan?: string;
  targetDirectorate: string;
  targetDivision: string;
  readiness: ReadinessLevel;
  source: SuccessionSource;
  priorityOrder?: number;
  aiScore?: number;
  notes?: string;
}

export interface SuccessorDirectoryRow {
  name: string;
  nik?: string;
  currentPosition?: string;
  golongan?: string;
  department?: string;
  assignments: SuccessorAssignment[];
}

export interface SuccessionSummary {
  totalTargetPositions: number;
  totalUniqueSuccessors: number;
  readyNowCount: number;
  readyLaterCount: number;
  generalCount: number;
}

export const SUCCESSION_DATA: SuccessionTarget[] = [
  {
    id: "target-arya-dhamar",
    incumbentName: "Arya Dhamar Nugraha",
    incumbentNik: "10000055",
    positionTitle: "Mine Plan & Technical Services GM",
    golongan: "6B",
    directorate: "OPERATION & HSE DIRECTORATE",
    division: "MINE PLANNING & TECH. SERVICES DIVISION",
    department: "MINE PLANNING & TECH. SERVICES DIVISION",
    status: "CRITICAL_POSITION",
    successors: [
      {
        name: "Sutami Sitorus",
        nik: "11000414",
        currentPosition: "Mine Planning Senior Manager",
        golongan: "5C",
        department: "MINE PLANNING & TECH. SERVICES DIVISION",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 1,
        notes: "Calon Suksesor Prioritas 1",
      },
      {
        name: "Arintoko Saputro",
        currentPosition: "Mine Operation Senior Manager",
        golongan: "5B",
        department: "MINE OPERATION & SUPPORT DIVISION",
        readiness: "READY_NOW",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 2,
        notes: "Calon Suksesor Prioritas 2",
      },
      {
        name: "Rahmantha Purba Anggana",
        currentPosition: "Occupational Health & Safety Senior Manager",
        golongan: "5B",
        department: "OCCUPATIONAL HEALTH & SAFETY DIVISION",
        readiness: "READY_NOW",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 3,
        notes: "Calon Suksesor Prioritas 3",
      },
      {
        name: "Maurys Irwan",
        nik: "11001519",
        currentPosition: "Technical Services Senior Manager",
        golongan: "5D",
        department: "MINE PLANNING & TECH. SERVICES DIVISION",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 4,
        notes: "Calon Suksesor Prioritas 4",
      },
      {
        name: "Dian Permana Putra",
        currentPosition: "Gurimbang Mine Operation Manager",
        golongan: "5B",
        department: "GURIMBANG MINE OPERATION DEPARTMENT",
        readiness: "READY_LATER",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 5,
        notes: "Calon Suksesor Prioritas 5 (Dian PP)",
      },
      {
        name: "Alex Prabudi",
        nik: "11000769",
        currentPosition: "Short Term Mine Plan Manager",
        golongan: "5B",
        department: "SHORT TERM MINE PLAN DEPARTMENT",
        readiness: "READY_LATER",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 6,
        notes: "Calon Suksesor Prioritas 6 (Alex P)",
      },
      {
        name: "Lukman Hakim",
        currentPosition: "Geotechnic & Hydrology Manager",
        golongan: "5B",
        department: "GEOTECHNIC & HYDROLOGY DEPT",
        readiness: "READY_LATER",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 7,
        notes: "Calon Suksesor Prioritas 7",
      },
    ],
  },
  {
    id: "target-jimmi-idris",
    incumbentName: "Jimmi Idris",
    positionTitle: "Occupational Health & Safety GM",
    golongan: "6A",
    directorate: "OPERATION & HSE DIRECTORATE",
    division: "OCCUPATIONAL HEALTH & SAFETY DIVISION",
    department: "OCCUPATIONAL HEALTH & SAFETY DIVISION",
    status: "CRITICAL_POSITION",
    successors: [
      {
        name: "Maurys Irwan",
        nik: "11001519",
        currentPosition: "Technical Services Senior Manager",
        golongan: "5D",
        department: "MINE PLANNING & TECH. SERVICES DIVISION",
        readiness: "READY_NOW",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 1,
      },
      {
        name: "Sutami Sitorus",
        nik: "11000414",
        currentPosition: "Mine Planning Senior Manager",
        golongan: "5C",
        department: "MINE PLANNING & TECH. SERVICES DIVISION",
        readiness: "READY_NOW",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 2,
      },
      {
        name: "Robbi Darman",
        currentPosition: "Binungan Mine Operation Area 3 Mgr",
        golongan: "5B",
        department: "BINUNGAN MINE OPERATION AREA 3 DEPT",
        readiness: "READY_LATER",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 3,
      },
      {
        name: "Rahmantha Purba Anggana",
        currentPosition: "Occupational Health & Safety Senior Manager",
        golongan: "5B",
        department: "OCCUPATIONAL HEALTH & SAFETY DIVISION",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 4,
      },
      {
        name: "Arintoko Saputro",
        currentPosition: "Mine Operation Senior Manager",
        golongan: "5B",
        department: "MINE OPERATION & SUPPORT DIVISION",
        readiness: "READY_NOW",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 5,
      },
      {
        name: "Dian Permana Putra",
        currentPosition: "Gurimbang Mine Operation Manager",
        golongan: "5B",
        department: "GURIMBANG MINE OPERATION DEPARTMENT",
        readiness: "READY_LATER",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 6,
      },
      {
        name: "Ongky Elisman",
        currentPosition: "Senior Specialist / Manager",
        golongan: "5B",
        readiness: "GENERAL_CANDIDATE",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 7,
      },
      {
        name: "Andi Zulkarnain",
        currentPosition: "Safety / Operations Specialist",
        golongan: "5A",
        readiness: "GENERAL_CANDIDATE",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 8,
      },
    ],
  },
  {
    id: "target-maurys-irwan",
    incumbentName: "Maurys Irwan",
    incumbentNik: "11001519",
    positionTitle: "Technical Services Senior Manager",
    golongan: "5D",
    directorate: "OPERATION & HSE DIRECTORATE",
    division: "MINE PLANNING & TECH. SERVICES DIVISION",
    status: "CRITICAL_POSITION",
    successors: [
      {
        name: "Lukman Hakim",
        currentPosition: "Geotechnic & Hydrology Manager",
        golongan: "5B",
        department: "GEOTECHNIC & HYDROLOGY DEPT",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        notes: "Internal Subdiv - Ready Now",
      },
      {
        name: "Sindu Umboro",
        currentPosition: "G & H Monitoring & Dev. Senior Engineer",
        golongan: "4F",
        department: "GEOTECHNIC & HYDROLOGY DEPT",
        readiness: "READY_LATER",
        source: "INTERNAL_SUBDIV",
        notes: "Internal Subdiv - Ready Later",
      },
      {
        name: "Erri Jumalis Salam",
        nik: "11000354",
        currentPosition: "Mid Term Mine Plan Manager",
        golongan: "5B",
        department: "MID TERM MINE PLAN DEPARTMENT",
        readiness: "READY_NOW",
        source: "OUTSIDE_ORGANIZATION",
        notes: "Outside Org - Ready Now",
      },
      {
        name: "Rayhan Fajusha",
        currentPosition: "Mine Dev & Production Control Manager",
        golongan: "5B",
        department: "MINE DEV & PRODUCTION CONTROL DEPT",
        readiness: "READY_LATER",
        source: "OUTSIDE_ORGANIZATION",
        notes: "Outside Org - Ready Later",
      },
      {
        name: "Pandu Zea Ardiansyah",
        currentPosition: "BMO 2 Mine Manager",
        golongan: "4F",
        department: "BINUNGAN MINE OPERATION AREA 2 DEPT",
        readiness: "READY_LATER",
        source: "OUTSIDE_ORGANIZATION",
        notes: "Outside Org - Ready Later",
      },
    ],
  },
  {
    id: "target-arintoko-saputro",
    incumbentName: "Arintoko Saputro",
    positionTitle: "Mine Operation Senior Manager",
    golongan: "5B",
    directorate: "OPERATION & HSE DIRECTORATE",
    division: "MINE OPERATION & SUPPORT DIVISION",
    status: "CRITICAL_POSITION",
    successors: [
      {
        name: "Dian Permana Putra",
        currentPosition: "Gurimbang Mine Operation Manager",
        golongan: "5B",
        department: "GURIMBANG MINE OPERATION DEPARTMENT",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 1,
        notes: "Calon 1",
      },
      {
        name: "Mando Godli . H. Sirait",
        currentPosition: "BMO 1 Mine Manager",
        golongan: "5B",
        department: "BMO AREA 1 DEPARTMENT",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 2,
        notes: "Calon 2 (Mando Sirait)",
      },
      {
        name: "Nanang Nur Cahyadi",
        currentPosition: "Sambarata Mine Operation Manager",
        golongan: "5B",
        department: "SAMBARATA MINE OPERATION DEPARTMENT",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 3,
        notes: "Calon 3 (Nanang Nur C)",
      },
      {
        name: "Robbi Darman",
        currentPosition: "Binungan Mine Operation Area 3 Mgr",
        golongan: "5B",
        department: "BINUNGAN MINE OPERATION AREA 3 DEPT",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 4,
        notes: "Calon 4",
      },
    ],
  },
  {
    id: "target-rahmantha-purba",
    incumbentName: "Rahmantha Purba Anggana",
    positionTitle: "Occupational Health & Safety Senior Manager",
    golongan: "5B",
    directorate: "OPERATION & HSE DIRECTORATE",
    division: "OCCUPATIONAL HEALTH & SAFETY DIVISION",
    status: "CRITICAL_POSITION",
    successors: [
      {
        name: "Ade Manjalo Nababan",
        currentPosition: "Mine Supervisor / Specialist",
        golongan: "4A",
        department: "LATI MINE OPERATION DEPARTMENT",
        readiness: "GENERAL_CANDIDATE",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 1,
      },
      {
        name: "Azwar Fanani",
        currentPosition: "LMO Mine Manager (Act, New)",
        golongan: "4F",
        department: "LATI MINE OPERATION DEPARTMENT",
        readiness: "READY_NOW",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 2,
      },
      {
        name: "Tri Daryono Agustinus",
        currentPosition: "Agustinus Parapatan Mine Superintendent",
        golongan: "4F",
        department: "BMO AREA 1 DEPARTMENT",
        readiness: "READY_NOW",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 3,
      },
      {
        name: "Wahyudi",
        currentPosition: "Safety / Operational Superintendent",
        golongan: "4F",
        readiness: "GENERAL_CANDIDATE",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 4,
      },
      {
        name: "Pandu Zea Ardiansyah",
        currentPosition: "BMO 2 Mine Manager",
        golongan: "4F",
        department: "BINUNGAN MINE OPERATION AREA 2 DEPT",
        readiness: "READY_NOW",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 5,
      },
      {
        name: "Tommy Yulian",
        currentPosition: "Safety Evaluation Specialist",
        golongan: "4D",
        readiness: "GENERAL_CANDIDATE",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 6,
      },
      {
        name: "Saeful Aziz",
        currentPosition: "OHS Engineer",
        golongan: "4C",
        readiness: "GENERAL_CANDIDATE",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 7,
      },
      {
        name: "Arief Hudiantoro",
        currentPosition: "Safety / Environment Specialist",
        golongan: "4D",
        readiness: "GENERAL_CANDIDATE",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 8,
      },
      {
        name: "Ridho Ilham M",
        currentPosition: "OHS Coordinator",
        golongan: "4C",
        readiness: "GENERAL_CANDIDATE",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 9,
      },
      {
        name: "Danang Kurniawan",
        currentPosition: "Safety Systems Engineer",
        golongan: "4C",
        readiness: "GENERAL_CANDIDATE",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 10,
      },
      {
        name: "Anjas Prio Prakoso",
        currentPosition: "Mid Term Mine Plan Sr Engineer",
        golongan: "4F",
        department: "MID TERM MINE PLAN DEPARTMENT",
        readiness: "GENERAL_CANDIDATE",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 11,
      },
      {
        name: "Iqbal Bastimi",
        currentPosition: "Safety Inspector",
        golongan: "4B",
        readiness: "GENERAL_CANDIDATE",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 12,
      },
      {
        name: "Ida Wayan Supriharta",
        currentPosition: "OHS Superintendent",
        golongan: "5A",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 13,
      },
      {
        name: "Muhammad Adi Prasojo",
        currentPosition: "Geotechnical Sr Engineer",
        golongan: "4F",
        department: "GEOTECHNIC & HYDROLOGY DEPT",
        readiness: "GENERAL_CANDIDATE",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 14,
      },
      {
        name: "Davi Tantra",
        currentPosition: "Safety & Emergency Response Specialist",
        golongan: "4D",
        readiness: "GENERAL_CANDIDATE",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 15,
      },
      {
        name: "Okky Warman",
        currentPosition: "Mine Development Senior Specialist",
        golongan: "4E",
        department: "MINE DEV & PRODUCTION CONTROL DEPT",
        readiness: "GENERAL_CANDIDATE",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 16,
      },
    ],
  },
  {
    id: "target-febriwiadi-djali",
    incumbentName: "Febriwiadi Djali",
    incumbentNik: "11000372",
    positionTitle: "System Compliance & Environment GM",
    golongan: "6A",
    directorate: "OPERATION & HSE DIRECTORATE",
    division: "SYSTEM COMPLIANCE & ENVIRONMENT DIVISON",
    department: "SYSTEM COMPLIANCE & ENVIRONMENT DIVISON",
    status: "CRITICAL_POSITION",
    successors: [
      {
        name: "Budi Santoso",
        nik: "11000407",
        currentPosition: "Survey & Geospatial Information Manager",
        golongan: "5A",
        department: "MINE PLANNING & TECH. SERVICES DIVISION",
        readiness: "READY_LATER",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 1,
        notes: "Usulan untuk di assessment suksesi",
      },
      {
        name: "Hifzil Kirmi",
        nik: "11000661",
        currentPosition: "Quality & Risk Management System Manager",
        golongan: "5B",
        department: "QUALITY & RISK MANAGEMENT SYSTEM DEPT",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 2,
        notes: "Usulan untuk di assessment suksesi",
      },
      {
        name: "Arintoko Saputro",
        nik: "11000215",
        currentPosition: "Mine Operation Senior Manager",
        golongan: "5B",
        department: "MINE OPERATION & SUPPORT DIVISION",
        readiness: "READY_NOW",
        source: "OUTSIDE_ORGANIZATION",
        priorityOrder: 3,
        notes: "Usulan untuk di assessment suksesi",
      },
      {
        name: "Apribowo Rossiyanto",
        nik: "11000464",
        currentPosition: "Environment, Mine Closure & DAS Senior Manager",
        golongan: "5C",
        department: "SYSTEM COMPLIANCE & ENVIRONMENT DIVISON",
        readiness: "READY_NOW",
        source: "INTERNAL_SUBDIV",
        priorityOrder: 4,
        notes: "Usulan untuk di assessment suksesi",
      },
    ],
  },
];

export function isCleanNik(nik: string | null | undefined): nik is string {
  const v = String(nik ?? "").trim();
  return v.length > 0 && v !== "-" && !/^EMP-/i.test(v);
}

export interface NikLookupMap {
  exact: Map<string, string>;
  compact: Map<string, string>;
  entries: Array<{ norm: string; tokens: string[]; nik: string }>;
}

function registerNikEntry(map: NikLookupMap, name: string | null | undefined, nik: string | null | undefined) {
  if (!isCleanNik(nik)) return;
  const norm = normalizeSuccessionName(name);
  if (!norm) return;
  const cleanNik = nik.trim();
  if (!map.exact.has(norm)) map.exact.set(norm, cleanNik);
  const comp = norm.replace(/\s+/g, "");
  if (comp && !map.compact.has(comp)) map.compact.set(comp, cleanNik);
  const tokens = norm.split(" ").filter((t) => t.length >= 2);
  if (tokens.length > 0) {
    map.entries.push({ norm, tokens, nik: cleanNik });
  }
}

export function resolveNikFromLookup(
  lookup: NikLookupMap,
  name: string | null | undefined
): string | undefined {
  const norm = normalizeSuccessionName(name);
  if (!norm) return undefined;

  const byExact = lookup.exact.get(norm);
  if (byExact) return byExact;

  const comp = norm.replace(/\s+/g, "");
  if (comp) {
    const byCompact = lookup.compact.get(comp);
    if (byCompact) return byCompact;
  }

  const queryTokens = norm.split(" ").filter((t) => t.length >= 3);
  if (queryTokens.length >= 2) {
    const matchedNiks = new Set<string>();
    for (const entry of lookup.entries) {
      const longTokens = entry.tokens.filter((t) => t.length >= 3);
      if (longTokens.length < 2) continue;
      const shorter = queryTokens.length <= longTokens.length ? queryTokens : longTokens;
      const longer = queryTokens.length <= longTokens.length ? longTokens : queryTokens;
      const allPresent = shorter.every((st) => longer.some((lt) => lt === st));
      if (allPresent) matchedNiks.add(entry.nik);
      if (matchedNiks.size > 1) break;
    }
    if (matchedNiks.size === 1) {
      return Array.from(matchedNiks)[0];
    }
  }

  return undefined;
}

/**
 * Builds a fast in-memory NIK lookup map across:
 * 1) PostgreSQL `employee_profiles` (+ `users.name`)
 * 2) BigQuery snapshot `bq_raw.p_emps` (`personnel_number` + `employee_name`)
 * 3) Existing succession seed / DB rows
 */
export async function buildEmployeeNikLookup(
  extraTargets: Array<{
    incumbentName?: string | null;
    incumbentNik?: string | null;
    candidates?: Array<{ name?: string | null; nik?: string | null }>;
  }> = []
): Promise<NikLookupMap> {
  const lookup: NikLookupMap = {
    exact: new Map(),
    compact: new Map(),
    entries: [],
  };

  // Seed & current target cross-references
  for (const t of SUCCESSION_DATA) {
    registerNikEntry(lookup, t.incumbentName, t.incumbentNik);
    for (const s of t.successors) {
      registerNikEntry(lookup, s.name, s.nik);
    }
  }
  for (const t of extraTargets) {
    registerNikEntry(lookup, t.incumbentName, t.incumbentNik);
    for (const c of t.candidates ?? []) {
      registerNikEntry(lookup, c.name, c.nik);
    }
  }

  // DB Profile lookup
  try {
    const profiles = await prisma.profile.findMany({
      where: { nik: { not: null } },
      select: { nik: true, user: { select: { name: true } } },
    });
    for (const p of profiles) {
      registerNikEntry(lookup, p.user?.name, p.nik);
    }
  } catch {
    // ignore in offline/fallback mode
  }

  // BigQuery raw employees snapshot lookup
  try {
    const bqRows = await prisma.$queryRaw<Array<{ name: string; nik: string }>>`
      SELECT DISTINCT ON (lower(btrim(employee_name)))
        btrim(employee_name) AS name,
        btrim(personnel_number) AS nik
      FROM bq_raw.p_emps
      WHERE NULLIF(btrim(personnel_number), '') IS NOT NULL
        AND NULLIF(btrim(employee_name), '') IS NOT NULL
      ORDER BY lower(btrim(employee_name)), data_period DESC NULLS LAST
    `;
    for (const r of bqRows) {
      registerNikEntry(lookup, r.name, r.nik);
    }
  } catch {
    // ignore if bq_raw.p_emps schema is unavailable
  }

  // Employee Movement (WeSign) snapshot lookup as extra fallback
  try {
    const moveRows = await prisma.employeeMovement.findMany({
      select: { employeeName: true, employeeNik: true },
    });
    for (const m of moveRows) {
      registerNikEntry(lookup, m.employeeName, m.employeeNik);
    }
  } catch {
    // ignore if table unavailable
  }

  return lookup;
}

/** Normalized string matching helper for employee names */
export function normalizeSuccessionName(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Check if a candidate name matches a query target */
function matchesName(candidateName: string, queryName: string): boolean {
  const normCand = normalizeSuccessionName(candidateName);
  const normQuery = normalizeSuccessionName(queryName);
  if (!normCand || !normQuery) return false;
  if (normCand === normQuery) return true;
  if (normCand.includes(normQuery) || normQuery.includes(normCand)) return true;

  // Split into token parts for fuzzy checking
  const candTokens = normCand.split(" ").filter((t) => t.length > 2);
  const queryTokens = normQuery.split(" ").filter((t) => t.length > 2);
  if (candTokens.length > 0 && queryTokens.length > 0) {
    const matchCount = candTokens.filter((ct) => queryTokens.some((qt) => ct.includes(qt) || qt.includes(ct))).length;
    if (matchCount >= 2 || (candTokens.length === 1 && matchCount >= 1)) {
      return true;
    }
  }
  return false;
}

/** Checks whether a given employee name is tagged as a successor in the pipeline */
export function isSuccessorCandidate(
  employeeName: string | null | undefined,
  targets: SuccessionTarget[] = SUCCESSION_DATA
): boolean {
  if (!employeeName) return false;
  for (const target of targets) {
    for (const successor of target.successors) {
      if (matchesName(successor.name, employeeName)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Returns all succession assignments for a given employee name.
 * Directly answers the requirement: "Dia succession siapa?"
 */
export function getSuccessorAssignmentsFor(
  employeeName: string | null | undefined,
  targets: SuccessionTarget[] = SUCCESSION_DATA
): SuccessorAssignment[] {
  if (!employeeName) return [];
  const assignments: SuccessorAssignment[] = [];

  for (const target of targets) {
    for (const successor of target.successors) {
      if (matchesName(successor.name, employeeName)) {
        assignments.push({
          candidateId: successor.id,
          targetId: target.id,
          targetIncumbentName: target.incumbentName,
          targetPositionTitle: target.positionTitle,
          targetGolongan: target.golongan,
          targetDirectorate: target.directorate,
          targetDivision: target.division,
          readiness: successor.readiness,
          source: successor.source,
          priorityOrder: successor.priorityOrder,
          notes: successor.notes,
        });
      }
    }
  }

  return assignments;
}

/** Returns the entire succession pipeline list from database or in-memory fallback */
export function getSuccessionPipeline(targets: SuccessionTarget[] = SUCCESSION_DATA): SuccessionTarget[] {
  return targets;
}

let baselineSeedPromise: Promise<void> | null = null;

/**
 * Ensures the baseline `SUCCESSION_DATA` targets & candidates exist in PostgreSQL
 * on freshly migrated/redeployed environments, with auto-enriched NIKs.
 */
export async function ensureSuccessionBaselineInDb(): Promise<void> {
  if (baselineSeedPromise) return baselineSeedPromise;

  baselineSeedPromise = (async () => {
    try {
      const existingCount = await prisma.successionTarget.count();
      if (existingCount > 0) return;

      const nikLookup = await buildEmployeeNikLookup();

      for (const target of SUCCESSION_DATA) {
        const resolvedIncumbentNik = isCleanNik(target.incumbentNik)
          ? target.incumbentNik.trim()
          : resolveNikFromLookup(nikLookup, target.incumbentName);

        const dbTarget = await prisma.successionTarget.upsert({
          where: { id: target.id },
          create: {
            id: target.id,
            incumbentName: target.incumbentName,
            incumbentNik: resolvedIncumbentNik ?? null,
            positionTitle: target.positionTitle,
            golongan: target.golongan ?? null,
            directorate: target.directorate,
            division: target.division,
            department: target.department ?? null,
            status: target.status,
            periodYear: 2026,
            isCurrentPeriod: true,
          },
          update: {
            ...(resolvedIncumbentNik ? { incumbentNik: resolvedIncumbentNik } : {}),
          },
        });

        for (let idx = 0; idx < target.successors.length; idx++) {
          const cand = target.successors[idx];
          const resolvedCandNik = isCleanNik(cand.nik)
            ? cand.nik.trim()
            : resolveNikFromLookup(nikLookup, cand.name);
          const candidateId = `cand-${dbTarget.id}-${cand.name
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "-")}`;

          await prisma.successionCandidate.upsert({
            where: { id: candidateId },
            create: {
              id: candidateId,
              targetId: dbTarget.id,
              name: cand.name,
              nik: resolvedCandNik ?? null,
              currentPosition: cand.currentPosition ?? null,
              golongan: cand.golongan ?? null,
              department: cand.department ?? null,
              readiness: cand.readiness,
              source: cand.source,
              priorityOrder: cand.priorityOrder ?? idx + 1,
              periodYear: 2026,
              status: "ACTIVE",
              notes: cand.notes ?? null,
              nominatedBy: "HR Talent Committee (Official Succession Baseline)",
            },
            update: {
              ...(resolvedCandNik ? { nik: resolvedCandNik } : {}),
            },
          });
        }
      }
    } catch (err) {
      console.warn("ensureSuccessionBaselineInDb skipped:", err);
    } finally {
      baselineSeedPromise = null;
    }
  })();

  return baselineSeedPromise;
}

export async function findActiveSuccessorCandidate(params: {
  candidateId?: string;
  targetId?: string;
  successorName?: string;
}) {
  await ensureSuccessionBaselineInDb();

  if (params.candidateId) {
    const byId = await prisma.successionCandidate.findUnique({
      where: { id: params.candidateId },
      include: { target: true },
    });
    if (byId) return byId;
  }

  if (params.targetId && params.successorName) {
    const cleanName = params.successorName.trim();
    const byExact = await prisma.successionCandidate.findFirst({
      where: {
        targetId: params.targetId,
        status: "ACTIVE",
        name: { equals: cleanName, mode: "insensitive" },
      },
      include: { target: true },
    });
    if (byExact) return byExact;

    const targetCands = await prisma.successionCandidate.findMany({
      where: { targetId: params.targetId, status: "ACTIVE" },
      include: { target: true },
    });
    const byFuzzy = targetCands.find((c) => matchesName(c.name, cleanName));
    if (byFuzzy) return byFuzzy;
  }

  return null;
}

/**
 * Mengambil master data pipeline suksesi langsung dari tabel PostgreSQL `succession_targets`
 * beserta seluruh kandidat aktif di `succession_candidates`.
 */
export async function getSuccessionPipelineFromDb(periodYear?: number): Promise<SuccessionTarget[]> {
  try {
    if (!periodYear || periodYear === 2026) {
      await ensureSuccessionBaselineInDb();
    }

    const dbTargets = await prisma.successionTarget.findMany({
      where: {
        ...(periodYear ? { periodYear } : { isCurrentPeriod: true }),
      },
      include: {
        candidates: {
          where: { status: "ACTIVE" },
          orderBy: [{ priorityOrder: "asc" }, { name: "asc" }],
        },
      },
      orderBy: { incumbentName: "asc" },
    });

    if (dbTargets && dbTargets.length > 0) {
      const [nikLookup, aiScoreMap] = await Promise.all([
        buildEmployeeNikLookup(dbTargets),
        loadSuccessionAiScoreMap(),
      ]);

      const nikFixPromises: Array<Promise<unknown>> = [];

      const mapped: SuccessionTarget[] = dbTargets.map((t) => {
        const resolvedIncumbentNik = isCleanNik(t.incumbentNik)
          ? t.incumbentNik.trim()
          : resolveNikFromLookup(nikLookup, t.incumbentName);

        if (!isCleanNik(t.incumbentNik) && isCleanNik(resolvedIncumbentNik)) {
          nikFixPromises.push(
            prisma.successionTarget
              .update({ where: { id: t.id }, data: { incumbentNik: resolvedIncumbentNik } })
              .catch(() => null)
          );
        }

        const successors: SuccessorCandidate[] = t.candidates.map((c) => {
          const resolvedNik = isCleanNik(c.nik)
            ? c.nik.trim()
            : resolveNikFromLookup(nikLookup, c.name);
          if (!isCleanNik(c.nik) && isCleanNik(resolvedNik)) {
            nikFixPromises.push(
              prisma.successionCandidate
                .update({ where: { id: c.id }, data: { nik: resolvedNik } })
                .catch(() => null)
            );
          }
          const aiScore = lookupAiScoreForCandidate(aiScoreMap, resolvedNik, c.name, t.positionTitle);
          return {
            id: c.id,
            name: c.name,
            nik: resolvedNik,
            currentPosition: c.currentPosition ?? undefined,
            golongan: c.golongan ?? undefined,
            department: c.department ?? undefined,
            readiness: c.readiness as ReadinessLevel,
            source: c.source as SuccessionSource,
            priorityOrder: c.priorityOrder,
            aiScore,
            notes: c.notes ?? undefined,
          };
        });

        // If a target still has unranked/duplicate priorityOrder (e.g. legacy rows all defaulting to 1),
        // auto-sort cleanly using Readiness + stored AI score so sequential 1..N is preserved.
        const seenPriorities = new Set(successors.map((s) => s.priorityOrder ?? 1));
        if (successors.length > 1 && seenPriorities.size < successors.length) {
          successors.sort((a, b) => {
            const tierDiff = readinessRankTier(a.readiness) - readinessRankTier(b.readiness);
            if (tierDiff !== 0) return tierDiff;
            const scoreA = lookupAiScoreForCandidate(aiScoreMap, a.nik, a.name, t.positionTitle) ?? 0;
            const scoreB = lookupAiScoreForCandidate(aiScoreMap, b.nik, b.name, t.positionTitle) ?? 0;
            if (scoreB !== scoreA) return scoreB - scoreA;
            return (a.priorityOrder ?? 99) - (b.priorityOrder ?? 99) || a.name.localeCompare(b.name);
          });
          successors.forEach((s, idx) => {
            s.priorityOrder = idx + 1;
          });
          void Promise.all(
            successors
              .filter((s) => Boolean(s.id))
              .map((s) =>
                prisma.successionCandidate
                  .update({
                    where: { id: s.id! },
                    data: { priorityOrder: s.priorityOrder },
                  })
                  .catch(() => null)
              )
          );
        }

        return {
          id: t.id,
          incumbentName: t.incumbentName,
          incumbentNik: resolvedIncumbentNik,
          positionTitle: t.positionTitle,
          golongan: t.golongan ?? undefined,
          directorate: t.directorate,
          division: t.division,
          department: t.department ?? undefined,
          status: t.status as "CRITICAL_POSITION" | "MONITORED",
          successors,
        };
      });

      if (nikFixPromises.length > 0) {
        void Promise.all(nikFixPromises);
      }

      // Update in-memory cache
      SUCCESSION_DATA.splice(0, SUCCESSION_DATA.length, ...mapped);
      return mapped;
    }
  } catch (err) {
    console.warn("DB succession_targets query fallback to static:", err);
  }
  const fallbackLookup = await buildEmployeeNikLookup().catch(() => null);
  if (fallbackLookup) {
    return SUCCESSION_DATA.map((t) => ({
      ...t,
      incumbentNik: isCleanNik(t.incumbentNik)
        ? t.incumbentNik
        : resolveNikFromLookup(fallbackLookup, t.incumbentName),
      successors: t.successors.map((s) => ({
        ...s,
        nik: isCleanNik(s.nik) ? s.nik : resolveNikFromLookup(fallbackLookup, s.name),
      })),
    }));
  }
  return SUCCESSION_DATA;
}

function readinessRankTier(readiness: ReadinessLevel): number {
  if (readiness === "READY_NOW") return 0;
  if (readiness === "READY_LATER") return 1;
  return 2;
}

export function normalizeSuccessionPositionKey(positionTitle: string | null | undefined): string {
  const norm = normalizeSuccessionName(positionTitle);
  if (!norm) return "";
  return norm
    .split(" ")
    .map((tok) => {
      if (tok === "gm") return "general manager";
      if (tok === "sr") return "senior";
      if (tok === "mgr") return "manager";
      if (tok === "tech") return "technical";
      if (tok === "dept") return "department";
      if (tok === "div") return "division";
      return tok;
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function sortedPositionTokenKey(posKey: string): string {
  const tokens = Array.from(new Set(posKey.split(" ").filter(Boolean))).sort();
  return tokens.join(" ");
}

export async function loadSuccessionAiScoreMap(): Promise<Map<string, number>> {
  const scoreMap = new Map<string, number>();
  try {
    const [rows, profiles] = await Promise.all([
      prisma.talentAiAnalysis.findMany({
        where: {
          analysisType: "SUCCESSION_IDP",
        },
        orderBy: { generatedAt: "desc" },
        select: {
          employeeId: true,
          targetPosition: true,
          structuredResult: true,
        },
      }),
      prisma.profile.findMany({
        select: {
          id: true,
          nik: true,
          user: { select: { name: true } },
        },
      }),
    ]);

    const profileById = new Map(profiles.map((p) => [p.id, p]));

    for (const r of rows) {
      if (!r.structuredResult || typeof r.structuredResult !== "object" || Array.isArray(r.structuredResult)) {
        continue;
      }
      const res = r.structuredResult as Record<string, unknown>;
      const aiFitScore = typeof res.aiFitScore === "number" ? res.aiFitScore : undefined;
      const category = typeof res.readinessCategory === "string" ? res.readinessCategory : "";
      const fallbackByCat =
        category === "READY" ? 88 : category === "READY_WITH_DEVELOPMENT" ? 72 : 55;
      const score = aiFitScore ?? fallbackByCat;
      const targetPosKey = normalizeSuccessionPositionKey(r.targetPosition);
      if (!targetPosKey) continue;
      const sortedPosKey = sortedPositionTokenKey(targetPosKey);

      const profile = r.employeeId ? profileById.get(r.employeeId) : undefined;
      const empNik = profile?.nik ?? (r.employeeId && isCleanNik(r.employeeId) ? r.employeeId : undefined);
      const empName = profile?.user?.name;

      const keys = [
        r.employeeId ? `emp:${r.employeeId.trim()}|${targetPosKey}` : null,
        r.employeeId ? `emp:${r.employeeId.trim()}|s:${sortedPosKey}` : null,
        empNik ? `nik:${empNik.trim()}|${targetPosKey}` : null,
        empNik ? `nik:${empNik.trim()}|s:${sortedPosKey}` : null,
        empName ? `name:${normalizeSuccessionName(empName)}|${targetPosKey}` : null,
        empName ? `name:${normalizeSuccessionName(empName)}|s:${sortedPosKey}` : null,
      ].filter((k): k is string => Boolean(k));

      for (const k of keys) {
        if (!scoreMap.has(k)) scoreMap.set(k, score);
      }
    }
  } catch {
    // ignore if table/query unavailable
  }
  return scoreMap;
}

export function lookupAiScoreForCandidate(
  scoreMap: Map<string, number>,
  nik: string | undefined,
  name: string,
  targetPosition: string
): number | undefined {
  const posKey = normalizeSuccessionPositionKey(targetPosition);
  if (!posKey) return undefined;
  const sortedPosKey = sortedPositionTokenKey(posKey);
  if (nik) {
    const clean = nik.trim();
    const byNikPos =
      scoreMap.get(`nik:${clean}|${posKey}`) ??
      scoreMap.get(`emp:${clean}|${posKey}`) ??
      scoreMap.get(`nik:${clean}|s:${sortedPosKey}`) ??
      scoreMap.get(`emp:${clean}|s:${sortedPosKey}`);
    if (byNikPos !== undefined) return byNikPos;
  }
  const normName = normalizeSuccessionName(name);
  return (
    scoreMap.get(`name:${normName}|${posKey}`) ??
    scoreMap.get(`name:${normName}|s:${sortedPosKey}`)
  );
}

/**
 * Mengambil histori log perubahan suksesor dari tabel PostgreSQL `succession_candidate_history`.
 * Menyimpan jejak jangka panjang (pergantian jabatan di SO, perubahan kesiapan, arsip periode).
 */
export async function listSuccessionHistory(filters?: {
  candidateNik?: string;
  periodYear?: number;
  actionType?: string;
}): Promise<SuccessionHistoryRow[]> {
  try {
    const rows = await prisma.successionCandidateHistory.findMany({
      where: {
        ...(filters?.candidateNik ? { candidateNik: filters.candidateNik } : {}),
        ...(filters?.periodYear ? { periodYear: filters.periodYear } : {}),
        ...(filters?.actionType ? { actionType: filters.actionType } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    return rows.map((r) => ({
      id: r.id,
      candidateName: r.candidateName,
      candidateNik: r.candidateNik,
      targetPosition: r.targetPosition,
      targetIncumbent: r.targetIncumbent,
      actionType: r.actionType,
      periodYear: r.periodYear,
      previousReadiness: r.previousReadiness,
      newReadiness: r.newReadiness,
      previousPosition: r.previousPosition,
      newPosition: r.newPosition,
      previousDepartment: r.previousDepartment,
      newDepartment: r.newDepartment,
      previousPriority: r.previousPriority,
      newPriority: r.newPriority,
      performedBy: r.performedBy,
      notes: r.notes,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (err) {
    console.warn("listSuccessionHistory query error:", err);
    return [];
  }
}

/** Returns aggregate summary metrics for the succession pipeline */
export function getSuccessionSummary(targets: SuccessionTarget[] = SUCCESSION_DATA): SuccessionSummary {
  const uniqueNames = new Set<string>();
  let readyNow = 0;
  let readyLater = 0;
  let general = 0;

  for (const target of targets) {
    for (const succ of target.successors) {
      uniqueNames.add(normalizeSuccessionName(succ.name));
      if (succ.readiness === "READY_NOW") readyNow++;
      else if (succ.readiness === "READY_LATER") readyLater++;
      else general++;
    }
  }

  return {
    totalTargetPositions: targets.length,
    totalUniqueSuccessors: uniqueNames.size,
    readyNowCount: readyNow,
    readyLaterCount: readyLater,
    generalCount: general,
  };
}

/** Returns an indexed flat list of all unique successors and their assignments */
export function listAllSuccessorsDirectory(targets: SuccessionTarget[] = SUCCESSION_DATA): SuccessorDirectoryRow[] {
  const map = new Map<string, SuccessorDirectoryRow>();

  for (const target of targets) {
    for (const succ of target.successors) {
      const key = normalizeSuccessionName(succ.name);
      const existing = map.get(key);
      const assignment: SuccessorAssignment = {
        candidateId: succ.id,
        targetId: target.id,
        targetIncumbentName: target.incumbentName,
        targetPositionTitle: target.positionTitle,
        targetGolongan: target.golongan,
        targetDirectorate: target.directorate,
        targetDivision: target.division,
        readiness: succ.readiness,
        source: succ.source,
        priorityOrder: succ.priorityOrder,
        aiScore: succ.aiScore,
        notes: succ.notes,
      };

      if (!existing) {
        map.set(key, {
          name: succ.name,
          nik: succ.nik,
          currentPosition: succ.currentPosition,
          golongan: succ.golongan,
          department: succ.department,
          assignments: [assignment],
        });
      } else {
        if (!existing.nik && succ.nik) existing.nik = succ.nik;
        existing.assignments.push(assignment);
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/** Check whether a given employee name is an incumbent leadership position */
export function isIncumbentName(
  employeeName: string | null | undefined,
  targets: SuccessionTarget[] = SUCCESSION_DATA
): boolean {
  if (!employeeName) return false;
  return targets.some((t) => matchesName(t.incumbentName, employeeName));
}

/** Get incumbent target information if the employee is an incumbent */
export function getIncumbentTargetFor(
  employeeName: string | null | undefined,
  targets: SuccessionTarget[] = SUCCESSION_DATA
): SuccessionTarget | undefined {
  if (!employeeName) return undefined;
  return targets.find((t) => matchesName(t.incumbentName, employeeName));
}

export interface SuccessionDisplayInfo {
  isTagged: boolean;
  isSuccessor: boolean;
  isIncumbent: boolean;
  isCriticalPosition: boolean;
  asSuccessor: SuccessorAssignment[];
  asIncumbent?: {
    positionTitle: string;
    status: string;
    successorCount: number;
    topSuccessors: string[];
  };
}

export function getSuccessionDisplayInfo(
  employeeName: string | null | undefined,
  targets: SuccessionTarget[] = SUCCESSION_DATA,
  employeePosition?: string | null
): SuccessionDisplayInfo {
  const asSuccessor = getSuccessorAssignmentsFor(employeeName, targets);
  const incumbentTarget = getIncumbentTargetFor(employeeName, targets);
  const posLower = (employeePosition || "").toLowerCase().trim();
  const matchedCriticalByPosition = posLower
    ? targets.some(
        (t) =>
          t.status === "CRITICAL_POSITION" &&
          t.positionTitle.toLowerCase().trim() === posLower
      )
    : false;

  const isSuccessor = asSuccessor.length > 0;
  const isIncumbent = Boolean(incumbentTarget);
  const isCriticalPosition =
    incumbentTarget?.status === "CRITICAL_POSITION" || matchedCriticalByPosition;

  return {
    isTagged: isSuccessor || isIncumbent || isCriticalPosition,
    isSuccessor,
    isIncumbent,
    isCriticalPosition,
    asSuccessor,
    asIncumbent: incumbentTarget
      ? {
          positionTitle: incumbentTarget.positionTitle,
          status: incumbentTarget.status,
          successorCount: incumbentTarget.successors.length,
          topSuccessors: incumbentTarget.successors.slice(0, 3).map((s) => s.name),
        }
      : undefined,
  };
}

export interface AddSuccessorInput {
  targetIncumbentName: string;
  targetIncumbentNik?: string;
  targetPositionTitle?: string;
  targetGolongan?: string;
  targetDirectorate?: string;
  targetDivision?: string;
  successorName: string;
  successorNik?: string;
  currentPosition?: string;
  golongan?: string;
  department?: string;
  readiness?: ReadinessLevel;
  source: SuccessionSource;
  priorityOrder?: number;
  notes?: string;
}

export function addSuccessorToPipelineInMemory(input: AddSuccessorInput): SuccessionTarget {
  let target = SUCCESSION_DATA.find(
    (t) =>
      matchesName(t.incumbentName, input.targetIncumbentName) ||
      (input.targetPositionTitle && t.positionTitle.toLowerCase() === input.targetPositionTitle.toLowerCase())
  );

  const resolvedReadiness: ReadinessLevel = input.readiness ?? "READY_LATER";

  const candidate: SuccessorCandidate = {
    name: input.successorName.trim(),
    nik: input.successorNik?.trim(),
    currentPosition: input.currentPosition?.trim(),
    golongan: input.golongan?.trim(),
    department: input.department?.trim(),
    readiness: resolvedReadiness,
    source: input.source,
    priorityOrder: input.priorityOrder || 1,
    notes: input.notes?.trim(),
  };

  if (target) {
    const existingIndex = target.successors.findIndex((s) => matchesName(s.name, candidate.name));
    if (existingIndex >= 0) {
      target.successors[existingIndex] = candidate;
    } else {
      target.successors.push(candidate);
      target.successors.sort((a, b) => (a.priorityOrder ?? 99) - (b.priorityOrder ?? 99));
    }
  } else {
    const id = `target-${normalizeSuccessionName(input.targetIncumbentName).replace(/\s+/g, "-")}-${Date.now()}`;
    target = {
      id,
      incumbentName: input.targetIncumbentName.trim(),
      positionTitle: input.targetPositionTitle?.trim() || "Leadership Position",
      golongan: input.targetGolongan?.trim() || "6A",
      directorate: input.targetDirectorate?.trim() || "OPERATION & HSE DIRECTORATE",
      division: input.targetDivision?.trim() || "OPERATIONS",
      status: "CRITICAL_POSITION",
      successors: [candidate],
    };
    SUCCESSION_DATA.push(target);
  }

  return target;
}

/**
 * Menambahkan atau memperbarui kandidat suksesor langsung ke database PostgreSQL
 * dan otomatis mencatat jejak audit/histori ke tabel `succession_candidate_history`.
 */
export async function addSuccessorToPipeline(
  input: AddSuccessorInput,
  performedBy: string = "HR Administrator"
): Promise<SuccessionTarget> {
  try {
    await ensureSuccessionBaselineInDb();
    const nikLookup = await buildEmployeeNikLookup();
    const resolvedIncumbentNik = isCleanNik(input.targetIncumbentNik)
      ? input.targetIncumbentNik.trim()
      : resolveNikFromLookup(nikLookup, input.targetIncumbentName);
    const resolvedSuccessorNik = isCleanNik(input.successorNik)
      ? input.successorNik.trim()
      : resolveNikFromLookup(nikLookup, input.successorName);

    // 1. Cari target di database
    let target = await prisma.successionTarget.findFirst({
      where: {
        OR: [
          { incumbentName: { equals: input.targetIncumbentName, mode: "insensitive" } },
          { positionTitle: { equals: input.targetPositionTitle ?? "", mode: "insensitive" } },
        ],
      },
      include: { candidates: true },
    });

    if (!target) {
      const id = `target-${normalizeSuccessionName(input.targetIncumbentName).replace(/\s+/g, "-")}-${Date.now()}`;
      target = await prisma.successionTarget.create({
        data: {
          id,
          incumbentName: input.targetIncumbentName.trim(),
          incumbentNik: resolvedIncumbentNik ?? null,
          positionTitle: input.targetPositionTitle?.trim() || "Leadership Position",
          golongan: input.targetGolongan?.trim() || "6A",
          directorate: input.targetDirectorate?.trim() || "OPERATION & HSE DIRECTORATE",
          division: input.targetDivision?.trim() || "OPERATIONS",
          status: "CRITICAL_POSITION",
          periodYear: 2026,
          isCurrentPeriod: true,
        },
        include: { candidates: true },
      });
    } else if (!isCleanNik(target.incumbentNik) && resolvedIncumbentNik) {
      target = await prisma.successionTarget.update({
        where: { id: target.id },
        data: { incumbentNik: resolvedIncumbentNik },
        include: { candidates: true },
      });
    }

    // 2. Periksa apakah kandidat sudah terdaftar
    const existingCandidate = target.candidates.find(
      (c) =>
        matchesName(c.name, input.successorName) ||
        Boolean(resolvedSuccessorNik && c.nik && c.nik === resolvedSuccessorNik)
    );

    const resolvedReadiness: ReadinessLevel = input.readiness ?? "READY_LATER";

    let candidateId = existingCandidate?.id;
    let actionType = "INITIAL_NOMINATION";
    let prevReadiness: string | null = null;
    let prevPosition: string | null = null;
    let prevPriority: number | null = null;

    if (existingCandidate) {
      prevReadiness = existingCandidate.readiness;
      prevPosition = existingCandidate.currentPosition;
      prevPriority = existingCandidate.priorityOrder;

      // Deteksi jenis perubahan untuk histori jangka panjang
      if (prevReadiness !== resolvedReadiness) {
        actionType = "READINESS_UPDATED";
      } else if (prevPosition && input.currentPosition && prevPosition !== input.currentPosition) {
        actionType = "ROLE_CHANGED_IN_SO";
      } else if (input.priorityOrder && prevPriority !== input.priorityOrder) {
        actionType = "PRIORITY_CHANGED";
      } else {
        actionType = "CANDIDATE_DATA_UPDATED";
      }

      await prisma.successionCandidate.update({
        where: { id: existingCandidate.id },
        data: {
          nik: resolvedSuccessorNik ?? existingCandidate.nik,
          currentPosition: input.currentPosition?.trim() ?? existingCandidate.currentPosition,
          golongan: input.golongan?.trim() ?? existingCandidate.golongan,
          department: input.department?.trim() ?? existingCandidate.department,
          readiness: resolvedReadiness,
          source: input.source,
          priorityOrder: input.priorityOrder || existingCandidate.priorityOrder,
          notes: input.notes?.trim() ?? existingCandidate.notes,
        },
      });
    } else {
      candidateId = `cand-${target.id}-${input.successorName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${Date.now()}`;
      await prisma.successionCandidate.create({
        data: {
          id: candidateId,
          targetId: target.id,
          name: input.successorName.trim(),
          nik: resolvedSuccessorNik ?? null,
          currentPosition: input.currentPosition?.trim() ?? null,
          golongan: input.golongan?.trim() ?? null,
          department: input.department?.trim() ?? null,
          readiness: resolvedReadiness,
          source: input.source,
          priorityOrder: input.priorityOrder || target.candidates.length + 1,
          periodYear: 2026,
          status: "ACTIVE",
          nominatedBy: performedBy,
          notes: input.notes?.trim() ?? null,
        },
      });
    }

    // 3. Catat entri baru ke tabel histori calon suksesor
    await prisma.successionCandidateHistory.create({
      data: {
        targetId: target.id,
        candidateId,
        candidateNik: resolvedSuccessorNik ?? existingCandidate?.nik ?? null,
        candidateName: input.successorName.trim(),
        targetPosition: target.positionTitle,
        targetIncumbent: target.incumbentName,
        actionType,
        periodYear: 2026,
        previousReadiness: prevReadiness,
        newReadiness: resolvedReadiness,
        previousPosition: prevPosition,
        newPosition: input.currentPosition?.trim() ?? null,
        previousPriority: prevPriority,
        newPriority: input.priorityOrder || existingCandidate?.priorityOrder || target.candidates.length + 1,
        performedBy,
        notes: input.notes?.trim() || `Pembaruan data suksesi untuk target ${target.positionTitle}.`,
      },
    });

    // 4. Sinkronkan pipeline dari DB
    const latestTargets = await getSuccessionPipelineFromDb();
    const updated = latestTargets.find((t) => t.id === target!.id);
    if (updated) return updated;
  } catch (err) {
    console.warn("DB addSuccessorToPipeline error:", err);
  }

  // Fallback in-memory update
  return addSuccessorToPipelineInMemory(input);
}

export interface UpdateSuccessorInput {
  candidateId?: string;
  targetId: string;
  originalSuccessorName?: string;
  targetIncumbentName?: string;
  targetIncumbentNik?: string;
  targetPositionTitle?: string;
  targetGolongan?: string;
  targetDivision?: string;
  successorName: string;
  successorNik?: string;
  currentPosition?: string;
  golongan?: string;
  department?: string;
  readiness?: ReadinessLevel;
  source: SuccessionSource;
  priorityOrder?: number;
  notes?: string;
}

export async function updateSuccessorCandidate(
  input: UpdateSuccessorInput,
  performedBy: string = "HR Administrator",
  historyNote?: string
) {
  const existingCandidate = await findActiveSuccessorCandidate({
    candidateId: input.candidateId,
    targetId: input.targetId,
    successorName: input.originalSuccessorName || input.successorName,
  });

  if (!existingCandidate) {
    throw new Error("Data kandidat suksesor tidak ditemukan di database.");
  }

  const nikLookup = await buildEmployeeNikLookup();
  const nextIncumbentName = input.targetIncumbentName?.trim() || existingCandidate.target.incumbentName;
  const resolvedIncumbentNik = isCleanNik(input.targetIncumbentNik)
    ? input.targetIncumbentNik.trim()
    : isCleanNik(existingCandidate.target.incumbentNik)
      ? existingCandidate.target.incumbentNik.trim()
      : resolveNikFromLookup(nikLookup, nextIncumbentName);
  const resolvedSuccessorNik = isCleanNik(input.successorNik)
    ? input.successorNik.trim()
    : isCleanNik(existingCandidate.nik) &&
        normalizeSuccessionName(existingCandidate.name) === normalizeSuccessionName(input.successorName)
      ? existingCandidate.nik.trim()
      : resolveNikFromLookup(nikLookup, input.successorName);

  const nextReadiness: ReadinessLevel =
    input.readiness ?? (existingCandidate.readiness as ReadinessLevel);
  const nextPriority = input.priorityOrder || existingCandidate.priorityOrder;
  let actionType = "CANDIDATE_DATA_UPDATED";
  if (existingCandidate.readiness !== nextReadiness) {
    actionType = "READINESS_UPDATED";
  } else if (existingCandidate.priorityOrder !== nextPriority) {
    actionType = "PRIORITY_CHANGED";
  }

  // Update parent target metadata if provided or NIK enriched
  if (
    input.targetIncumbentName ||
    input.targetPositionTitle ||
    input.targetDivision ||
    input.targetGolongan ||
    (!isCleanNik(existingCandidate.target.incumbentNik) && resolvedIncumbentNik)
  ) {
    await prisma.successionTarget.update({
      where: { id: existingCandidate.targetId },
      data: {
        ...(input.targetIncumbentName?.trim()
          ? { incumbentName: input.targetIncumbentName.trim() }
          : {}),
        ...(resolvedIncumbentNik ? { incumbentNik: resolvedIncumbentNik } : {}),
        ...(input.targetPositionTitle?.trim()
          ? { positionTitle: input.targetPositionTitle.trim() }
          : {}),
        ...(input.targetGolongan?.trim()
          ? { golongan: input.targetGolongan.trim() }
          : {}),
        ...(input.targetDivision?.trim()
          ? { division: input.targetDivision.trim() }
          : {}),
      },
    });
  }

  await prisma.successionCandidate.update({
    where: { id: existingCandidate.id },
    data: {
      name: input.successorName.trim(),
      nik: resolvedSuccessorNik ?? null,
      currentPosition: input.currentPosition?.trim() || null,
      golongan: input.golongan?.trim() || null,
      department: input.department?.trim() || null,
      readiness: nextReadiness,
      source: input.source,
      priorityOrder: nextPriority,
      notes: input.notes?.trim() || null,
    },
  });

  await prisma.successionCandidateHistory.create({
    data: {
      targetId: existingCandidate.targetId,
      candidateId: existingCandidate.id,
      candidateNik: resolvedSuccessorNik ?? existingCandidate.nik,
      candidateName: input.successorName.trim(),
      targetPosition: input.targetPositionTitle?.trim() || existingCandidate.target.positionTitle,
      targetIncumbent: nextIncumbentName,
      actionType,
      periodYear: existingCandidate.periodYear,
      previousReadiness: existingCandidate.readiness,
      newReadiness: nextReadiness,
      previousPosition: existingCandidate.currentPosition,
      newPosition: input.currentPosition?.trim() || existingCandidate.currentPosition,
      previousPriority: existingCandidate.priorityOrder,
      newPriority: nextPriority,
      performedBy,
      notes:
        historyNote ||
        input.notes?.trim() ||
        `Data suksesor ${input.successorName.trim()} diperbarui.`,
    },
  });

  return await getSuccessionPipelineFromDb();
}

export async function deleteSuccessorCandidate(
  params: {
    candidateId?: string;
    targetId?: string;
    successorName?: string;
  },
  performedBy: string = "HR Administrator"
) {
  const existingCandidate = await findActiveSuccessorCandidate({
    candidateId: params.candidateId,
    targetId: params.targetId,
    successorName: params.successorName,
  });

  if (!existingCandidate) {
    throw new Error("Kandidat suksesor tidak ditemukan di database.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.successionCandidateHistory.create({
      data: {
        targetId: existingCandidate.targetId,
        candidateId: null,
        candidateNik: existingCandidate.nik,
        candidateName: existingCandidate.name,
        targetPosition: existingCandidate.target.positionTitle,
        targetIncumbent: existingCandidate.target.incumbentName,
        actionType: "CANDIDATE_REMOVED",
        periodYear: existingCandidate.periodYear,
        previousReadiness: existingCandidate.readiness,
        newReadiness: null,
        previousPosition: existingCandidate.currentPosition,
        newPosition: null,
        previousPriority: existingCandidate.priorityOrder,
        newPriority: null,
        performedBy,
        notes: `Kandidat suksesor ${existingCandidate.name} dihapus dari posisi target ${existingCandidate.target.positionTitle}.`,
      },
    });

    await tx.successionCandidate.delete({
      where: { id: existingCandidate.id },
    });

    const remaining = await tx.successionCandidate.count({
      where: { targetId: existingCandidate.targetId, status: "ACTIVE" },
    });
    if (remaining === 0) {
      await tx.successionTarget.delete({
        where: { id: existingCandidate.targetId },
      });
    }
  });

  return {
    targetId: existingCandidate.targetId,
    deletedName: existingCandidate.name,
    targets: await getSuccessionPipelineFromDb(),
  };
}

