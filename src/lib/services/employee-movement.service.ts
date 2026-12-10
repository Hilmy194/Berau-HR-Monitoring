import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { isXlsxBuffer, readXlsxWorkbook } from "../utils/xlsx-reader";

export type RawWeSignRow = Record<string, unknown>;

export interface NormalizedApprovalStage {
  stageOrder: number;
  stageKey: string;
  stageLabel: string;
  approverName: string | null;
  approvedDate: Date | null;
  approvedDateRaw: string | null;
  status: "APPROVED" | "PENDING" | "SKIPPED_OR_NA";
}

export interface NormalizedEmployeeMovement {
  externalKey: string;
  employeeNik: string;
  employeeName: string;
  requestDate: Date | null;
  requestDateRaw: string | null;
  currentGroupBu: string | null;
  newGroupBu: string | null;
  currentCompanyCode: string | null;
  newCompanyCode: string | null;
  currentDivision: string | null;
  newDivision: string | null;
  currentDepartment: string | null;
  newDepartment: string | null;
  currentSection: string | null;
  newSection: string | null;
  currentPosition: string | null;
  newPosition: string | null;
  currentLevel: string | null;
  newLevel: string | null;
  currentSpv: string | null;
  newSpv: string | null;
  currentWorkLocation: string | null;
  newWorkLocation: string | null;
  currentHrbp: string | null;
  newHrbp: string | null;
  currentPointOfHiring: string | null;
  newPointOfHiring: string | null;
  currentBuHead: string | null;
  newBuHead: string | null;
  reasonForAction: string | null;
  movementCategory: string;
  isCrossDivision: boolean;
  isCrossCompany: boolean;
  picName: string | null;
  rawStatus: string;
  normalizedStatus: "OPEN_RUNNING" | "CLOSED_COMPLETED" | "CANCELLED" | "OTHER";
  approvalTotalStages: number;
  approvalAssignedStages: number;
  approvalCompletedStages: number;
  approvalProgressPct: number;
  currentPendingStage: string | null;
  currentPendingApprover: string | null;
  firstApprovalDate: Date | null;
  lastApprovalDate: Date | null;
  leadTimeDays: number | null;
  rawPayload: Record<string, unknown>;
  approvals: NormalizedApprovalStage[];
}

export type WeSignSyncMode = "smart_insert" | "insert" | "upsert" | "replace";

export type MovementRowAction = "INSERT" | "UPDATE_OPEN" | "SKIP_CLOSED";

export interface WeSignSyncSummary {
  receivedRows: number;
  deduplicatedRows: number;
  duplicatesCollapsed: number;
  incompleteDraftRows: number;
  inserted: number;
  updated: number;
  cancelled?: number;
  skippedClosed: number;
  skipped: number;
  dryRun?: boolean;
  mode?: WeSignSyncMode;
  sheetName?: string;
  stagingBatchId?: string;
  previewRows?: Array<{
    employeeNik: string;
    employeeName: string;
    requestDate: string | null;
    reasonForAction: string | null;
    movementCategory: string;
    normalizedStatus: string;
    currentDivision: string | null;
    newDivision: string | null;
    currentPosition: string | null;
    newPosition: string | null;
    currentPendingStage: string | null;
    currentPendingApprover: string | null;
    approvalProgressPct: number;
    action: MovementRowAction;
  }>;
  errors: Array<{ rowIndex: number; reason: string }>;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0, januari: 0,
  feb: 1, february: 1, februari: 1,
  mar: 2, march: 2, maret: 2,
  apr: 3, april: 3,
  may: 4, mei: 4,
  jun: 5, june: 5, juni: 5,
  jul: 6, july: 6, juli: 6,
  aug: 7, august: 7, agustus: 7, agt: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, oktober: 9, okt: 9,
  nov: 10, november: 10,
  dec: 11, december: 11, desember: 11, des: 11,
};

const KNOWN_APPROVAL_STAGES: Array<{ key: string; label: string }> = [
  { key: "CURRENT_SPV", label: "Current SPV" },
  { key: "NEW_SPV", label: "New SPV" },
  { key: "CURRENT_HOF", label: "Current HOF" },
  { key: "NEW_HOF", label: "New HOF" },
  { key: "CURRENT_HRBP", label: "Current HRBP" },
  { key: "CURRENT_BU_HEAD", label: "Current BU Head" },
  { key: "NEW_HRBP", label: "New HRBP" },
  { key: "NEW_BU_HEAD", label: "New BU Head" },
  { key: "OD", label: "OD" },
  { key: "TM", label: "TM" },
  { key: "HEAD_OF_PEOPLE_STRATEGY", label: "Head of People Strategy" },
  { key: "COMBEN_HEAD", label: "Comben Head" },
  { key: "CHRO", label: "CHRO" },
  { key: "CODO", label: "CODO" },
  { key: "GROUP_CEO", label: "Group CEO" },
  { key: "PA_ADMIN", label: "PA Admin" },
];

function cleanPlaceholder(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const collapsed = value
    .replace(/^\uFEFF/, "")
    .replace(/\u00A0/g, " ")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+,\s*/g, ", ")
    .trim();
  if (!collapsed) return null;
  if (/^[-–—]+$/.test(collapsed)) return null;
  if (/^(n\/a|na|null|none|undefined)$/i.test(collapsed)) return null;
  return collapsed;
}

const LOCATION_CANONICAL_MAP: Record<string, string> = {
  jakarta: "Jakarta",
  "tanjung redeb": "Tanjung Redeb",
  lati: "Lati",
  sambarata: "Sambarata",
  samburakat: "Samburakat",
  gurimbang: "Gurimbang",
  suaran: "Suaran",
  eksplorasi: "Eksplorasi",
  "binungan area01": "Binungan Area01",
  "binungan area02": "Binungan Area02",
  "binungan area03": "Binungan Area03",
};

function normalizeWorkLocation(value: string | null): string | null {
  if (!value) return null;
  const lower = value.toLowerCase();
  if (LOCATION_CANONICAL_MAP[lower]) {
    return LOCATION_CANONICAL_MAP[lower];
  }
  return value;
}

