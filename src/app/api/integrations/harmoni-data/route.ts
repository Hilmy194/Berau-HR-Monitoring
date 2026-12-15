import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { listTalentMonitoringEmployees } from "@/lib/services/talent-monitoring.service";
import { listBigQueryEmployeeDirectoryOptions } from "@/lib/services/bq-employee.service";

export const dynamic = "force-dynamic";

function isAuthorizedApiKey(request: Request): { ok: true } | { ok: false; status: number; error: string } {
  const expectedKey =
    process.env.HARMONI_EXPORT_API_KEY?.trim() ||
    process.env.WESIGN_API_KEY?.trim();

  if (!expectedKey) {
    return {
      ok: false,
      status: 403,
      error: "HARMONI_EXPORT_API_KEY atau WESIGN_API_KEY belum dikonfigurasi di server.",
    };
  }

  const providedKey =
    request.headers.get("x-api-key")?.trim() ||
    new URL(request.url).searchParams.get("apiKey")?.trim();

  if (!providedKey || providedKey !== expectedKey) {
    return { ok: false, status: 401, error: "API Key tidak valid." };
  }

  return { ok: true };
}

export async function GET(request: Request) {
  const auth = isAuthorizedApiKey(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const type = (searchParams.get("type") || "all").toLowerCase();

  try {
    const includeTalent = type === "all" || type === "talent";
    const includeIdp = type === "all" || type === "idp";

    if (!includeTalent && !includeIdp) {
      return NextResponse.json(
        { error: "Parameter type tidak valid. Gunakan: all, talent, atau idp." },
        { status: 400 }
      );
    }

    const [talentRaw, idpRaw, directoryRaw, empLayerRows] = await Promise.all([
      includeTalent ? listTalentMonitoringEmployees() : Promise.resolve([]),
      includeIdp
        ? prisma.learningMonitoring.findMany({
            orderBy: [{ updatedAt: "desc" }],
          })
        : Promise.resolve([]),
      includeIdp ? listBigQueryEmployeeDirectoryOptions().catch(() => []) : Promise.resolve([]),
      includeTalent
        ? prisma
            .$queryRaw<
              Array<{
                personnel_number: string;
                layer: string | null;
                ps_level: string | null;
              }>
            >`
              WITH latest_period AS (
                SELECT MAX(data_period) AS max_period FROM bq_raw.p_emps
              )
              SELECT DISTINCT ON (btrim(personnel_number))
                btrim(personnel_number) AS personnel_number,
                NULLIF(btrim(layer), '') AS layer,
                NULLIF(btrim(ps_level), '') AS ps_level
              FROM bq_raw.p_emps
              WHERE personnel_number IS NOT NULL
                AND btrim(personnel_number) <> ''
                AND data_period = (SELECT max_period FROM latest_period)
              ORDER BY btrim(personnel_number), data_period DESC NULLS LAST
            `
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const layerByNik = new Map(
      empLayerRows.map((r) => [r.personnel_number.trim(), { layer: r.layer, golongan: r.ps_level }])
    );

    const directoryByNik = new Map(directoryRaw.map((d) => [d.nik.trim(), d]));

    const idpProgress = idpRaw.map((row) => {
      const emp = directoryByNik.get(row.employeePersonnelNumber.trim());
      return {
        id: row.id,
        employeeNik: row.employeePersonnelNumber,
        employeeName: emp?.name ?? null,
        department: emp?.department ?? null,
        position: emp?.position ?? null,
        activityKey: row.activityKey,
        activityType: row.activityType,
        targetPosition: row.targetPosition,
        skillImprovement: row.skillImprovement,
        programName: row.programName,
        provider: row.provider,
        timeline: row.timeline,
        status: row.status,
        successCriteria: row.successCriteria,
        notes: row.notes,
        updatedAt: row.updatedAt.toISOString(),
      };
    });

    const summaryMap = new Map<
      string,
      {
        employeeNik: string;
        employeeName: string | null;
        department: string | null;
        position: string | null;
        totalActivities: number;
        completed: number;
        inProgress: number;
        notStarted: number;
        completionPct: number;
        lastUpdatedAt: string;
      }
    >();

    for (const item of idpProgress) {
      const key = item.employeeNik.trim();
      const existing = summaryMap.get(key) ?? {
        employeeNik: key,
        employeeName: item.employeeName,
        department: item.department,
        position: item.position,
        totalActivities: 0,
        completed: 0,
        inProgress: 0,
        notStarted: 0,
        completionPct: 0,
        lastUpdatedAt: item.updatedAt,
      };
      existing.totalActivities += 1;
      const st = item.status.toUpperCase();
      if (st === "COMPLETED" || st === "DONE") existing.completed += 1;
      else if (st === "IN_PROGRESS" || st === "ON_GOING" || st === "ONGOING") existing.inProgress += 1;
      else existing.notStarted += 1;
      if (item.updatedAt > existing.lastUpdatedAt) existing.lastUpdatedAt = item.updatedAt;
      existing.completionPct = existing.totalActivities
        ? Math.round((existing.completed / existing.totalActivities) * 100)
        : 0;
      summaryMap.set(key, existing);
    }

    const talent = talentRaw.map((emp) => {
      const nikKey = (emp.nik || "").trim();
      const layerInfo = nikKey && nikKey !== "-" ? layerByNik.get(nikKey) : undefined;
      const idpSum = nikKey && nikKey !== "-" ? summaryMap.get(nikKey) : undefined;
      return {
        retentionNo: emp.retentionNo,
        nik: emp.nik,
        name: emp.name,
        email: emp.email || null,
        position: emp.position,
        layer: layerInfo?.layer ?? null,
        golongan: layerInfo?.golongan ?? null,
        directorate: emp.directorate,
        division: emp.division,
        department: emp.department,
        businessUnit: emp.businessUnit,
        supervisor: emp.supervisor || null,
        currentTier: emp.currentTier,
        currentTierYear: emp.currentTierYear,
        tierHistory: emp.tierHistory,
        idpTotalActivities: idpSum?.totalActivities ?? 0,
        idpCompleted: idpSum?.completed ?? 0,
        idpInProgress: idpSum?.inProgress ?? 0,
        idpNotStarted: idpSum?.notStarted ?? 0,
        idpCompletionPct: idpSum?.completionPct ?? 0,
        idpLastUpdatedAt: idpSum?.lastUpdatedAt ?? null,
      };
    });

    return NextResponse.json({
      success: true,
      generatedAt: new Date().toISOString(),
      ...(includeTalent ? { talentCount: talent.length, talent } : {}),
      ...(includeIdp
        ? {
            idpCount: idpProgress.length,
            idpSummaryCount: summaryMap.size,
            idpSummaryByEmployee: Array.from(summaryMap.values()),
            idpProgress,
          }
        : {}),
    });
  } catch (error) {
    console.error("[HARMONI_DATA_EXPORT_ERROR]", error);
    return NextResponse.json(
      { error: "Gagal mengambil data Harmoni." },
      { status: 500 }
    );
  }
}
