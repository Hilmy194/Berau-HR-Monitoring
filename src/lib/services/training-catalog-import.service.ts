import "server-only";

import { prisma } from "@/lib/prisma";
import {
  normalizeCatalogRecord,
  type RealCatalogRawRow,
} from "@/lib/data/real-training-catalog";
import { isXlsxBuffer, readXlsxWorkbook } from "@/lib/utils/xlsx-reader";
import type { TrainingCatalogItem } from "@/lib/services/training-catalog.service";

export type CatalogImportMode = "upsert" | "replace";

export interface ParsedCatalogPreviewRow {
  rowNumber: number;
  id: string;
  entity: string;
  rawTitle: string;
  trainingTitle: string;
  category: string;
  vendor: string;
  trainingType: string;
  tnaStatus: string;
  skill: string;
  stemType: "STEM" | "Non-STEM";
  totalCost: number;
  budgetCode: string;
  scheduleDate: string;
  preAssessmentRequired: string;
  targetAudience: string;
  description: string;
  cost: number;
  flightCost: number;
  hotelCost: number;
  updCost: number;
  transportCost: number;
}

export interface CatalogImportResult {
  dryRun: boolean;
  mode: CatalogImportMode;
  fileName: string;
  detectedFormat: "xlsx" | "csv";
  sheetName: string | null;
  totalRowsRead: number;
  validRowsCount: number;
  insertedCount: number;
  updatedCount: number;
  deletedCount: number;
  duplicatesCollapsed: number;
  entityBreakdown: Record<string, number>;
  warnings: string[];
  errors: string[];
  previewRows: Array<
    ParsedCatalogPreviewRow & { action: "INSERT" | "UPDATE" }
  >;
}

const HEADER_ALIASES = {
  id: ["id", "kode", "code", "kode training", "id training", "catalog id"],
  entity: ["entitas", "entity", "pt", "company", "perusahaan"],
  rawTitle: [
    "nama kegiatan asli",
    "nama asli",
    "kegiatan asli",
    "raw title",
    "raw_title",
    "judul asli",
  ],
  trainingTitle: [
    "nama kegiatan standar",
    "nama standar",
    "kegiatan standar",
    "nama kegiatan",
    "judul pelatihan",
    "training title",
    "training_title",
    "title",
    "program pelatihan",
  ],
  category: ["kategori", "category"],
  vendor: ["vendor", "penyelenggara", "provider", "lembaga"],
  trainingType: [
    "inhouse/public/moda (sumber)",
    "inhouse/public/moda",
    "inhouse/public",
    "moda",
    "moda (sumber)",
    "training type",
    "training_type",
    "tipe pelatihan",
    "tipe",
  ],
  tnaStatus: [
    "tna/non tna (sumber)",
    "tna/non tna",
    "tna / non tna",
    "tna status",
    "tna_status",
    "sumber tna",
    "tna",
  ],
  skill: ["skill", "kompetensi", "bidang kompetensi", "competency"],
  stemType: ["stem", "stem/non-stem", "stem type", "stem_type", "klasifikasi"],
  totalCost: ["biaya", "estimasi biaya", "total biaya", "total cost", "total_cost", "cost"],
  budgetCode: ["budget code", "budget_code", "wbs", "cost center"],
  scheduleDate: ["jadwal", "tanggal", "schedule", "schedule_date", "batch"],
  preAssessmentRequired: ["pre-assessment", "pre assessment", "pre_assessment_required"],
  targetAudience: ["target audience", "target peserta", "peserta", "target_audience"],
  description: ["deskripsi", "description", "keterangan"],
} as const;