function stripPrefixedValue(raw: string | null | undefined, prefixes: string[]): string | null {
  const cleaned = cleanPlaceholder(raw);
  if (!cleaned) return null;
  for (const prefix of prefixes) {
    const regex = new RegExp(`^${prefix}\\s*:\\s*`, "i");
    if (regex.test(cleaned)) {
      return cleanPlaceholder(cleaned.replace(regex, ""));
    }
  }
  const genericColon = cleaned.match(/^[^:]{2,40}:\s*(.*)$/);
  if (genericColon && prefixes.length > 0) {
    return cleanPlaceholder(genericColon[1]);
  }
  return cleaned;
}

/**
 * Splits multiline `"Current X: ...\nNew X: ..."` fields produced by WeSign.
 * Also supports direct pre-split fallback fields when provided in JSON payloads.
 */
function parseCurrentNewPair(
  rawValue: string | null | undefined,
  currentPrefixes: string[],
  newPrefixes: string[],
  fallbackCurrent?: string | null,
  fallbackNew?: string | null
): { current: string | null; next: string | null } {
  let current: string | null = cleanPlaceholder(fallbackCurrent);
  let next: string | null = cleanPlaceholder(fallbackNew);

  if (rawValue && typeof rawValue === "string") {
    const lines = rawValue
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      const matchedCurrent = currentPrefixes.some((p) =>
        new RegExp(`^${p}\\s*:`, "i").test(line)
      );
      if (matchedCurrent) {
        current = stripPrefixedValue(line, currentPrefixes);
        continue;
      }
      const matchedNew = newPrefixes.some((p) =>
        new RegExp(`^${p}\\s*:`, "i").test(line)
      );
      if (matchedNew) {
        next = stripPrefixedValue(line, newPrefixes);
      }
    }
  }

  return { current, next };
}

export function parseWeSignDate(raw: string | null | undefined): Date | null {
  const text = cleanPlaceholder(raw);
  if (!text) return null;

  // Support Excel numeric serial dates (days since 1899-12-30, e.g. 46296 -> 2026-10-01)
  if (/^\d{5}(?:\.\d+)?$/.test(text)) {
    const serial = Math.floor(Number(text));
    if (serial >= 30000 && serial <= 70000) {
      const excelEpochMs = Date.UTC(1899, 11, 30);
      return new Date(excelEpochMs + serial * 24 * 60 * 60 * 1000);
    }
  }

  const dmyMatch = text.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = MONTH_MAP[dmyMatch[2].toLowerCase()];
    const year = parseInt(dmyMatch[3], 10);
    if (month !== undefined && day >= 1 && day <= 31 && year >= 1990 && year <= 2100) {
      return new Date(Date.UTC(year, month, day));
    }
  }

  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return new Date(Date.UTC(year, month, day));
    }
  }

  const slashMatch = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    const day = parseInt(slashMatch[1], 10);
    const month = parseInt(slashMatch[2], 10) - 1;
    const year = parseInt(slashMatch[3], 10);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return new Date(Date.UTC(year, month, day));
    }
  }

  return null;
}

function parseNikAndName(
  rawNikName: string | null | undefined,
  fallbackNik?: string | null,
  fallbackName?: string | null
): { nik: string; name: string } | null {
  const directNik = cleanPlaceholder(fallbackNik);
  const directName = cleanPlaceholder(fallbackName);
  const raw = cleanPlaceholder(rawNikName);

  if (directNik && directName) {
    return { nik: directNik, name: directName };
  }
  if (!raw) return null;

  const match = raw.match(/^([A-Za-z0-9]+)\s*[-–—]\s*(.+)$/);
  if (match) {
    return {
      nik: match[1].trim(),
      name: cleanPlaceholder(match[2]) ?? match[1].trim(),
    };
  }

  return {
    nik: directNik ?? raw,
    name: directName ?? raw,
  };
}

function normalizeStatus(raw: string | null | undefined): {
  rawStatus: string;
  normalizedStatus: NormalizedEmployeeMovement["normalizedStatus"];
} {
  const cleaned = stripPrefixedValue(raw, ["Status"]) ?? "Unknown";
  const lower = cleaned.toLowerCase();
  if (lower.includes("closed") || lower.includes("completed") || lower === "approved") {
    return { rawStatus: cleaned, normalizedStatus: "CLOSED_COMPLETED" };
  }
  if (lower.includes("open") || lower.includes("running") || lower.includes("pending") || lower.includes("progress")) {
    return { rawStatus: cleaned, normalizedStatus: "OPEN_RUNNING" };
  }
  if (lower.includes("cancel") || lower.includes("reject") || lower.includes("withdraw")) {
    return { rawStatus: cleaned, normalizedStatus: "CANCELLED" };
  }
  return { rawStatus: cleaned, normalizedStatus: "OTHER" };
}

