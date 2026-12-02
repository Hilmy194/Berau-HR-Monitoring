import { prisma } from "../prisma";
import {
  RAW_REAL_TRAINING_CATALOG,
  normalizeCatalogRecord,
} from "../data/real-training-catalog";

export type StemType = "STEM" | "Non-STEM";
export type TrainingType = "Inhouse" | "Public" | "Outhouse";
export type PreAssessmentType =
  | "Wajib - Online Pre-Test SMKP"
  | "Wajib - Self-Assessment Competency Radar"
  | "Wajib - Technical Baseline Exam"
  | "Opsional - Pre-Training Survey"
  | "Tidak Ada Pre-Assessment"
  | string;

export interface TrainingCatalogItem {
  id: string;
  entity: string; // BC | MTL
  rawTitle: string; // Nama Kegiatan Asli
  trainingTitle: string; // Nama Kegiatan Standar
  category: string; // Sertifikasi | Non Sertifikasi | Semi Sertifikasi | Training | Seminar
  skill: string;
  stemType: StemType;
  trainingType: TrainingType; // Inhouse | Public | Outhouse
  tnaStatus: string; // TNA | NON TNA
  vendor: string;
  cost: number; // Training Fee (IDR)
  flightCost: number; // Tiket Pesawat
  hotelCost: number; // Hotel
  updCost: number; // UPD / Uang Saku
  transportCost: number; // Transportasi Lokal
  totalCost: number; // Total Biaya (IDR)
  budgetCode: string; // WBS / Cost Center
  date: string; // Tanggal / Batch Pelaksanaan
  preAssessmentRequired: PreAssessmentType;
  targetAudience: string;
  description: string;
}

export type TrainingRequestStatus =
  | "PENDING_LEADER_APPROVAL"
  | "APPROVED_BY_LEADER"
  | "REJECTED_BY_LEADER"
  | "REGISTERED"
  | "COMPLETED";

export type TrainingRequestSource =
  | "AI_RECOMMENDED"
  | "LEADER_ASSIGNED"
  | "EMPLOYEE_INITIATED";

export interface EmployeeTrainingRequest {
  id: string;
  employeePersonnelNumber: string;
  employeeName: string;
  department: string;
  catalogItemId?: string;
  trainingTitle: string;
  skill: string;
  stemType: StemType;
  trainingType: TrainingType;
  vendor: string;
  totalCost: number;
  budgetCode: string;
  scheduleDate: string;
  preAssessmentRequired: PreAssessmentType;
  preAssessmentNotes?: string;
  source: TrainingRequestSource;
  status: TrainingRequestStatus;
  leaderNotes?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export const REAL_TRAINING_CATALOG: TrainingCatalogItem[] =
  RAW_REAL_TRAINING_CATALOG.map((row) => ({
    ...normalizeCatalogRecord(row),
    date: normalizeCatalogRecord(row).scheduleDate,
  }));

/** Deprecated alias kept only for backward compatibility with existing imports */
export const DUMMY_TRAINING_CATALOG: TrainingCatalogItem[] = REAL_TRAINING_CATALOG;

const INITIAL_REQUESTS: EmployeeTrainingRequest[] = [];

const globalForCatalog = globalThis as unknown as {
  inMemoryTrainingRequests?: EmployeeTrainingRequest[];
};

export function getRequestsStore(): EmployeeTrainingRequest[] {
  if (!globalForCatalog.inMemoryTrainingRequests) {
    globalForCatalog.inMemoryTrainingRequests = [...INITIAL_REQUESTS];
  }
  return globalForCatalog.inMemoryTrainingRequests;
}

export interface TrainingCatalogFilters {
  entity?: string;
  category?: string;
  tnaStatus?: string;
  stemType?: string;
  skill?: string;
  trainingType?: string;
  search?: string;
}

function applyCatalogFilters(
  items: TrainingCatalogItem[],
  filters?: TrainingCatalogFilters
): TrainingCatalogItem[] {
  let result = [...items];
  if (filters?.entity && filters.entity !== "ALL") {
    result = result.filter(
      (r) => r.entity.toLowerCase() === filters.entity?.toLowerCase()
    );
  }
  if (filters?.category && filters.category !== "ALL") {
    result = result.filter(
      (r) => r.category.toLowerCase() === filters.category?.toLowerCase()
    );
  }
  if (filters?.tnaStatus && filters.tnaStatus !== "ALL") {
    result = result.filter(
      (r) => r.tnaStatus.toLowerCase() === filters.tnaStatus?.toLowerCase()
    );
  }
  if (filters?.stemType && filters.stemType !== "ALL") {
    result = result.filter(
      (r) => r.stemType.toLowerCase() === filters.stemType?.toLowerCase()
    );
  }
  if (filters?.skill && filters.skill !== "ALL") {
    result = result.filter(
      (r) => r.skill.toLowerCase() === filters.skill?.toLowerCase()
    );
  }
  if (filters?.trainingType && filters.trainingType !== "ALL") {
    result = result.filter(
      (r) => r.trainingType.toLowerCase() === filters.trainingType?.toLowerCase()
    );
  }
  if (filters?.search) {
    const q = filters.search.toLowerCase().trim();
    result = result.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.trainingTitle.toLowerCase().includes(q) ||
        r.rawTitle.toLowerCase().includes(q) ||
        r.vendor.toLowerCase().includes(q) ||
        r.skill.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.entity.toLowerCase().includes(q)
    );
  }
  return result;
}