function normalizeHeaderCell(value: string): string {
  return value
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function parseDelimitedCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "";
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const semiCount = (firstLine.match(/;/g) ?? []).length;
  const delimiter = semiCount > commaCount ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '"') {
      if (inQuotes && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function findColumnIndex(headers: string[], aliases: readonly string[]): number {
  for (const alias of aliases) {
    const idx = headers.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

function detectHeaderRowIndex(rows: string[][]): number {
  const limit = Math.min(rows.length, 15);
  for (let r = 0; r < limit; r++) {
    const normalized = rows[r].map(normalizeHeaderCell);
    const hasId = findColumnIndex(normalized, HEADER_ALIASES.id) !== -1;
    const hasTitle =
      findColumnIndex(normalized, HEADER_ALIASES.trainingTitle) !== -1 ||
      findColumnIndex(normalized, HEADER_ALIASES.rawTitle) !== -1;
    if (hasId && hasTitle) return r;
  }
  return 0;
}

function parseNumericCell(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const digits = value.replace(/[^0-9.,-]/g, "").replace(/\./g, "").replace(",", ".");
  const parsed = Number(digits);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function parseTrainingCatalogBuffer(params: {
  buffer: Buffer;
  fileName: string;
}): {
  detectedFormat: "xlsx" | "csv";
  sheetName: string | null;
  rows: ParsedCatalogPreviewRow[];
  totalRowsRead: number;
  duplicatesCollapsed: number;
  warnings: string[];
  errors: string[];
} {
  const { buffer, fileName } = params;
  const isXlsx = isXlsxBuffer(buffer) || /\.xlsx$/i.test(fileName);

  let matrix: string[][] = [];
  let sheetName: string | null = null;
  let detectedFormat: "xlsx" | "csv" = "csv";

  if (isXlsx) {
    detectedFormat = "xlsx";
    const workbook = readXlsxWorkbook(buffer);
    if (!workbook.sheets.length) {
      throw new Error("File Excel (.xlsx) tidak memiliki worksheet yang dapat dibaca.");
    }
    const chosenSheet =
      workbook.sheets.find((sheet) => {
        if (!sheet.rows.length) return false;
        const headerIdx = detectHeaderRowIndex(sheet.rows);
        const hdr = sheet.rows[headerIdx]?.map(normalizeHeaderCell) ?? [];
        return (
          findColumnIndex(hdr, HEADER_ALIASES.id) !== -1 &&
          (findColumnIndex(hdr, HEADER_ALIASES.trainingTitle) !== -1 ||
            findColumnIndex(hdr, HEADER_ALIASES.rawTitle) !== -1)
        );
      }) ?? workbook.sheets[0];

    sheetName = chosenSheet.name;
    matrix = chosenSheet.rows;
  } else {
    matrix = parseDelimitedCsv(buffer.toString("utf8"));
  }

  if (matrix.length < 2) {
    throw new Error(
      "File kosong atau tidak berisi baris data katalog (minimal 1 baris header + 1 baris data)."
    );
  }

  const headerRowIdx = detectHeaderRowIndex(matrix);
  const headers = matrix[headerRowIdx].map(normalizeHeaderCell);

  const col = {
    id: findColumnIndex(headers, HEADER_ALIASES.id),
    entity: findColumnIndex(headers, HEADER_ALIASES.entity),
    rawTitle: findColumnIndex(headers, HEADER_ALIASES.rawTitle),
    trainingTitle: findColumnIndex(headers, HEADER_ALIASES.trainingTitle),
    category: findColumnIndex(headers, HEADER_ALIASES.category),
    vendor: findColumnIndex(headers, HEADER_ALIASES.vendor),
    trainingType: findColumnIndex(headers, HEADER_ALIASES.trainingType),
    tnaStatus: findColumnIndex(headers, HEADER_ALIASES.tnaStatus),
    skill: findColumnIndex(headers, HEADER_ALIASES.skill),
    stemType: findColumnIndex(headers, HEADER_ALIASES.stemType),
    totalCost: findColumnIndex(headers, HEADER_ALIASES.totalCost),
    budgetCode: findColumnIndex(headers, HEADER_ALIASES.budgetCode),
    scheduleDate: findColumnIndex(headers, HEADER_ALIASES.scheduleDate),
    preAssessmentRequired: findColumnIndex(headers, HEADER_ALIASES.preAssessmentRequired),
    targetAudience: findColumnIndex(headers, HEADER_ALIASES.targetAudience),
    description: findColumnIndex(headers, HEADER_ALIASES.description),
  };

  if (col.id === -1 || (col.trainingTitle === -1 && col.rawTitle === -1)) {
    throw new Error(
      "Header kolom tidak dikenali. Pastikan minimal terdapat kolom 'ID' dan 'Nama Kegiatan Standar' (atau 'Nama Kegiatan Asli')."
    );
  }

  const getCell = (row: string[], idx: number): string =>
    idx >= 0 && idx < row.length ? (row[idx] ?? "").trim() : "";

  const errors: string[] = [];
  const warnings: string[] = [];
  const deduped = new Map<string, ParsedCatalogPreviewRow>();
  let totalRowsRead = 0;
  let duplicatesCollapsed = 0;

  for (let i = headerRowIdx + 1; i < matrix.length; i++) {
    const rawCells = matrix[i];
    if (!rawCells || rawCells.every((c) => !c || !c.trim())) continue;

    totalRowsRead++;
    const excelRowNum = i + 1;
    const id = getCell(rawCells, col.id);
    const rawTitle = getCell(rawCells, col.rawTitle);
    const stdTitle = getCell(rawCells, col.trainingTitle);
    const resolvedTitle = stdTitle || rawTitle;

    if (!id) {
      errors.push(`Baris ${excelRowNum}: Kolom ID kosong, baris dilewati.`);
      continue;
    }
    if (!resolvedTitle) {
      errors.push(`Baris ${excelRowNum} (${id}): Nama Kegiatan Standar / Asli kosong, baris dilewati.`);
      continue;
    }

    const stemCell = getCell(rawCells, col.stemType);
    const explicitStem =
      /^stem$/i.test(stemCell)
        ? "STEM"
        : /^non[-\s]?stem$/i.test(stemCell)
        ? "Non-STEM"
        : undefined;

    const rawInput: RealCatalogRawRow = {
      id,
      entity: getCell(rawCells, col.entity),
      rawTitle: rawTitle || resolvedTitle,
      trainingTitle: resolvedTitle,
      category: getCell(rawCells, col.category) || "Training",
      vendor: getCell(rawCells, col.vendor) || "Internal",
      trainingType: getCell(rawCells, col.trainingType) || "Public",
      tnaStatus: getCell(rawCells, col.tnaStatus) || "TNA",
      skill: getCell(rawCells, col.skill) || undefined,
      stemType: explicitStem,
      totalCost: parseNumericCell(getCell(rawCells, col.totalCost)),
      budgetCode: getCell(rawCells, col.budgetCode) || undefined,
      scheduleDate: getCell(rawCells, col.scheduleDate) || undefined,
      preAssessmentRequired: getCell(rawCells, col.preAssessmentRequired) || undefined,
      targetAudience: getCell(rawCells, col.targetAudience) || undefined,
      description: getCell(rawCells, col.description) || undefined,
    };

    const normalized = normalizeCatalogRecord(rawInput);

    if (deduped.has(normalized.id)) {
      duplicatesCollapsed++;
      warnings.push(
        `Baris ${excelRowNum}: ID duplikat '${normalized.id}' di dalam file; menggunakan data baris terakhir.`
      );
    }

    deduped.set(normalized.id, {
      rowNumber: excelRowNum,
      ...normalized,
    });
  }

  return {
    detectedFormat,
    sheetName,
    rows: Array.from(deduped.values()),
    totalRowsRead,
    duplicatesCollapsed,
    warnings,
    errors,
  };
}

export async function importTrainingCatalogFromBuffer(params: {
  buffer: Buffer;
  fileName: string;
  mode: CatalogImportMode;
  dryRun: boolean;
}): Promise<CatalogImportResult> {
  const parsed = parseTrainingCatalogBuffer({
    buffer: params.buffer,
    fileName: params.fileName,
  });

  if (parsed.rows.length === 0) {
    throw new Error(
      parsed.errors[0] ||
        "Tidak ada baris katalog valid yang berhasil dibaca dari file."
    );
  }

  const existingIds = new Set(
    (
      await prisma.trainingCatalog.findMany({
        select: { id: true },
      })
    ).map((r) => r.id)
  );

  const uploadedIdSet = new Set(parsed.rows.map((r) => r.id));
  const entityBreakdown: Record<string, number> = {};
  let insertedCount = 0;
  let updatedCount = 0;

  const previewRows = parsed.rows.map((row) => {
    const exists = existingIds.has(row.id);
    if (exists) updatedCount++;
    else insertedCount++;
    entityBreakdown[row.entity] = (entityBreakdown[row.entity] ?? 0) + 1;
    return {
      ...row,
      action: exists ? ("UPDATE" as const) : ("INSERT" as const),
    };
  });

  const deletedCount =
    params.mode === "replace"
      ? Array.from(existingIds).filter((id) => !uploadedIdSet.has(id)).length
      : 0;

  if (!params.dryRun) {
    await prisma.$transaction(async (tx) => {
      if (params.mode === "replace") {
        await tx.trainingCatalog.deleteMany({
          where: {
            id: { notIn: Array.from(uploadedIdSet) },
          },
        });
      }

      for (const row of parsed.rows) {
        const dbData = {
          entity: row.entity,
          rawTitle: row.rawTitle,
          trainingTitle: row.trainingTitle,
          category: row.category,
          skill: row.skill,
          stemType: row.stemType,
          trainingType: row.trainingType,
          tnaStatus: row.tnaStatus,
          vendor: row.vendor,
          cost: row.cost,
          flightCost: row.flightCost,
          hotelCost: row.hotelCost,
          updCost: row.updCost,
          transportCost: row.transportCost,
          totalCost: row.totalCost,
          budgetCode: row.budgetCode,
          scheduleDate: row.scheduleDate,
          preAssessmentRequired: row.preAssessmentRequired,
          targetAudience: row.targetAudience,
          description: row.description,
        };

        await tx.trainingCatalog.upsert({
          where: { id: row.id },
          create: { id: row.id, ...dbData },
          update: dbData,
        });
      }
    });
  }

  return {
    dryRun: params.dryRun,
    mode: params.mode,
    fileName: params.fileName,
    detectedFormat: parsed.detectedFormat,
    sheetName: parsed.sheetName,
    totalRowsRead: parsed.totalRowsRead,
    validRowsCount: parsed.rows.length,
    insertedCount,
    updatedCount,
    deletedCount,
    duplicatesCollapsed: parsed.duplicatesCollapsed,
    entityBreakdown,
    warnings: parsed.warnings,
    errors: parsed.errors,
    previewRows,
  };
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTrainingCatalogCsv(items: TrainingCatalogItem[]): string {
  const headers = [
    "ID",
    "Entitas",
    "Nama Kegiatan Asli",
    "Nama Kegiatan Standar",
    "Kategori",
    "Vendor",
    "Inhouse/Public/Moda (Sumber)",
    "TNA/Non TNA (Sumber)",
  ];
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...items.map((item) =>
      [
        item.id,
        item.entity,
        item.rawTitle || item.trainingTitle,
        item.trainingTitle,
        item.category,
        item.vendor,
        item.trainingType,
        item.tnaStatus,
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}
