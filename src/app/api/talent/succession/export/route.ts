import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { isAdmin } from "@/lib/roles";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE } from "@/lib/workspaces";
import {
  buildEmployeeNikLookup,
  getSuccessionPipelineFromDb,
  isCleanNik,
  listAllSuccessorsDirectory,
  listSuccessionHistory,
  resolveNikFromLookup,
  type SuccessionTarget,
} from "@/lib/services/succession.service";
import { buildXlsxWorkbook, type XlsxExportSheet } from "@/lib/utils/xlsx-writer";

export const dynamic = "force-dynamic";

function readinessLabel(val: string | undefined | null): string {
  if (val === "READY_NOW") return "Ready Now";
  if (val === "READY_LATER") return "Ready Later";
  if (val === "GENERAL_CANDIDATE") return "Kandidat";
  return val || "-";
}

function sourceLabel(val: string | undefined | null): string {
  if (val === "INTERNAL_SUBDIV") return "Internal Subdiv";
  if (val === "OUTSIDE_ORGANIZATION") return "Lintas Divisi";
  if (val === "GENERAL") return "Umum";
  return val || "-";
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const hasAccess =
    isAdmin(session.user.role) ||
    (await canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.TALENT, "VIEWER")) ||
    isRoutePermitted("/talent/succession", session.user.role, session.user.allowedRoutes);

  if (!hasAccess) {
    return NextResponse.json(
      { error: "Akses workspace Talent / Succession Planning diperlukan." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const targetId = searchParams.get("targetId") || "ALL";
  const readiness = searchParams.get("readiness") || "ALL";
  const source = searchParams.get("source") || "ALL";
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const includeHistory = searchParams.get("includeHistory") !== "false";
  const format = (searchParams.get("format") || "xlsx").toLowerCase();

  const [targets, history] = await Promise.all([
    getSuccessionPipelineFromDb(),
    includeHistory ? listSuccessionHistory() : Promise.resolve([]),
  ]);

  const filteredTargets: SuccessionTarget[] = targets
    .filter((t) => targetId === "ALL" || t.id === targetId)
    .map((t) => ({
      ...t,
      successors: t.successors.filter((s) => {
        if (readiness !== "ALL" && s.readiness !== readiness) return false;
        if (source !== "ALL" && s.source !== source) return false;
        if (q) {
          const hay = `${t.incumbentName} ${t.positionTitle} ${t.division} ${s.name} ${s.nik ?? ""} ${s.currentPosition ?? ""} ${s.department ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }),
    }))
    .filter((t) => t.successors.length > 0);

  const pipelineColumns = [
    "No",
    "Incumbent Posisi Kunci",
    "NIK Incumbent",
    "Jabatan Target",
    "Golongan Target",
    "Direktorat",
    "Divisi",
    "Prioritas",
    "Nama Calon Suksesor",
    "NIK Suksesor",
    "Jabatan Saat Ini",
    "Golongan",
    "Departemen / Divisi",
    "Status Kesiapan",
    "Skor AI",
    "Jalur Sumber",
    "Catatan",
  ];

  const pipelineRows: Array<Array<string | number>> = [];
  let rowNo = 1;
  for (const t of filteredTargets) {
    for (let idx = 0; idx < t.successors.length; idx++) {
      const s = t.successors[idx];
      pipelineRows.push([
        rowNo++,
        t.incumbentName,
        t.incumbentNik || "-",
        t.positionTitle,
        t.golongan || "-",
        t.directorate,
        t.division,
        s.priorityOrder ?? idx + 1,
        s.name,
        s.nik || "-",
        s.currentPosition || "-",
        s.golongan || "-",
        s.department || "-",
        readinessLabel(s.readiness),
        typeof s.aiScore === "number" ? s.aiScore : "-",
        sourceLabel(s.source),
        s.notes || "-",
      ]);
    }
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  if (format === "csv") {
    const csv = `\uFEFF${[
      pipelineColumns.map(escapeCsvCell).join(","),
      ...pipelineRows.map((row) => row.map(escapeCsvCell).join(",")),
    ].join("\r\n")}`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="succession-planning-${todayStr}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Build Sheet 2: Per-Candidate Directory Summary
  const perCandidateDirectory = listAllSuccessorsDirectory(filteredTargets);
  const candidateColumns = [
    "No",
    "Nama Calon Suksesor",
    "NIK Suksesor",
    "Jabatan Saat Ini",
    "Golongan",
    "Departemen",
    "Jumlah Posisi Target",
    "Daftar Posisi Target (Incumbent & Kesiapan)",
  ];
  const candidateRows = perCandidateDirectory.map((c, idx) => [
    idx + 1,
    c.name,
    c.nik || "-",
    c.currentPosition || "-",
    c.golongan || "-",
    c.department || "-",
    c.assignments.length,
    c.assignments
      .map(
        (a) =>
          `${a.targetIncumbentName} - ${a.targetPositionTitle} (${readinessLabel(a.readiness)})`
      )
      .join(" | "),
  ]);

  const sheets: XlsxExportSheet[] = [
    {
      name: "Pipeline Suksesi",
      columns: pipelineColumns,
      rows: pipelineRows,
    },
    {
      name: "Ringkasan Kandidat",
      columns: candidateColumns,
      rows: candidateRows,
    },
  ];

  if (includeHistory) {
    const historyNikLookup = await buildEmployeeNikLookup(
      targets.map((t) => ({
        incumbentName: t.incumbentName,
        incumbentNik: t.incumbentNik,
        candidates: t.successors.map((s) => ({ name: s.name, nik: s.nik })),
      }))
    );
    const historyColumns = [
      "No",
      "Waktu",
      "Periode",
      "Nama Kandidat",
      "NIK",
      "Incumbent Target",
      "Jabatan Target",
      "Aksi",
      "Kesiapan Sebelum",
      "Kesiapan Sesudah",
      "Prioritas Sebelum",
      "Prioritas Sesudah",
      "Oleh",
      "Catatan",
    ];
    const historyRows = history
      .filter((h) => {
        if (!q) return true;
        return `${h.candidateName} ${h.candidateNik ?? ""} ${h.targetIncumbent} ${h.targetPosition} ${h.actionType} ${h.notes ?? ""}`
          .toLowerCase()
          .includes(q);
      })
      .map((h, idx) => {
        const nik = isCleanNik(h.candidateNik)
          ? h.candidateNik.trim()
          : resolveNikFromLookup(historyNikLookup, h.candidateName) || "-";
        return [
          idx + 1,
          new Date(h.createdAt).toLocaleString("id-ID"),
          h.periodYear,
          h.candidateName,
          nik,
          h.targetIncumbent,
          h.targetPosition,
          h.actionType,
          h.previousReadiness ? readinessLabel(h.previousReadiness) : "-",
          h.newReadiness ? readinessLabel(h.newReadiness) : "-",
          h.previousPriority ?? "-",
          h.newPriority ?? "-",
          h.performedBy || "Sistem",
          h.notes || "-",
        ];
      });

    sheets.push({
      name: "Riwayat Perubahan",
      columns: historyColumns,
      rows: historyRows,
    });
  }

  const buffer = buildXlsxWorkbook(sheets);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="succession-planning-${todayStr}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