/** Return all training catalog items from PostgreSQL (or real dataset fallback) */
export async function listTrainingCatalog(
  filters?: TrainingCatalogFilters
): Promise<TrainingCatalogItem[]> {
  try {
    const dbRows = await prisma.trainingCatalog.findMany({
      orderBy: [{ entity: "asc" }, { id: "asc" }],
    });
    if (dbRows && dbRows.length > 0) {
      return applyCatalogFilters(dbRows.map(mapDbCatalogToItem), filters);
    }
  } catch (err) {
    console.warn("DB training_catalog query fallback to static real catalog:", err);
  }

  return applyCatalogFilters(REAL_TRAINING_CATALOG, filters);
}

/** Get single training item by ID */
export async function getTrainingCatalogItemById(
  id: string
): Promise<TrainingCatalogItem | undefined> {
  try {
    const row = await prisma.trainingCatalog.findUnique({ where: { id } });
    if (row) return mapDbCatalogToItem(row);
  } catch {
    // ignore and fallback
  }
  return REAL_TRAINING_CATALOG.find((c) => c.id === id);
}

/** Find best catalog match based on skill or gap keywords against the real catalog */
export function findBestCatalogMatchForSkill(skillName: string): TrainingCatalogItem {
  const lower = skillName.toLowerCase();

  const findByPattern = (pattern: RegExp) =>
    REAL_TRAINING_CATALOG.find((c) =>
      pattern.test(`${c.trainingTitle} ${c.rawTitle} ${c.skill}`.toLowerCase())
    );

  if (/mine|spry|minescape|minex|planning/.test(lower)) {
    return findByPattern(/minescape|minex|project planning/) ?? REAL_TRAINING_CATALOG[0];
  }
  if (/geotek|slope|lereng|rock|irms/.test(lower)) {
    return findByPattern(/irms|deep drilling/) ?? REAL_TRAINING_CATALOG[0];
  }
  if (/pom|pop|smkp|safety|k3|investigasi|insiden/.test(lower)) {
    return findByPattern(/\bpop\b|\bpom\b|ahli k3|investigasi/) ?? REAL_TRAINING_CATALOG[0];
  }
  if (/lead|ecdp|manajerial|strategis|talent|executive/.test(lower)) {
    return (
      findByPattern(/managing the organization talent|ecdp|leadership to high performance/) ??
      REAL_TRAINING_CATALOG[0]
    );
  }
  if (/coach|team|supervis|conflict|problem/.test(lower)) {
    return (
      findByPattern(/leader as a coach|conflict management|hr supervisor/) ??
      REAL_TRAINING_CATALOG[0]
    );
  }
  if (/ai|python|data|digital|excel|six sigma/.test(lower)) {
    return findByPattern(/ai catalyst|excel|six sigma/) ?? REAL_TRAINING_CATALOG[0];
  }
  if (/env|lingkungan|rehab|esg|reklamasi|plb3|climate/.test(lower)) {
    return findByPattern(/reklamasi|plb3|climate/) ?? REAL_TRAINING_CATALOG[0];
  }
  if (/audit|fraud|risk|qrmp|hukum|legal|pmbok/.test(lower)) {
    return findByPattern(/qrmp|internal audit|fraud|pmbok/) ?? REAL_TRAINING_CATALOG[0];
  }
  if (/mpp|pensiun|retire|farming|perikanan/.test(lower)) {
    return findByPattern(/\bmpp\b/) ?? REAL_TRAINING_CATALOG[0];
  }

  return REAL_TRAINING_CATALOG[0];
}

