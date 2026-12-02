import crypto from "crypto";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE } from "@/lib/workspaces";
import {
  commitStagedWeSignBatch,
  computeMovementAnalytics,
  discardStagedWeSignBatch,
  ingestWeSignMovements,
  listEmployeeMovements,
  parseRawWeSignCsv,
  stageWeSignUpload,
  type RawWeSignRow,
  type WeSignSyncMode,
} from "@/lib/services/employee-movement.service";
import { isXlsxBuffer } from "@/lib/utils/xlsx-reader";

export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

function extractApiKey(request: Request): string | null {
  const headerKey = request.headers.get("x-api-key")?.trim();
  if (headerKey) return headerKey;
  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, "").trim();
  }
  return null;
}

function timingSafeMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function authorizeRequest(
  request: Request,
  accessLevel: "VIEWER" | "EDITOR"
): Promise<{ ok: true; actor: string; isMachine: boolean; userId?: string } | { ok: false; status: number; error: string }> {
  const expectedKey = process.env.WESIGN_API_KEY?.trim();
  const providedKey = extractApiKey(request);

  if (providedKey) {
    if (!expectedKey) {
      return { ok: false, status: 403, error: "WESIGN_API_KEY belum dikonfigurasi di server." };
    }
    if (!timingSafeMatch(providedKey, expectedKey)) {
      return { ok: false, status: 401, error: "API Key WeSign tidak valid." };
    }
    return { ok: true, actor: "wesign-api-client", isMachine: true };
  }

  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return { ok: false, status: 401, error: "Unauthorized. Gunakan session login atau header x-api-key." };
  }

  const permitted = await canAccessWorkspace(
    session.user.id,
    session.user.role,
    WORKSPACE.ORGANIZATION_DEVELOPMENT,
    accessLevel
  );
  if (!permitted) {
    return { ok: false, status: 403, error: "Akses workspace Organization Development diperlukan." };
  }

  return {
    ok: true,
    actor: session.user.name ?? session.user.email ?? session.user.id,
    isMachine: false,
    userId: session.user.id,
  };
}

function csvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: Request) {
  const auth = await authorizeRequest(request, "VIEWER");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") || "json";
  const includeApprovals = searchParams.get("includeApprovals") !== "false";

  const movements = await listEmployeeMovements({
    status: searchParams.get("status") ?? undefined,
    reason: searchParams.get("reason") ?? undefined,
    division: searchParams.get("division") ?? undefined,
    pendingStage: searchParams.get("pendingStage") ?? undefined,
    search: searchParams.get("search") ?? undefined,
    fromDate: searchParams.get("fromDate") ?? undefined,
    toDate: searchParams.get("toDate") ?? undefined,
  });

  if (format === "csv") {
    const headers = [
      "employee_nik",
      "employee_name",
      "request_date",
      "reason_for_action",
      "movement_category",
      "status",
      "normalized_status",
      "current_group_bu",
      "new_group_bu",
      "current_company_code",
      "new_company_code",
      "current_division",
      "new_division",
      "current_department",
      "new_department",
      "current_section",
      "new_section",
      "current_position",
      "new_position",
      "current_level",
      "new_level",
      "current_spv",
      "new_spv",
      "current_work_location",
      "new_work_location",
      "current_hrbp",
      "new_hrbp",
      "current_point_of_hiring",
      "new_point_of_hiring",
      "current_bu_head",
      "new_bu_head",
      "pic_name",
      "approval_completed_stages",
      "approval_assigned_stages",
      "approval_progress_pct",
      "current_pending_stage",
      "current_pending_approver",
      "lead_time_days",
    ];
    const lines = [headers.join(",")];
    for (const m of movements) {
      lines.push(
        [
          m.employeeNik,
          m.employeeName,
          m.requestDate ? m.requestDate.toISOString().slice(0, 10) : "",
          m.reasonForAction ?? "",
          m.movementCategory,
          m.rawStatus,
          m.normalizedStatus,
          m.currentGroupBu ?? "",
          m.newGroupBu ?? "",
          m.currentCompanyCode ?? "",
          m.newCompanyCode ?? "",
          m.currentDivision ?? "",
          m.newDivision ?? "",
          m.currentDepartment ?? "",
          m.newDepartment ?? "",
          m.currentSection ?? "",
          m.newSection ?? "",
          m.currentPosition ?? "",
          m.newPosition ?? "",
          m.currentLevel ?? "",
          m.newLevel ?? "",
          m.currentSpv ?? "",
          m.newSpv ?? "",
          m.currentWorkLocation ?? "",
          m.newWorkLocation ?? "",
          m.currentHrbp ?? "",
          m.newHrbp ?? "",
          m.currentPointOfHiring ?? "",
          m.newPointOfHiring ?? "",
          m.currentBuHead ?? "",
          m.newBuHead ?? "",
          m.picName ?? "",
          m.approvalCompletedStages,
          m.approvalAssignedStages,
          m.approvalProgressPct,
          m.currentPendingStage ?? "",
          m.currentPendingApprover ?? "",
          m.leadTimeDays ?? "",
        ]
          .map(csvCell)
          .join(",")
      );
    }

    return new Response(lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="employee-movements-normalized.csv"',
        "Cache-Control": "no-store",
      },
    });
  }

  const analytics = computeMovementAnalytics(movements);
  const data = movements.map((m) => ({
    id: m.id,
    employeeNik: m.employeeNik,
    employeeName: m.employeeName,
    requestDate: m.requestDate ? m.requestDate.toISOString().slice(0, 10) : null,
    reasonForAction: m.reasonForAction,
    movementCategory: m.movementCategory,
    isCrossDivision: m.isCrossDivision,
    isCrossCompany: m.isCrossCompany,
    status: m.rawStatus,
    normalizedStatus: m.normalizedStatus,
    current: {
      groupBu: m.currentGroupBu,
      companyCode: m.currentCompanyCode,
      division: m.currentDivision,
      department: m.currentDepartment,
      section: m.currentSection,
      position: m.currentPosition,
      level: m.currentLevel,
      spv: m.currentSpv,
      workLocation: m.currentWorkLocation,
      hrbp: m.currentHrbp,
      pointOfHiring: m.currentPointOfHiring,
      buHead: m.currentBuHead,
    },
    new: {
      groupBu: m.newGroupBu,
      companyCode: m.newCompanyCode,
      division: m.newDivision,
      department: m.newDepartment,
      section: m.newSection,
      position: m.newPosition,
      level: m.newLevel,
      spv: m.newSpv,
      workLocation: m.newWorkLocation,
      hrbp: m.newHrbp,
      pointOfHiring: m.newPointOfHiring,
      buHead: m.newBuHead,
    },
    picName: m.picName,
    approvalSummary: {
      totalStages: m.approvalTotalStages,
      assignedStages: m.approvalAssignedStages,
      completedStages: m.approvalCompletedStages,
      progressPct: m.approvalProgressPct,
      currentPendingStage: m.currentPendingStage,
      currentPendingApprover: m.currentPendingApprover,
      firstApprovalDate: m.firstApprovalDate ? m.firstApprovalDate.toISOString().slice(0, 10) : null,
      lastApprovalDate: m.lastApprovalDate ? m.lastApprovalDate.toISOString().slice(0, 10) : null,
      leadTimeDays: m.leadTimeDays,
    },
    ...(includeApprovals
      ? {
          approvals: m.approvals.map((a) => ({
            stageOrder: a.stageOrder,
            stageKey: a.stageKey,
            stageLabel: a.stageLabel,
            approverName: a.approverName,
            approvedDate: a.approvedDate ? a.approvedDate.toISOString().slice(0, 10) : null,
            status: a.status,
          })),
        }
      : {}),
    syncedAt: m.syncedAt.toISOString(),
  }));

  return NextResponse.json({
    total: data.length,
    summary: analytics.kpi,
    data,
  });
}

function resolveSyncMode(value: unknown): WeSignSyncMode {
  if (value === "insert") return "insert";
  if (value === "upsert") return "upsert";
  if (value === "replace") return "replace";
  return "smart_insert";
}