function parseApprovalHistory(rawHistory: string | null | undefined): NormalizedApprovalStage[] {
  const text = (rawHistory ?? "").replace(/\r\n?/g, "\n").trim();
  const parsedLines = new Map<string, { label: string; approverName: string | null; approvedDate: Date | null; approvedDateRaw: string | null }>();

  if (text) {
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const colonIdx = trimmed.indexOf(":");
      if (colonIdx === -1) continue;

      const stageLabel = trimmed.slice(0, colonIdx).replace(/[ \t]+/g, " ").trim();
      const rhs = trimmed.slice(colonIdx + 1).trim();

      let approverRaw: string | null = null;
      let dateRaw: string | null = null;
      const tailMatch = rhs.match(/^(.*?)\s+-\s+(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}|\d{4}-\d{2}-\d{2}|-)\s*$/);
      if (tailMatch) {
        approverRaw = tailMatch[1];
        dateRaw = tailMatch[2];
      } else if (rhs === "- - -") {
        approverRaw = null;
        dateRaw = null;
      } else {
        const lastDash = rhs.lastIndexOf(" - ");
        if (lastDash !== -1) {
          approverRaw = rhs.slice(0, lastDash);
          dateRaw = rhs.slice(lastDash + 3);
        } else {
          approverRaw = rhs;
        }
      }

      const approverName = cleanPlaceholder(approverRaw);
      const cleanDateRaw = cleanPlaceholder(dateRaw);
      const approvedDate = parseWeSignDate(cleanDateRaw);

      parsedLines.set(stageLabel.toLowerCase(), {
        label: stageLabel,
        approverName,
        approvedDate,
        approvedDateRaw: cleanDateRaw,
      });
    }
  }

  const results: NormalizedApprovalStage[] = [];
  const usedLabels = new Set<string>();

  KNOWN_APPROVAL_STAGES.forEach((known, index) => {
    const found = parsedLines.get(known.label.toLowerCase());
    if (found) usedLabels.add(known.label.toLowerCase());
    const approverName = found?.approverName ?? null;
    const approvedDate = found?.approvedDate ?? null;
    const approvedDateRaw = found?.approvedDateRaw ?? null;
    const status: NormalizedApprovalStage["status"] = approvedDate
      ? "APPROVED"
      : approverName
        ? "PENDING"
        : "SKIPPED_OR_NA";

    results.push({
      stageOrder: index + 1,
      stageKey: known.key,
      stageLabel: known.label,
      approverName,
      approvedDate,
      approvedDateRaw,
      status,
    });
  });

  let extraOrder = KNOWN_APPROVAL_STAGES.length + 1;
  for (const [lowerLabel, extra] of parsedLines.entries()) {
    if (usedLabels.has(lowerLabel)) continue;
    const status: NormalizedApprovalStage["status"] = extra.approvedDate
      ? "APPROVED"
      : extra.approverName
        ? "PENDING"
        : "SKIPPED_OR_NA";
    results.push({
      stageOrder: extraOrder++,
      stageKey: extra.label.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, ""),
      stageLabel: extra.label,
      approverName: extra.approverName,
      approvedDate: extra.approvedDate,
      approvedDateRaw: extra.approvedDateRaw,
      status,
    });
  }

  return results;
}

function detectCsvDelimiter(input: string): string {
  const firstLine = input.split(/\r?\n/, 1)[0] ?? "";
  let inQuotes = false;
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch in counts) counts[ch]++;
  }
  if (counts[";"] > counts[","] && counts[";"] >= counts["\t"]) return ";";
  if (counts["\t"] > counts[","] && counts["\t"] > counts[";"]) return "\t";
  return ",";
}

/**
 * Shared Stage-1 tabular mapper for both CSV and Excel (.xlsx):
 * automatically locates the header row (even if preceded by report title rows)
 * and converts non-empty rows into header-keyed RawWeSignRow records.
 */
function rowsMatrixToRawObjects(table: string[][]): RawWeSignRow[] {
  const nonEmptyRows = table.filter((r) => r.some((v) => String(v ?? "").trim() !== ""));
  if (nonEmptyRows.length < 2) return [];

  let headerIdx = 0;
  const maxScan = Math.min(10, nonEmptyRows.length - 1);
  for (let i = 0; i < maxScan; i++) {
    const joined = nonEmptyRows[i].map((c) => String(c ?? "").toLowerCase()).join(" | ");
    if (
      joined.includes("nik & nama") ||
      joined.includes("nik_nama") ||
      joined.includes("approval history") ||
      (joined.includes("request date") && joined.includes("division"))
    ) {
      headerIdx = i;
      break;
    }
  }

  const headers = nonEmptyRows[headerIdx].map((h) =>
    String(h ?? "").replace(/^\uFEFF/, "").replace(/[ \t]+/g, " ").trim()
  );
  const objects: RawWeSignRow[] = [];

  for (let rIdx = headerIdx + 1; rIdx < nonEmptyRows.length; rIdx++) {
    const values = nonEmptyRows[rIdx];
    const obj: RawWeSignRow = {};
    for (let cIdx = 0; cIdx < headers.length; cIdx++) {
      if (!headers[cIdx]) continue;
      obj[headers[cIdx]] = values[cIdx] ?? "";
    }
    objects.push(obj);
  }

  return objects;
}

/**
 * RFC-4180 compliant CSV parser that properly preserves multiline quoted fields
 * (essential for WeSign raw exports where Division, Position, Approval History contain newlines).
 */
export function parseRawWeSignCsv(csvText: string): RawWeSignRow[] {
  const input = csvText.replace(/^\uFEFF/, "");
  const delimiter = detectCsvDelimiter(input);
  const table: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      table.push(row);
      row = [];
      cell = "";
    } else if (ch === "\r") {
      if (input[i + 1] === "\n") i++;
      row.push(cell);
      table.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    table.push(row);
  }

  return rowsMatrixToRawObjects(table);
}

/**
 * Parses a raw WeSign Excel (.xlsx) buffer by finding the movement worksheet
 * and normalizing it through the shared tabular header mapper.
 */
export function parseRawWeSignXlsx(buffer: Buffer): {
  sheetName: string;
  rawRows: RawWeSignRow[];
} {
  if (!isXlsxBuffer(buffer)) {
    throw new Error("File Excel harus berformat .xlsx (Office Open XML). Jika file berformat .xls lama, simpan ulang sebagai .xlsx atau .csv.");
  }

  const workbook = readXlsxWorkbook(buffer);
  const nonEmptySheets = workbook.sheets.filter((s) =>
    s.rows.some((r) => r.some((cell) => cell.trim() !== ""))
  );
  if (nonEmptySheets.length === 0) {
    return { sheetName: "", rawRows: [] };
  }

  let selected = nonEmptySheets[0];
  for (const sheet of nonEmptySheets) {
    const preview = sheet.rows
      .slice(0, 10)
      .flat()
      .join(" | ")
      .toLowerCase();
    if (preview.includes("nik & nama") || preview.includes("approval history")) {
      selected = sheet;
      break;
    }
  }

  return {
    sheetName: selected.name,
    rawRows: rowsMatrixToRawObjects(selected.rows),
  };
}