/** List all employee training requests */
export async function listEmployeeTrainingRequests(
  employeePersonnelNumber?: string
): Promise<EmployeeTrainingRequest[]> {
  const store = getRequestsStore();

  try {
    const query = employeePersonnelNumber
      ? `SELECT * FROM employee_training_requests WHERE employee_personnel_number = $1 ORDER BY submitted_at DESC`
      : `SELECT * FROM employee_training_requests ORDER BY submitted_at DESC`;

    const dbRows = employeePersonnelNumber
      ? await prisma.$queryRawUnsafe<any[]>(query, employeePersonnelNumber)
      : await prisma.$queryRawUnsafe<any[]>(query);

    if (dbRows && dbRows.length > 0) {
      const dbItems = dbRows.map(mapDbRequestToItem);
      for (const item of dbItems) {
        const idx = store.findIndex((r) => r.id.toLowerCase() === item.id.toLowerCase());
        if (idx !== -1) {
          store[idx] = item;
        } else {
          store.push(item);
        }
      }
      return dbItems;
    }
  } catch (err) {
    console.warn("DB employee_training_requests query fallback to in-memory:", err);
  }

  if (employeePersonnelNumber) {
    return store.filter(
      (r) => r.employeePersonnelNumber.toLowerCase() === employeePersonnelNumber.toLowerCase()
    );
  }
  return store;
}