async function recordSyncAudit(params: {
  userId?: string;
  detectedFormat: string;
  sourceFile: string;
  inserted: number;
  updated: number;
  skipped: number;
  deduplicatedRows: number;
}) {
  if (params.userId) {
    await prisma.auditLog.create({
      data: {
        action: "SYNC_WESIGN_MOVEMENTS",
        entity: "EmployeeMovement",
        userId: params.userId,
        details: `Ingested ${params.deduplicatedRows} normalized movements (${params.detectedFormat}, inserted ${params.inserted}, updated ${params.updated}, skipped ${params.skipped}) from ${params.sourceFile}`,
      },
    });
  }
  revalidatePath("/organization-development/employee-movement");
  revalidatePath("/organization-development");
}

export async function POST(request: Request) {
  const auth = await authorizeRequest(request, "EDITOR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const contentType = (request.headers.get("content-type") || "").toLowerCase();
    let mode: WeSignSyncMode = resolveSyncMode(searchParams.get("mode"));
    let dryRun = searchParams.get("dryRun") === "true" || searchParams.get("preview") === "true";
    let stageOnly = searchParams.get("stageOnly") === "true" || searchParams.get("stage") === "true";
    let sourceFile = "api-wesign-push";
    let sourceSystem = "WESIGN";

    let stagedFileBuffer: Buffer | null = null;
    let rawRows: RawWeSignRow[] = [];
    let detectedFormat: "xlsx" | "csv" | "json" = "json";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const csvParam = formData.get("csv");
      const modeParam = formData.get("mode");
      const dryRunParam = formData.get("dryRun");
      const stageOnlyParam = formData.get("stageOnly");
      if (modeParam) mode = resolveSyncMode(modeParam);
      if (dryRunParam === "true") dryRun = true;
      if (stageOnlyParam === "true") stageOnly = true;

      if (file instanceof File) {
        if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
          return NextResponse.json({ error: "Ukuran file maksimal 10 MB dan tidak boleh kosong." }, { status: 400 });
        }
        sourceFile = file.name;
        const lowerName = file.name.toLowerCase();
        if (lowerName.endsWith(".xls")) {
          return NextResponse.json(
            { error: "Format Excel .xls lama belum didukung. Simpan ulang sebagai .xlsx." },
            { status: 400 }
          );
        }

        stagedFileBuffer = Buffer.from(await file.arrayBuffer());
      } else if (typeof csvParam === "string" && csvParam.trim()) {
        detectedFormat = "csv";
        sourceFile = "manual-csv-paste";
        rawRows = parseRawWeSignCsv(csvParam);
      } else {
        return NextResponse.json({ error: "Kirimkan file Excel (.xlsx) pada field 'file'." }, { status: 400 });
      }
    } else if (
      contentType.includes("spreadsheetml.sheet") ||
      contentType.includes("application/vnd.ms-excel") ||
      contentType.includes("application/octet-stream")
    ) {
      const fileBuffer = Buffer.from(await request.arrayBuffer());
      if (fileBuffer.length === 0 || fileBuffer.length > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ error: "Payload Excel kosong atau melebihi batas 10 MB." }, { status: 400 });
      }
      if (!isXlsxBuffer(fileBuffer)) {
        return NextResponse.json(
          { error: "Payload biner bukan file Excel .xlsx yang valid." },
          { status: 400 }
        );
      }
      sourceFile = "raw-xlsx-body.xlsx";
      stagedFileBuffer = fileBuffer;
    } else if (contentType.includes("text/csv") || contentType.includes("text/plain")) {
      const text = await request.text();
      if (Buffer.byteLength(text, "utf8") > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ error: "Payload CSV melebihi batas 10 MB." }, { status: 400 });
      }
      detectedFormat = "csv";
      sourceFile = "raw-csv-body";
      rawRows = parseRawWeSignCsv(text);
    } else {
      const body = await request.json().catch(() => null);
      if (!body) {
        return NextResponse.json({ error: "Payload request tidak valid." }, { status: 400 });
      }
      if (Array.isArray(body)) {
        rawRows = body as RawWeSignRow[];
      } else if (typeof body === "object") {
        const obj = body as Record<string, unknown>;

        if (obj.action === "discard" && typeof obj.stagingBatchId === "string") {
          await discardStagedWeSignBatch(obj.stagingBatchId);
          return NextResponse.json({ success: true, discarded: true });
        }

        if (obj.action === "commit" && typeof obj.stagingBatchId === "string") {
          const overrideMode = obj.mode ? resolveSyncMode(obj.mode) : undefined;
          const committed = await commitStagedWeSignBatch(obj.stagingBatchId, overrideMode);
          await recordSyncAudit({
            userId: auth.userId,
            detectedFormat: committed.detectedFormat,
            sourceFile: committed.sourceFile,
            inserted: committed.summary.inserted,
            updated: committed.summary.updated,
            skipped: committed.summary.skipped,
            deduplicatedRows: committed.summary.deduplicatedRows,
          });
          return NextResponse.json({
            success: true,
            staged: false,
            mode: committed.mode,
            detectedFormat: committed.detectedFormat,
            sourceFile: committed.sourceFile,
            ...committed.summary,
          });
        }

        if (obj.mode) mode = resolveSyncMode(obj.mode);
        if (obj.dryRun === true) dryRun = true;
        if (typeof obj.sourceFile === "string" && obj.sourceFile.trim()) sourceFile = obj.sourceFile.trim();
        if (typeof obj.sourceSystem === "string" && obj.sourceSystem.trim()) sourceSystem = obj.sourceSystem.trim();
        if (typeof obj.csv === "string") {
          detectedFormat = "csv";
          rawRows = parseRawWeSignCsv(obj.csv);
        } else if (Array.isArray(obj.rows)) {
          rawRows = obj.rows as RawWeSignRow[];
        } else if (Array.isArray(obj.data)) {
          rawRows = obj.data as RawWeSignRow[];
        }
      }
    }

    // Unified PostgreSQL staging pipeline (`wesign_movement_staging`) for Excel (.xlsx)
    if (stagedFileBuffer) {
      const staged = await stageWeSignUpload({
        fileBuffer: stagedFileBuffer,
        fileName: sourceFile,
        mode,
        sourceSystem,
        createdBy: auth.actor,
      });

      if (stageOnly || dryRun) {
        return NextResponse.json({
          success: true,
          staged: true,
          stagingBatchId: staged.stagingBatchId,
          detectedFormat: staged.detectedFormat,
          sourceFile: staged.sourceFile,
          ...staged.summary,
        });
      }

      const committed = await commitStagedWeSignBatch(staged.stagingBatchId, mode);
      await recordSyncAudit({
        userId: auth.userId,
        detectedFormat: committed.detectedFormat,
        sourceFile: committed.sourceFile,
        inserted: committed.summary.inserted,
        updated: committed.summary.updated,
        skipped: committed.summary.skipped,
        deduplicatedRows: committed.summary.deduplicatedRows,
      });

      return NextResponse.json({
        success: true,
        staged: false,
        mode: committed.mode,
        detectedFormat: committed.detectedFormat,
        sourceFile: committed.sourceFile,
        ...committed.summary,
      });
    }

    if (!rawRows.length) {
      return NextResponse.json(
        { error: "Tidak ada baris data valid yang ditemukan di payload WeSign." },
        { status: 400 }
      );
    }

    const summary = await ingestWeSignMovements({
      rawRows,
      sourceSystem,
      sourceFile,
      mode,
      dryRun,
    });

    if (!dryRun) {
      await recordSyncAudit({
        userId: auth.userId,
        detectedFormat,
        sourceFile,
        inserted: summary.inserted,
        updated: summary.updated,
        skipped: summary.skipped,
        deduplicatedRows: summary.deduplicatedRows,
      });
    }

    return NextResponse.json({
      success: true,
      mode,
      dryRun,
      detectedFormat,
      sourceFile,
      ...summary,
    });
  } catch (error) {
    console.error("[WESIGN_MOVEMENT_INGEST_ERROR]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal memproses data WeSign." },
      { status: 500 }
    );
  }
}

