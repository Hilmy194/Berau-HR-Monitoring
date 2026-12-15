import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { ROLE } from "@/lib/roles";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE } from "@/lib/workspaces";
import {
  getLeaderSubordinateScope,
  isSubordinateEmployee,
} from "@/lib/services/leader-scope.service";
import {
  BOX_12_DEFINITIONS,
  listTalentPoolCandidates,
} from "@/lib/services/talent-pool.service";
import { getTalentRetentionInfo } from "@/lib/data/talent-retention-list";
import { buildXlsxWorkbook, type XlsxExportSheet } from "@/lib/utils/xlsx-writer";

export const dynamic = "force-dynamic";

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

  const workspaceAllowed =
    session.user.role === ROLE.SUPER_ADMIN ||
    (await canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.TALENT, "VIEWER"));

  const routePermitted =
    session.user.role === ROLE.SUPER_ADMIN ||
    (session.user.role === ROLE.MANAGER &&
      isRoutePermitted("/talent/talent-pool", session.user.role, session.user.allowedRoutes));

  if (!workspaceAllowed || !routePermitted) {
    return NextResponse.json(
      { error: "Akses Talent Pool diperlukan untuk mengunduh data." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const yearParam = Number(searchParams.get("year") || "2026");
  const targetYear = Number.isFinite(yearParam) && yearParam > 2000 ? yearParam : 2026;
  const boxParam = searchParams.get("box");
  const selectedBox =
    boxParam && boxParam !== "all" && Number.isFinite(Number(boxParam))
      ? Number(boxParam)
      : null;
  const retentionFilter = (searchParams.get("retention") || "all").toLowerCase();
  const businessUnitFilter = searchParams.get("businessUnit") || "__all__";
  const directorateFilter = searchParams.get("directorate") || "__all__";
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const format = (searchParams.get("format") || "xlsx").toLowerCase();

  const [data, leaderScope] = await Promise.all([
    listTalentPoolCandidates(targetYear),
    getLeaderSubordinateScope(session.user),
  ]);

  let scopedCandidates = data.candidates;
  if (leaderScope.isLeaderScoped) {
    scopedCandidates = scopedCandidates.filter((c) =>
      isSubordinateEmployee(leaderScope, { nik: c.personnelNumber, name: c.name })
    );
  }

  const filteredCandidates = scopedCandidates.filter((c) => {
    if (selectedBox !== null && c.boxNumber !== selectedBox) return false;
    if (retentionFilter === "outside" && c.isTalentRetention) return false;
    if (retentionFilter === "retention" && !c.isTalentRetention) return false;
    if (businessUnitFilter !== "__all__" && c.businessUnit !== businessUnitFilter) return false;
    if (directorateFilter !== "__all__" && c.directorate !== directorateFilter) return false;
    if (q) {
      const match =
        c.name.toLowerCase().includes(q) ||
        c.personnelNumber.toLowerCase().includes(q) ||
        c.position.toLowerCase().includes(q) ||
        c.businessUnit.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const columns = [
    "No",
    "NIK",
    "Nama Karyawan",
    "Status Retention",
    "Tier Retention",
    "Box",
    "Kelas Talent (12-Box)",
    "Grup Talent",
    "Jabatan",
    "PS Level",
    "Business Unit",
    "Direktorat",
    "Divisi",
    "Departemen",
    "Performance Category",
    "Potential Category",
    "Raw Talent Class",
    "PAT 2023",
    "PAT 2024",
    "PAT 2025",
    "IQ Score",
    "IQ Kategori",
    "DISC",
    "DISC Kategori",
    "Matchup (%)",
  ];

  const rows: Array<Array<string | number>> = filteredCandidates.map((c, idx) => {
    const retentionInfo = c.isTalentRetention
      ? getTalentRetentionInfo(c.personnelNumber) || getTalentRetentionInfo(c.name)
      : undefined;

    return [
      idx + 1,
      c.personnelNumber,
      c.name,
      c.isTalentRetention ? "Talent Retention" : "Non-Retention",
      retentionInfo?.tier ?? "-",
      c.boxNumber ?? "-",
      c.box ? `Box ${c.box.boxNumber}: ${c.box.name}` : "Unclassified",
      c.box?.group ?? "-",
      c.position,
      c.jobLevel,
      c.businessUnit,
      c.directorate,
      c.division,
      c.department,
      c.performanceCategory,
      c.potentialCategory,
      c.talentClass12Box || "-",
      c.pat2023 || "-",
      c.pat2024 || "-",
      c.pat2025 || "-",
      c.iqScore ?? "-",
      c.iqCategory || "-",
      c.disc || "-",
      c.discCategory || "-",
      c.matchupResult ?? "-",
    ];
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  const scopeTag =
    retentionFilter === "retention"
      ? "retention"
      : retentionFilter === "outside"
      ? "non-retention"
      : "all";

  if (format === "csv") {
    const csvLines = [
      columns.map(escapeCsvCell).join(","),
      ...rows.map((row) => row.map(escapeCsvCell).join(",")),
    ];
    const bom = "\uFEFF";
    return new NextResponse(bom + csvLines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="talent-pool-${targetYear}-${scopeTag}-${dateTag}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Build Box 1-12 Summary Sheet matching the active filter (retention/BU/directorate/search)
  const boxCountMap: Record<number, { total: number; retention: number; nonRetention: number }> = {};
  for (let b = 1; b <= 12; b++) {
    boxCountMap[b] = { total: 0, retention: 0, nonRetention: 0 };
  }
  let unclassifiedCount = 0;
  for (const c of filteredCandidates) {
    if (c.boxNumber && boxCountMap[c.boxNumber]) {
      boxCountMap[c.boxNumber].total += 1;
      if (c.isTalentRetention) boxCountMap[c.boxNumber].retention += 1;
      else boxCountMap[c.boxNumber].nonRetention += 1;
    } else {
      unclassifiedCount += 1;
    }
  }

  const summaryColumns = [
    "Box",
    "Nama Kelas",
    "Grup Talent",
    "Potential (Sumbu Y)",
    "Performance (Sumbu X)",
    "Total Kandidat",
    "Talent Retention",
    "Di Luar Retention",
  ];

  const summaryRows: Array<Array<string | number>> = [];
  for (let b = 1; b <= 12; b++) {
    const def = BOX_12_DEFINITIONS[b];
    const counts = boxCountMap[b];
    summaryRows.push([
      `Box ${def.boxNumber}`,
      def.name,
      def.group,
      `${def.potentialLevel} (${def.potentialRange})`,
      `${def.performanceLevel} (${def.performanceRange})`,
      counts.total,
      counts.retention,
      counts.nonRetention,
    ]);
  }
  if (unclassifiedCount > 0) {
    summaryRows.push([
      "-",
      "Unclassified",
      "-",
      "-",
      "-",
      unclassifiedCount,
      filteredCandidates.filter((c) => !c.boxNumber && c.isTalentRetention).length,
      filteredCandidates.filter((c) => !c.boxNumber && !c.isTalentRetention).length,
    ]);
  }

  const sheets: XlsxExportSheet[] = [
    {
      name: "Talent Pool",
      columns,
      rows,
    },
    {
      name: "Ringkasan 12 Grids",
      columns: summaryColumns,
      rows: summaryRows,
    },
  ];

  const buffer = buildXlsxWorkbook(sheets);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="talent-pool-${targetYear}-${scopeTag}-${dateTag}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