/** Get single training request by ID */
export async function getEmployeeTrainingRequestById(
  id: string
): Promise<EmployeeTrainingRequest | null> {
  const cleanId = id.trim();
  try {
    const dbRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM employee_training_requests WHERE id = $1 OR LOWER(id) = LOWER($1)`,
      cleanId
    );
    if (dbRows && dbRows.length > 0) {
      const item = mapDbRequestToItem(dbRows[0]);
      const store = getRequestsStore();
      const idx = store.findIndex((r) => r.id.toLowerCase() === cleanId.toLowerCase());
      if (idx !== -1) store[idx] = item;
      else store.unshift(item);
      return item;
    }
  } catch (err) {
    console.warn("DB getEmployeeTrainingRequestById fallback to in-memory:", err);
  }

  const store = getRequestsStore();
  return store.find((r) => r.id.toLowerCase() === cleanId.toLowerCase()) || null;
}

/** Create a new employee training request */
export async function createEmployeeTrainingRequest(params: {
  employeePersonnelNumber: string;
  employeeName: string;
  department: string;
  catalogItemId: string;
  preAssessmentNotes?: string;
  source?: TrainingRequestSource;
}): Promise<EmployeeTrainingRequest> {
  const catalogItem = await getTrainingCatalogItemById(params.catalogItemId);
  if (!catalogItem) {
    throw new Error(`Katalog training dengan ID ${params.catalogItemId} tidak ditemukan.`);
  }

  const id = `REQ-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000)}`;
  const now = new Date().toISOString();

  const newRequest: EmployeeTrainingRequest = {
    id,
    employeePersonnelNumber: params.employeePersonnelNumber,
    employeeName: params.employeeName,
    department: params.department,
    catalogItemId: catalogItem.id,
    trainingTitle: catalogItem.trainingTitle,
    skill: catalogItem.skill,
    stemType: catalogItem.stemType,
    trainingType: catalogItem.trainingType,
    vendor: catalogItem.vendor,
    totalCost: catalogItem.totalCost,
    budgetCode: catalogItem.budgetCode,
    scheduleDate: catalogItem.date,
    preAssessmentRequired: catalogItem.preAssessmentRequired,
    preAssessmentNotes: params.preAssessmentNotes || "",
    source: params.source || "EMPLOYEE_INITIATED",
    status: "PENDING_LEADER_APPROVAL",
    submittedAt: now,
  };

  try {
    await prisma.$executeRawUnsafe(
      `INSERT INTO employee_training_requests (
        id, employee_personnel_number, employee_name, department,
        catalog_item_id, training_title, skill, stem_type, training_type,
        vendor, total_cost, budget_code, schedule_date, pre_assessment_required,
        pre_assessment_notes, source, status, submitted_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW(), NOW()
      )`,
      newRequest.id,
      newRequest.employeePersonnelNumber,
      newRequest.employeeName,
      newRequest.department,
      newRequest.catalogItemId,
      newRequest.trainingTitle,
      newRequest.skill,
      newRequest.stemType,
      newRequest.trainingType,
      newRequest.vendor,
      newRequest.totalCost,
      newRequest.budgetCode,
      newRequest.scheduleDate,
      newRequest.preAssessmentRequired,
      newRequest.preAssessmentNotes || "",
      newRequest.source,
      newRequest.status
    );
  } catch (err) {
    console.warn("DB insert employee_training_requests fallback to in-memory:", err);
  }

  const store = getRequestsStore();
  store.unshift(newRequest);
  return newRequest;
}

/** Update status of training request (Approve / Reject) */
export async function updateTrainingRequestStatus(
  id: string,
  status: "APPROVED_BY_LEADER" | "REJECTED_BY_LEADER",
  leaderNotes?: string,
  reviewerName?: string
): Promise<EmployeeTrainingRequest | null> {
  const cleanId = id.trim();
  const now = new Date().toISOString();

  try {
    await prisma.$executeRawUnsafe(
      `UPDATE employee_training_requests 
       SET status = $1, leader_notes = $2, reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW()
       WHERE id = $4 OR LOWER(id) = LOWER($4)`,
      status,
      leaderNotes ?? null,
      reviewerName ?? "Leader / Atasan",
      cleanId
    );

    const dbRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM employee_training_requests WHERE id = $1 OR LOWER(id) = LOWER($1)`,
      cleanId
    );

    if (dbRows && dbRows.length > 0) {
      const updatedItem = mapDbRequestToItem(dbRows[0]);
      const store = getRequestsStore();
      const idx = store.findIndex((r) => r.id.toLowerCase() === cleanId.toLowerCase());
      if (idx !== -1) {
        store[idx] = updatedItem;
      } else {
        store.unshift(updatedItem);
      }
      return updatedItem;
    }
  } catch (err) {
    console.warn("DB update employee_training_requests fallback to in-memory:", err);
  }

  const store = getRequestsStore();
  const idx = store.findIndex((r) => r.id.toLowerCase() === cleanId.toLowerCase());
  if (idx !== -1) {
    store[idx] = {
      ...store[idx],
      status,
      leaderNotes: leaderNotes !== undefined ? leaderNotes : store[idx].leaderNotes,
      reviewedBy: reviewerName ?? "Leader / Atasan",
      reviewedAt: now,
    };
    return store[idx];
  }

  return null;
}