function pickField(row: RawWeSignRow, candidates: string[]): string | null {
  const entries = Object.entries(row);
  for (const key of candidates) {
    if (row[key] !== undefined && row[key] !== null) {
      return String(row[key]);
    }
    const lowerKey = key.toLowerCase();
    const matched = entries.find(([k]) => k.toLowerCase().trim() === lowerKey);
    if (matched && matched[1] !== undefined && matched[1] !== null) {
      return String(matched[1]);
    }
  }
  return null;
}

function classifyMovement(params: {
  reasonForAction: string | null;
  currentCompany: string | null;
  newCompany: string | null;
  currentDivision: string | null;
  newDivision: string | null;
  currentDepartment: string | null;
  newDepartment: string | null;
  currentLevel: string | null;
  newLevel: string | null;
}): {
  movementCategory: string;
  isCrossDivision: boolean;
  isCrossCompany: boolean;
} {
  const norm = (v: string | null) => (v ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  const isCrossCompany =
    Boolean(params.currentCompany && params.newCompany) &&
    norm(params.currentCompany) !== norm(params.newCompany);
  const isCrossDivision =
    Boolean(params.currentDivision && params.newDivision) &&
    norm(params.currentDivision) !== norm(params.newDivision);
  const isCrossDepartment =
    Boolean(params.currentDepartment && params.newDepartment) &&
    norm(params.currentDepartment) !== norm(params.newDepartment);
  const isLevelChange =
    Boolean(params.currentLevel && params.newLevel) &&
    norm(params.currentLevel) !== norm(params.newLevel);

  let movementCategory = params.reasonForAction || "Movement";
  if (isCrossCompany) movementCategory = "Cross-Company";
  else if (isLevelChange && params.reasonForAction === "Assignment") movementCategory = "Acting / Assignment";
  else if (isCrossDivision) movementCategory = "Cross-Division";
  else if (isCrossDepartment) movementCategory = "Cross-Department";
  else if (params.reasonForAction) movementCategory = params.reasonForAction;

  return { movementCategory, isCrossDivision, isCrossCompany };
}

export function normalizeWeSignRow(row: RawWeSignRow): NormalizedEmployeeMovement | null {
  const nikNameRaw = pickField(row, ["NIK & Nama Karyawan", "nik_nama_karyawan", "employee"]);
  const directNik = pickField(row, ["employeeNik", "employee_nik", "nik", "personnel_number"]);
  const directName = pickField(row, ["employeeName", "employee_name", "name"]);

  const identity = parseNikAndName(nikNameRaw, directNik, directName);
  if (!identity) return null;

  const requestDateRaw = cleanPlaceholder(
    pickField(row, ["Request Date", "request_date", "requestDate"])
  );
  const requestDate = parseWeSignDate(requestDateRaw);

  const groupBu = parseCurrentNewPair(
    pickField(row, ["Group BU", "group_bu", "groupBu"]),
    ["Current Group BU"],
    ["New Group BU"],
    pickField(row, ["currentGroupBu", "current_group_bu"]),
    pickField(row, ["newGroupBu", "new_group_bu"])
  );
  const compCode = parseCurrentNewPair(
    pickField(row, ["Comp Code", "Company Code", "comp_code", "company_code"]),
    ["Current Company Code", "Current Comp Code"],
    ["New Company Code", "New Comp Code"],
    pickField(row, ["currentCompanyCode", "current_company_code"]),
    pickField(row, ["newCompanyCode", "new_company_code"])
  );
  const division = parseCurrentNewPair(
    pickField(row, ["Division", "division"]),
    ["Current Division"],
    ["New Division"],
    pickField(row, ["currentDivision", "current_division"]),
    pickField(row, ["newDivision", "new_division"])
  );
  const department = parseCurrentNewPair(
    pickField(row, ["Department", "department"]),
    ["Current Department"],
    ["New Department"],
    pickField(row, ["currentDepartment", "current_department"]),
    pickField(row, ["newDepartment", "new_department"])
  );
  const section = parseCurrentNewPair(
    pickField(row, ["Section", "section"]),
    ["Current Section"],
    ["New Section"],
    pickField(row, ["currentSection", "current_section"]),
    pickField(row, ["newSection", "new_section"])
  );
  const position = parseCurrentNewPair(
    pickField(row, ["Position", "position"]),
    ["Current Position"],
    ["New Position"],
    pickField(row, ["currentPosition", "current_position"]),
    pickField(row, ["newPosition", "new_position"])
  );
  const level = parseCurrentNewPair(
    pickField(row, ["Level", "level"]),
    ["Current Level"],
    ["New Level"],
    pickField(row, ["currentLevel", "current_level"]),
    pickField(row, ["newLevel", "new_level"])
  );
  const spv = parseCurrentNewPair(
    pickField(row, ["SPV", "spv"]),
    ["Current SPV"],
    ["New SPV"],
    pickField(row, ["currentSpv", "current_spv"]),
    pickField(row, ["newSpv", "new_spv"])
  );
  const rawWorkLocation = parseCurrentNewPair(
    pickField(row, ["Work Location", "work_location", "workLocation"]),
    ["Current Work Location"],
    ["New Work Location"],
    pickField(row, ["currentWorkLocation", "current_work_location"]),
    pickField(row, ["newWorkLocation", "new_work_location"])
  );
  const workLocation = {
    current: normalizeWorkLocation(rawWorkLocation.current),
    next: normalizeWorkLocation(rawWorkLocation.next),
  };
  const hrbp = parseCurrentNewPair(
    pickField(row, ["HRBP", "hrbp"]),
    ["Current HRBP"],
    ["New HRBP"],
    pickField(row, ["currentHrbp", "current_hrbp"]),
    pickField(row, ["newHrbp", "new_hrbp"])
  );
  const pointOfHiring = parseCurrentNewPair(
    pickField(row, ["Point of Hiring", "point_of_hiring", "pointOfHiring"]),
    ["Current Point of Hiring"],
    ["New Point of Hiring"],
    pickField(row, ["currentPointOfHiring", "current_point_of_hiring"]),
    pickField(row, ["newPointOfHiring", "new_point_of_hiring"])
  );

  const rawBuHead = pickField(row, ["BU Head", "bu_head", "buHead"]);
  const currentBuHeadFromCol = stripPrefixedValue(rawBuHead, [
    "Current BU Head \\/ Director \\/ CEO",
    "Current BU Head",
  ]);
  const approvals = parseApprovalHistory(
    pickField(row, ["Approval History", "approval_history", "approvalHistory"])
  );

  const approvalCurrentBu = approvals.find((a) => a.stageKey === "CURRENT_BU_HEAD")?.approverName ?? null;
  const approvalNewBu = approvals.find((a) => a.stageKey === "NEW_BU_HEAD")?.approverName ?? null;
  const currentBuHead = currentBuHeadFromCol ?? approvalCurrentBu;
  const newBuHead = cleanPlaceholder(pickField(row, ["newBuHead", "new_bu_head"])) ?? approvalNewBu;

  const reasonForAction = stripPrefixedValue(
    pickField(row, ["Reason for Action", "reason_for_action", "reasonForAction"]),
    ["Reason for Action"]
  );
  const picName = stripPrefixedValue(
    pickField(row, ["PIC Name", "pic_name", "picName"]),
    ["PIC Name"]
  );
  const { rawStatus, normalizedStatus } = normalizeStatus(
    pickField(row, ["Status", "status", "raw_status"])
  );

  const activeStages = approvals.filter((s) => s.status !== "SKIPPED_OR_NA");
  const completedStages = approvals.filter((s) => s.status === "APPROVED");
  const pendingStages = approvals.filter((s) => s.status === "PENDING");
  const approvalDates = completedStages
    .map((s) => s.approvedDate)
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime());

  const firstApprovalDate = approvalDates[0] ?? null;
  const lastApprovalDate = approvalDates[approvalDates.length - 1] ?? null;

  let leadTimeDays: number | null = null;
  if (requestDate && lastApprovalDate) {
    const diff = Math.round(
      (lastApprovalDate.getTime() - requestDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    leadTimeDays = diff >= 0 ? diff : 0;
  }

  const approvalAssignedStages = activeStages.length;
  const approvalCompletedStages = completedStages.length;
  const approvalProgressPct =
    normalizedStatus === "CLOSED_COMPLETED"
      ? 100
      : approvalAssignedStages > 0
        ? Math.round((approvalCompletedStages / approvalAssignedStages) * 100)
        : 0;

  const nextPending = normalizedStatus === "CLOSED_COMPLETED" ? null : (pendingStages[0] ?? null);

  const { movementCategory, isCrossDivision, isCrossCompany } = classifyMovement({
    reasonForAction,
    currentCompany: compCode.current,
    newCompany: compCode.next,
    currentDivision: division.current,
    newDivision: division.next,
    currentDepartment: department.current,
    newDepartment: department.next,
    currentLevel: level.current,
    newLevel: level.next,
  });

  const keyParts = [
    identity.nik.toLowerCase(),
    requestDate ? requestDate.toISOString().slice(0, 10) : "NO_DATE",
    (reasonForAction ?? "").toLowerCase(),
    (compCode.current ?? "").toLowerCase(),
    (compCode.next ?? "").toLowerCase(),
    (division.current ?? "").toLowerCase(),
    (division.next ?? "").toLowerCase(),
    (department.current ?? "").toLowerCase(),
    (department.next ?? "").toLowerCase(),
    (position.current ?? "").toLowerCase(),
    (position.next ?? "").toLowerCase(),
    (workLocation.current ?? "").toLowerCase(),
    (workLocation.next ?? "").toLowerCase(),
  ].join("|");

  const externalKey = crypto.createHash("sha256").update(keyParts).digest("hex");

  return {
    externalKey,
    employeeNik: identity.nik,
    employeeName: identity.name,
    requestDate,
    requestDateRaw,
    currentGroupBu: groupBu.current,
    newGroupBu: groupBu.next,
    currentCompanyCode: compCode.current,
    newCompanyCode: compCode.next,
    currentDivision: division.current,
    newDivision: division.next,
    currentDepartment: department.current,
    newDepartment: department.next,
    currentSection: section.current,
    newSection: section.next,
    currentPosition: position.current,
    newPosition: position.next,
    currentLevel: level.current,
    newLevel: level.next,
    currentSpv: spv.current,
    newSpv: spv.next,
    currentWorkLocation: workLocation.current,
    newWorkLocation: workLocation.next,
    currentHrbp: hrbp.current,
    newHrbp: hrbp.next,
    currentPointOfHiring: pointOfHiring.current,
    newPointOfHiring: pointOfHiring.next,
    currentBuHead,
    newBuHead,
    reasonForAction,
    movementCategory,
    isCrossDivision,
    isCrossCompany,
    picName,
    rawStatus,
    normalizedStatus,
    approvalTotalStages: approvals.length,
    approvalAssignedStages,
    approvalCompletedStages,
    approvalProgressPct,
    currentPendingStage: nextPending?.stageLabel ?? null,
    currentPendingApprover: nextPending?.approverName ?? null,
    firstApprovalDate,
    lastApprovalDate,
    leadTimeDays,
    rawPayload: row as Record<string, unknown>,
    approvals,
  };
}

function movementPriorityScore(item: NormalizedEmployeeMovement): number {
  const closedBoost = item.normalizedStatus === "CLOSED_COMPLETED" ? 1000 : 0;
  return closedBoost + item.approvalCompletedStages * 10 + item.approvalAssignedStages;
}

function resolveMovementRowAction(
  existingDbStatus: string | undefined,
  mode: WeSignSyncMode
): MovementRowAction {
  if (!existingDbStatus || mode === "replace") {
    return "INSERT";
  }
  if (mode === "smart_insert") {
    if (existingDbStatus === "CLOSED_COMPLETED" || existingDbStatus === "CANCELLED") {
      return "SKIP_CLOSED";
    }
    return "UPDATE_OPEN";
  }
  if (mode === "insert") {
    return "SKIP_CLOSED";
  }
  return "UPDATE_OPEN";
}

export async function ingestWeSignMovements(params: {
  rawRows: RawWeSignRow[];
  sourceSystem?: string;
  sourceFile?: string;
  mode?: WeSignSyncMode;
  dryRun?: boolean;
  sheetName?: string;
}): Promise<WeSignSyncSummary> {
  const sourceSystem = params.sourceSystem ?? "WESIGN";
  const sourceFile = params.sourceFile ?? null;
  const mode: WeSignSyncMode = params.mode ?? "smart_insert";
  const dryRun = Boolean(params.dryRun);

  const errors: Array<{ rowIndex: number; reason: string }> = [];
  const deduped = new Map<string, NormalizedEmployeeMovement>();
  let validNormalizedRows = 0;

  params.rawRows.forEach((raw, idx) => {
    try {
      const normalized = normalizeWeSignRow(raw);
      if (!normalized) {
        errors.push({ rowIndex: idx + 1, reason: "NIK / Nama Karyawan kosong atau tidak valid." });
        return;
      }
      validNormalizedRows++;
      const existing = deduped.get(normalized.externalKey);
      if (!existing || movementPriorityScore(normalized) >= movementPriorityScore(existing)) {
        deduped.set(normalized.externalKey, normalized);
      }
    } catch (err) {
      errors.push({
        rowIndex: idx + 1,
        reason: err instanceof Error ? err.message : "Gagal menormalisasi baris.",
      });
    }
  });

  const normalizedItems = Array.from(deduped.values());
  const duplicatesCollapsed = Math.max(0, validNormalizedRows - normalizedItems.length);
  const incompleteDraftRows = normalizedItems.filter(
    (item) => !item.requestDate && !item.reasonForAction
  ).length;

  if (dryRun) {
    const existingStatusMap = new Map<string, string>();
    if (mode !== "replace" && normalizedItems.length > 0) {
      const existingRows = await prisma.employeeMovement.findMany({
        where: { externalKey: { in: normalizedItems.map((i) => i.externalKey) } },
        select: { externalKey: true, normalizedStatus: true },
      });
      for (const row of existingRows) {
        existingStatusMap.set(row.externalKey, row.normalizedStatus);
      }
    }

    let wouldInsert = 0;
    let wouldUpdate = 0;
    let wouldSkipClosed = 0;

    const previewRows = normalizedItems.map((item) => {
      const action = resolveMovementRowAction(existingStatusMap.get(item.externalKey), mode);
      if (action === "INSERT") wouldInsert++;
      else if (action === "UPDATE_OPEN") wouldUpdate++;
      else wouldSkipClosed++;

      return {
        employeeNik: item.employeeNik,
        employeeName: item.employeeName,
        requestDate: item.requestDate ? item.requestDate.toISOString().slice(0, 10) : null,
        reasonForAction: item.reasonForAction,
        movementCategory: item.movementCategory,
        normalizedStatus: item.normalizedStatus,
        currentDivision: item.currentDivision,
        newDivision: item.newDivision,
        currentPosition: item.currentPosition,
        newPosition: item.newPosition,
        currentPendingStage: item.currentPendingStage,
        currentPendingApprover: item.currentPendingApprover,
        approvalProgressPct: item.approvalProgressPct,
        action,
      };
    });

    let wouldCancel = 0;
    if (mode === "smart_insert" && normalizedItems.length > 0) {
      wouldCancel = await prisma.employeeMovement.count({
        where: {
          sourceSystem,
          normalizedStatus: "OPEN_RUNNING",
          externalKey: { notIn: normalizedItems.map((i) => i.externalKey) },
        },
      });
    }

    return {
      receivedRows: params.rawRows.length,
      deduplicatedRows: normalizedItems.length,
      duplicatesCollapsed,
      incompleteDraftRows,
      inserted: wouldInsert,
      updated: wouldUpdate,
      cancelled: wouldCancel,
      skippedClosed: wouldSkipClosed,
      skipped: params.rawRows.length - normalizedItems.length + wouldSkipClosed,
      dryRun: true,
      mode,
      sheetName: params.sheetName,
      previewRows: previewRows.slice(0, 15),
      errors,
    };
  }

  let inserted = 0;
  let updated = 0;
  let cancelled = 0;
  let skippedClosed = 0;

  await prisma.$transaction(
    async (tx) => {
      if (mode === "replace") {
        await tx.employeeMovement.deleteMany({});
      }

      const existingStatusMap = new Map<string, string>();
      if (mode !== "replace" && normalizedItems.length > 0) {
        const existingRows = await tx.employeeMovement.findMany({
          where: { externalKey: { in: normalizedItems.map((i) => i.externalKey) } },
          select: { externalKey: true, normalizedStatus: true },
        });
        for (const row of existingRows) {
          existingStatusMap.set(row.externalKey, row.normalizedStatus);
        }
      }

      for (const item of normalizedItems) {
        const { approvals, externalKey, rawPayload, ...core } = item;
        const action = resolveMovementRowAction(existingStatusMap.get(externalKey), mode);

        if (action === "SKIP_CLOSED") {
          skippedClosed++;
          continue;
        }

        const recordData = {
          ...core,
          sourceSystem,
          sourceFile,
          rawPayload: rawPayload as Prisma.InputJsonValue,
          syncedAt: new Date(),
        };

        if (action === "INSERT") {
          const created = await tx.employeeMovement.create({
            data: {
              externalKey,
              ...recordData,
              approvals: {
                createMany: {
                  data: approvals,
                },
              },
            },
            select: { id: true },
          });
          if (created.id) inserted++;
        } else {
          const saved = await tx.employeeMovement.update({
            where: { externalKey },
            data: {
              ...recordData,
              approvals: {
                deleteMany: {},
                createMany: {
                  data: approvals,
                },
              },
            },
            select: { id: true },
          });
          if (saved.id) updated++;
        }
      }

      // Data OPEN_RUNNING yang sudah tidak ada di export penuh WeSign -> tandai CANCELLED (CLOSED_COMPLETED tetap aman)
      if (mode === "smart_insert" && normalizedItems.length > 0) {
        const cancelRes = await tx.employeeMovement.updateMany({
          where: {
            sourceSystem,
            normalizedStatus: "OPEN_RUNNING",
            externalKey: { notIn: normalizedItems.map((i) => i.externalKey) },
          },
          data: {
            normalizedStatus: "CANCELLED",
            rawStatus: "Cancelled (Dihapus dari WeSign)",
            syncedAt: new Date(),
          },
        });
        cancelled = cancelRes.count;
      }
    },
    { maxWait: 10000, timeout: 60000 }
  );

  return {
    receivedRows: params.rawRows.length,
    deduplicatedRows: normalizedItems.length,
    duplicatesCollapsed,
    incompleteDraftRows,
    inserted,
    updated,
    cancelled,
    skippedClosed,
    skipped: params.rawRows.length - normalizedItems.length + skippedClosed,
    dryRun: false,
    mode,
    sheetName: params.sheetName,
    errors,
  };
}

const STAGING_TTL_MS = 2 * 60 * 60 * 1000;

async function cleanupExpiredStagingBatches() {
  try {
    const cutoff = new Date(Date.now() - STAGING_TTL_MS);
    await prisma.weSignMovementStaging.updateMany({
      where: {
        status: "STAGED",
        createdAt: { lt: cutoff },
      },
      data: {
        status: "DISCARDED",
        rawRows: Prisma.DbNull,
        normalizedPreview: Prisma.DbNull,
      },
    });
  } catch {
    // Ignore background cleanup errors
  }
}

/**
 * Stages an uploaded WeSign file (Excel `.xlsx` or CSV) into PostgreSQL table
 * `wesign_movement_staging`, runs preprocessing + normalization + DB status checks
 * without modifying `employee_movements`, and returns `stagingBatchId` with a preview.
 */
export async function stageWeSignUpload(params: {
  fileBuffer: Buffer;
  fileName: string;
  mode?: WeSignSyncMode;
  sourceSystem?: string;
  createdBy?: string;
}): Promise<{
  stagingBatchId: string;
  detectedFormat: "xlsx" | "csv";
  sourceFile: string;
  summary: WeSignSyncSummary;
}> {
  await cleanupExpiredStagingBatches();

  const lowerName = params.fileName.toLowerCase();
  const isExcel = lowerName.endsWith(".xlsx") || isXlsxBuffer(params.fileBuffer);
  const detectedFormat: "xlsx" | "csv" = isExcel ? "xlsx" : "csv";

  let rawRows: RawWeSignRow[] = [];
  let sheetName: string | undefined;

  if (isExcel) {
    const parsed = parseRawWeSignXlsx(params.fileBuffer);
    rawRows = parsed.rawRows;
    sheetName = parsed.sheetName;
  } else {
    rawRows = parseRawWeSignCsv(params.fileBuffer.toString("utf8"));
  }

  if (!rawRows.length) {
    throw new Error("Tidak ada baris data valid yang ditemukan di file Excel/CSV WeSign.");
  }

  const mode: WeSignSyncMode = params.mode ?? "smart_insert";
  const sourceSystem = params.sourceSystem ?? "WESIGN";

  const summary = await ingestWeSignMovements({
    rawRows,
    sourceSystem,
    sourceFile: params.fileName,
    mode,
    dryRun: true,
    sheetName,
  });

  const staged = await prisma.weSignMovementStaging.create({
    data: {
      sourceSystem,
      sourceFile: params.fileName,
      detectedFormat,
      sheetName: sheetName ?? null,
      syncMode: mode,
      status: "STAGED",
      receivedRows: summary.receivedRows,
      deduplicatedRows: summary.deduplicatedRows,
      duplicatesCollapsed: summary.duplicatesCollapsed,
      incompleteDraftRows: summary.incompleteDraftRows,
      insertedCount: summary.inserted,
      updatedCount: summary.updated,
      skippedCount: summary.skipped,
      rawRows: rawRows as Prisma.InputJsonValue,
      normalizedPreview: (summary.previewRows ?? []) as Prisma.InputJsonValue,
      errors: summary.errors as Prisma.InputJsonValue,
      createdBy: params.createdBy ?? null,
    },
    select: { id: true },
  });

  return {
    stagingBatchId: staged.id,
    detectedFormat,
    sourceFile: params.fileName,
    summary: {
      ...summary,
      stagingBatchId: staged.id,
    },
  };
}

/**
 * Commits a batch from `wesign_movement_staging` into `employee_movements`
 * (default `smart_insert`: insert new, update OPEN_RUNNING, skip CLOSED_COMPLETED/CANCELLED),
 * then marks the staging batch as COMMITTED and prunes the heavy raw JSON payload.
 */
export async function commitStagedWeSignBatch(
  batchId: string,
  overrideMode?: WeSignSyncMode
): Promise<{
  sourceFile: string;
  detectedFormat: "xlsx" | "csv";
  mode: WeSignSyncMode;
  summary: WeSignSyncSummary;
}> {
  const safeId = batchId.trim();
  const staged = await prisma.weSignMovementStaging.findUnique({
    where: { id: safeId },
  });

  if (!staged || staged.status !== "STAGED" || !Array.isArray(staged.rawRows)) {
    throw new Error("Batch staging di wesign_movement_staging tidak ditemukan atau sudah diproses. Silakan upload ulang file Excel.");
  }

  const effectiveMode =
    overrideMode ?? (staged.syncMode as WeSignSyncMode) ?? "smart_insert";
  const rawRows = staged.rawRows as RawWeSignRow[];

  try {
    const summary = await ingestWeSignMovements({
      rawRows,
      sourceSystem: staged.sourceSystem,
      sourceFile: staged.sourceFile ?? undefined,
      mode: effectiveMode,
      dryRun: false,
      sheetName: staged.sheetName ?? undefined,
    });

    await prisma.weSignMovementStaging.update({
      where: { id: staged.id },
      data: {
        status: "COMMITTED",
        syncMode: effectiveMode,
        insertedCount: summary.inserted,
        updatedCount: summary.updated,
        skippedCount: summary.skipped,
        errors: summary.errors as Prisma.InputJsonValue,
        committedAt: new Date(),
        rawRows: Prisma.DbNull,
      },
    });

    return {
      sourceFile: staged.sourceFile ?? "wesign-staged.xlsx",
      detectedFormat: staged.detectedFormat === "csv" ? "csv" : "xlsx",
      mode: effectiveMode,
      summary: {
        ...summary,
        stagingBatchId: staged.id,
      },
    };
  } catch (err) {
    await prisma.weSignMovementStaging.update({
      where: { id: staged.id },
      data: {
        status: "FAILED",
        errors: [{ reason: err instanceof Error ? err.message : "Commit gagal" }] as Prisma.InputJsonValue,
      },
    }).catch(() => undefined);
    throw err;
  }
}

/**
 * Discards a staged batch inside `wesign_movement_staging` and frees its raw payload.
 */
export async function discardStagedWeSignBatch(batchId: string): Promise<void> {
  const safeId = batchId.trim();
  if (!safeId) return;
  await prisma.weSignMovementStaging.updateMany({
    where: { id: safeId, status: "STAGED" },
    data: {
      status: "DISCARDED",
      rawRows: Prisma.DbNull,
      normalizedPreview: Prisma.DbNull,
    },
  });
}

export interface MovementQueryFilters {
  status?: string;
  reason?: string;
  division?: string;
  pendingStage?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
}

export async function listEmployeeMovements(filters: MovementQueryFilters = {}) {
  const where: Prisma.EmployeeMovementWhereInput = {};

  if (filters.status && filters.status !== "ALL") {
    where.normalizedStatus = filters.status;
  }
  if (filters.reason && filters.reason !== "ALL") {
    where.reasonForAction = filters.reason;
  }
  if (filters.division && filters.division !== "ALL") {
    where.OR = [
      { newDivision: filters.division },
      { currentDivision: filters.division },
    ];
  }
  if (filters.pendingStage && filters.pendingStage !== "ALL") {
    where.currentPendingStage = filters.pendingStage;
  }
  if (filters.fromDate || filters.toDate) {
    where.requestDate = {
      ...(filters.fromDate ? { gte: new Date(filters.fromDate) } : {}),
      ...(filters.toDate ? { lte: new Date(filters.toDate) } : {}),
    };
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim();
    const searchClauses: Prisma.EmployeeMovementWhereInput[] = [
      { employeeNik: { contains: q, mode: "insensitive" } },
      { employeeName: { contains: q, mode: "insensitive" } },
      { currentPosition: { contains: q, mode: "insensitive" } },
      { newPosition: { contains: q, mode: "insensitive" } },
      { currentDepartment: { contains: q, mode: "insensitive" } },
      { newDepartment: { contains: q, mode: "insensitive" } },
      { picName: { contains: q, mode: "insensitive" } },
      { currentPendingApprover: { contains: q, mode: "insensitive" } },
    ];
    if (where.OR) {
      where.AND = [{ OR: where.OR }, { OR: searchClauses }];
      delete where.OR;
    } else {
      where.OR = searchClauses;
    }
  }

  return prisma.employeeMovement.findMany({
    where,
    include: {
      approvals: {
        orderBy: { stageOrder: "asc" },
      },
    },
    orderBy: [{ requestDate: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" }],
  });
}

export function computeMovementAnalytics(
  movements: Awaited<ReturnType<typeof listEmployeeMovements>>
) {
  const total = movements.length;
  const openCount = movements.filter((m) => m.normalizedStatus === "OPEN_RUNNING").length;
  const closedCount = movements.filter((m) => m.normalizedStatus === "CLOSED_COMPLETED").length;
  const crossDivisionCount = movements.filter((m) => m.isCrossDivision).length;
  const crossCompanyCount = movements.filter((m) => m.isCrossCompany).length;

  const leadTimes = movements
    .map((m) => m.leadTimeDays)
    .filter((d): d is number => typeof d === "number" && d >= 0);
  const avgLeadTimeDays =
    leadTimes.length > 0
      ? Math.round(leadTimes.reduce((sum, d) => sum + d, 0) / leadTimes.length)
      : null;

  const reasonCounts = new Map<string, number>();
  const bottleneckCounts = new Map<string, number>();
  const destinationDivisionCounts = new Map<string, number>();
  const monthlyCounts = new Map<string, { label: string; open: number; closed: number }>();

  for (const m of movements) {
    const reason = m.reasonForAction || "Tidak Tercantum";
    reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);

    if (m.normalizedStatus === "OPEN_RUNNING" && m.currentPendingStage) {
      bottleneckCounts.set(
        m.currentPendingStage,
        (bottleneckCounts.get(m.currentPendingStage) ?? 0) + 1
      );
    }

    const destDiv = m.newDivision || m.currentDivision;
    if (destDiv) {
      destinationDivisionCounts.set(destDiv, (destinationDivisionCounts.get(destDiv) ?? 0) + 1);
    }

    if (m.requestDate) {
      const d = new Date(m.requestDate);
      const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("id-ID", { month: "short", year: "2-digit", timeZone: "UTC" });
      const entry = monthlyCounts.get(ym) ?? { label, open: 0, closed: 0 };
      if (m.normalizedStatus === "CLOSED_COMPLETED") entry.closed++;
      else entry.open++;
      monthlyCounts.set(ym, entry);
    }
  }

  return {
    kpi: {
      total,
      openCount,
      closedCount,
      completionRatePct: total > 0 ? Math.round((closedCount / total) * 100) : 0,
      crossDivisionCount,
      crossCompanyCount,
      avgLeadTimeDays,
    },
    statusChart: [
      { name: "Closed Completed", value: closedCount, fill: "#10b981" },
      { name: "Open - Running", value: openCount, fill: "#f59e0b" },
    ].filter((d) => d.value > 0),
    reasonChart: Array.from(reasonCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    bottleneckChart: Array.from(bottleneckCounts.entries())
      .map(([stage, count]) => ({ stage, count }))
      .sort((a, b) => b.count - a.count),
    divisionChart: Array.from(destinationDivisionCounts.entries())
      .map(([division, count]) => ({ division, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    monthlyChart: Array.from(monthlyCounts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val),
  };
}