/** Update an employee's pending training request (catalog item / pre-assessment notes) */
export async function updateEmployeeTrainingRequest(
  id: string,
  params: {
    catalogItemId?: string;
    preAssessmentNotes?: string;
  }
): Promise<EmployeeTrainingRequest | null> {
  const cleanId = id.trim();
  const existing = await getEmployeeTrainingRequestById(cleanId);
  if (!existing) return null;

  const catalogItem = params.catalogItemId
    ? await getTrainingCatalogItemById(params.catalogItemId)
    : existing.catalogItemId
    ? await getTrainingCatalogItemById(existing.catalogItemId)
    : undefined;

  if (params.catalogItemId && !catalogItem) {
    throw new Error(`Katalog training dengan ID ${params.catalogItemId} tidak ditemukan.`);
  }

  const nextCatalogId = catalogItem?.id ?? existing.catalogItemId;
  const nextTitle = catalogItem?.trainingTitle ?? existing.trainingTitle;
  const nextSkill = catalogItem?.skill ?? existing.skill;
  const nextStemType = catalogItem?.stemType ?? existing.stemType;
  const nextTrainingType = catalogItem?.trainingType ?? existing.trainingType;
  const nextVendor = catalogItem?.vendor ?? existing.vendor;
  const nextCost = catalogItem?.totalCost ?? existing.totalCost;
  const nextBudgetCode = catalogItem?.budgetCode ?? existing.budgetCode;
  const nextScheduleDate = catalogItem?.date ?? existing.scheduleDate;
  const nextPreAssessReq = catalogItem?.preAssessmentRequired ?? existing.preAssessmentRequired;
  const nextNotes =
    params.preAssessmentNotes !== undefined
      ? params.preAssessmentNotes
      : existing.preAssessmentNotes ?? "";

  try {
    await prisma.$executeRawUnsafe(
      `UPDATE employee_training_requests
       SET catalog_item_id = $1,
           training_title = $2,
           skill = $3,
           stem_type = $4,
           training_type = $5,
           vendor = $6,
           total_cost = $7,
           budget_code = $8,
           schedule_date = $9,
           pre_assessment_required = $10,
           pre_assessment_notes = $11,
           updated_at = NOW()
       WHERE id = $12 OR LOWER(id) = LOWER($12)`,
      nextCatalogId ?? null,
      nextTitle,
      nextSkill,
      nextStemType,
      nextTrainingType,
      nextVendor,
      nextCost,
      nextBudgetCode,
      nextScheduleDate,
      nextPreAssessReq,
      nextNotes,
      cleanId
    );

    const dbRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM employee_training_requests WHERE id = $1 OR LOWER(id) = LOWER($1)`,
      cleanId
    );
    if (dbRows && dbRows.length > 0) {
      const updated = mapDbRequestToItem(dbRows[0]);
      const store = getRequestsStore();
      const idx = store.findIndex((r) => r.id.toLowerCase() === cleanId.toLowerCase());
      if (idx !== -1) store[idx] = updated;
      else store.unshift(updated);
      return updated;
    }
  } catch (err) {
    console.warn("DB updateEmployeeTrainingRequest fallback to in-memory:", err);
  }

  const store = getRequestsStore();
  const idx = store.findIndex((r) => r.id.toLowerCase() === cleanId.toLowerCase());
  if (idx !== -1) {
    store[idx] = {
      ...store[idx],
      catalogItemId: nextCatalogId,
      trainingTitle: nextTitle,
      skill: nextSkill,
      stemType: nextStemType,
      trainingType: nextTrainingType,
      vendor: nextVendor,
      totalCost: nextCost,
      budgetCode: nextBudgetCode,
      scheduleDate: nextScheduleDate,
      preAssessmentRequired: nextPreAssessReq,
      preAssessmentNotes: nextNotes,
    };
    return store[idx];
  }
  return null;
}

/** Delete/cancel an employee training request */
export async function deleteEmployeeTrainingRequest(id: string): Promise<boolean> {
  const cleanId = id.trim();
  let deletedFromDb = false;

  try {
    const affected = await prisma.$executeRawUnsafe(
      `DELETE FROM employee_training_requests WHERE id = $1 OR LOWER(id) = LOWER($1)`,
      cleanId
    );
    deletedFromDb = Number(affected) > 0;
  } catch (err) {
    console.warn("DB deleteEmployeeTrainingRequest fallback to in-memory:", err);
  }

  const store = getRequestsStore();
  const idx = store.findIndex((r) => r.id.toLowerCase() === cleanId.toLowerCase());
  if (idx !== -1) {
    store.splice(idx, 1);
    return true;
  }
  return deletedFromDb;
}

/** Replace legacy dummy catalog rows and upsert the real training catalog into PostgreSQL */
export async function seedTrainingCatalogTable(options?: { replaceLegacyDummy?: boolean }): Promise<{ count: number }> {
  const replaceLegacy = options?.replaceLegacyDummy !== false;
  await prisma.$transaction(async (tx) => {
    if (replaceLegacy) {
      await tx.trainingCatalog.deleteMany({
        where: { id: { startsWith: "TRN-BC-" } },
      });
    }

    for (const item of REAL_TRAINING_CATALOG) {
      await tx.trainingCatalog.upsert({
        where: { id: item.id },
        create: {
          id: item.id,
          entity: item.entity,
          rawTitle: item.rawTitle,
          trainingTitle: item.trainingTitle,
          category: item.category,
          skill: item.skill,
          stemType: item.stemType,
          trainingType: item.trainingType,
          tnaStatus: item.tnaStatus,
          vendor: item.vendor,
          cost: item.cost,
          flightCost: item.flightCost,
          hotelCost: item.hotelCost,
          updCost: item.updCost,
          transportCost: item.transportCost,
          totalCost: item.totalCost,
          budgetCode: item.budgetCode,
          scheduleDate: item.date,
          preAssessmentRequired: item.preAssessmentRequired,
          targetAudience: item.targetAudience,
          description: item.description,
        },
        update: {
          entity: item.entity,
          rawTitle: item.rawTitle,
          trainingTitle: item.trainingTitle,
          category: item.category,
          skill: item.skill,
          stemType: item.stemType,
          trainingType: item.trainingType,
          tnaStatus: item.tnaStatus,
          vendor: item.vendor,
          budgetCode: item.budgetCode,
          preAssessmentRequired: item.preAssessmentRequired,
          targetAudience: item.targetAudience,
          description: item.description,
        },
      });
    }
  });

  return { count: REAL_TRAINING_CATALOG.length };
}

export function mapDbCatalogToItem(row: any): TrainingCatalogItem {
  return {
    id: row.id,
    entity: row.entity ?? (String(row.id).startsWith("MTL") ? "MTL" : "BC"),
    rawTitle: row.rawTitle ?? row.raw_title ?? row.trainingTitle ?? row.training_title,
    trainingTitle: row.trainingTitle ?? row.training_title,
    category: row.category ?? "Training",
    skill: row.skill,
    stemType: (row.stemType ?? row.stem_type) as StemType,
    trainingType: (row.trainingType ?? row.training_type) as TrainingType,
    tnaStatus: row.tnaStatus ?? row.tna_status ?? "TNA",
    vendor: row.vendor,
    cost: Number(row.cost ?? 0),
    flightCost: Number(row.flightCost ?? row.flight_cost ?? 0),
    hotelCost: Number(row.hotelCost ?? row.hotel_cost ?? 0),
    updCost: Number(row.updCost ?? row.upd_cost ?? 0),
    transportCost: Number(row.transportCost ?? row.transport_cost ?? 0),
    totalCost: Number(row.totalCost ?? row.total_cost ?? 0),
    budgetCode: row.budgetCode ?? row.budget_code ?? "TNA-2026",
    date: row.scheduleDate ?? row.schedule_date ?? "Sesuai Jadwal 2026",
    preAssessmentRequired:
      (row.preAssessmentRequired ?? row.pre_assessment_required ?? "Opsional - Pre-Training Survey") as PreAssessmentType,
    targetAudience: row.targetAudience ?? row.target_audience ?? "Karyawan",
    description: row.description || "",
  };
}

function mapDbRequestToItem(row: any): EmployeeTrainingRequest {
  return {
    id: row.id,
    employeePersonnelNumber: row.employee_personnel_number,
    employeeName: row.employee_name,
    department: row.department,
    catalogItemId: row.catalog_item_id,
    trainingTitle: row.training_title,
    skill: row.skill,
    stemType: row.stem_type as StemType,
    trainingType: row.training_type as TrainingType,
    vendor: row.vendor,
    totalCost: Number(row.total_cost),
    budgetCode: row.budget_code,
    scheduleDate: row.schedule_date,
    preAssessmentRequired: row.pre_assessment_required as PreAssessmentType,
    preAssessmentNotes: row.pre_assessment_notes || "",
    source: row.source as TrainingRequestSource,
    status: row.status as TrainingRequestStatus,
    leaderNotes: row.leader_notes || undefined,
    submittedAt: row.submitted_at ? new Date(row.submitted_at).toISOString() : new Date().toISOString(),
    reviewedAt: row.reviewed_at ? new Date(row.reviewed_at).toISOString() : undefined,
    reviewedBy: row.reviewed_by || undefined,
  };
}
