import type { HrCoreOrgNode } from "@/lib/organization-forest";
import type { HrCorePosition } from "@/lib/services/hr-core-organization.service";
import type { ReportingTreeNode } from "@/lib/services/reporting-structure.service";
import type { BcOrgUnitNode } from "@/lib/services/bc-org-structure.service";

type Rgb = [number, number, number];

type TierPalette = {
  shortLabel: string;
  accent: Rgb;
  bg: Rgb;
  border: Rgb;
  badgeBg: Rgb;
  badgeText: Rgb;
  titleText: Rgb;
};

const TIER_PALETTES: Record<string, TierPalette> = {
  presdir: {
    shortLabel: "PRESDIR",
    accent: [245, 158, 11],
    bg: [255, 251, 235],
    border: [251, 191, 36],
    badgeBg: [254, 243, 199],
    badgeText: [120, 53, 15],
    titleText: [120, 53, 15],
  },
  director: {
    shortLabel: "DIRECTOR",
    accent: [79, 70, 229],
    bg: [238, 242, 255],
    border: [129, 140, 248],
    badgeBg: [224, 231, 255],
    badgeText: [49, 46, 129],
    titleText: [49, 46, 129],
  },
  gm: {
    shortLabel: "GM / DIV HEAD",
    accent: [147, 51, 234],
    bg: [250, 245, 255],
    border: [192, 132, 252],
    badgeBg: [243, 232, 255],
    badgeText: [88, 28, 135],
    titleText: [88, 28, 135],
  },
  manager: {
    shortLabel: "MANAGER",
    accent: [13, 148, 136],
    bg: [240, 253, 250],
    border: [45, 212, 191],
    badgeBg: [204, 251, 241],
    badgeText: [19, 78, 74],
    titleText: [19, 78, 74],
  },
  supt: {
    shortLabel: "SUPT",
    accent: [5, 150, 105],
    bg: [236, 253, 245],
    border: [52, 211, 153],
    badgeBg: [209, 250, 229],
    badgeText: [6, 78, 59],
    titleText: [6, 78, 59],
  },
  spv: {
    shortLabel: "SUPERVISOR",
    accent: [14, 165, 233],
    bg: [240, 249, 255],
    border: [56, 189, 248],
    badgeBg: [224, 242, 254],
    badgeText: [12, 74, 110],
    titleText: [12, 74, 110],
  },
  officer: {
    shortLabel: "OFFICER",
    accent: [249, 115, 22],
    bg: [255, 247, 237],
    border: [251, 146, 60],
    badgeBg: [255, 237, 213],
    badgeText: [124, 45, 18],
    titleText: [124, 45, 18],
  },
  foreman: {
    shortLabel: "FOREMAN",
    accent: [244, 63, 94],
    bg: [255, 241, 242],
    border: [251, 113, 133],
    badgeBg: [255, 228, 230],
    badgeText: [136, 19, 55],
    titleText: [136, 19, 55],
  },
  staff: {
    shortLabel: "STAFF",
    accent: [100, 116, 139],
    bg: [248, 250, 252],
    border: [203, 213, 225],
    badgeBg: [241, 245, 249],
    badgeText: [30, 41, 59],
    titleText: [30, 41, 59],
  },
};

function resolveTierKey(positionName: string, jobLevel?: string, depth: number = 0): string {
  const normPos = (positionName || "").trim().toLowerCase();
  const normLvl = (jobLevel || "").trim().toLowerCase();

  if (
    normPos.includes("president director") ||
    normPos.includes("direktur utama") ||
    normPos.includes("presdir") ||
    normPos.includes("ceo") ||
    normPos.includes("fuganto") ||
    normLvl.includes("president director") ||
    (depth === 0 && !normPos.includes("director") && !normPos.includes("head") && !normPos.includes("manager"))
  ) {
    return "presdir";
  }

  if (
    normPos.includes("director") ||
    normPos.includes("direktur") ||
    normPos.includes("chief") ||
    normPos.includes("c-level") ||
    normPos.includes("abod") ||
    normPos.includes("board of director") ||
    normLvl === "director" ||
    normLvl === "c-level" ||
    (depth === 1 && (normPos.includes("head") || normPos.includes("gm")))
  ) {
    return "director";
  }

  if (
    normPos.includes("general manager") ||
    normPos.includes("gm ") ||
    normPos.endsWith(" gm") ||
    normPos.includes("division head") ||
    normPos.includes("div head") ||
    normPos.includes("div. head") ||
    normPos.includes("business partner head") ||
    normPos.includes("hr head") ||
    (normPos.includes("head") &&
      !normPos.includes("dept") &&
      !normPos.includes("department") &&
      !normPos.includes("section") &&
      !normPos.includes("sec.")) ||
    normPos.includes("vice president") ||
    normPos.includes("vp ") ||
    normLvl.includes("general manager") ||
    normLvl.includes("gm") ||
    normLvl.includes("division head")
  ) {
    return "gm";
  }

  if (
    normPos.includes("manager") ||
    normPos.includes("dept head") ||
    normPos.includes("department head") ||
    normPos.includes("dept. head") ||
    normLvl.includes("manager")
  ) {
    return "manager";
  }

  if (
    normPos.includes("superintendent") ||
    normPos.includes("supt") ||
    normPos.includes("senior specialist") ||
    normPos.includes("sr specialist") ||
    normPos.includes("sr. specialist") ||
    normLvl.includes("superintendent") ||
    normLvl.includes("supt")
  ) {
    return "supt";
  }

  if (
    normPos.includes("supervisor") ||
    normPos.includes("spv") ||
    normPos.includes("section head") ||
    normPos.includes("sec head") ||
    normPos.includes("sec. head") ||
    normPos.includes("specialist") ||
    normLvl.includes("supervisor") ||
    normLvl.includes("spv")
  ) {
    return "spv";
  }

  if (
    normPos.includes("engineer") ||
    normPos.includes("officer") ||
    normPos.includes("analyst") ||
    normPos.includes("geologist") ||
    normPos.includes("surveyor") ||
    normPos.includes("planner") ||
    normPos.includes("coordinator") ||
    normLvl.includes("engineer") ||
    normLvl.includes("officer")
  ) {
    return "officer";
  }

  if (
    normPos.includes("foreman") ||
    normPos.includes("pengawas") ||
    normLvl.includes("foreman")
  ) {
    return "foreman";
  }

  return "staff";
}

function formatWibTimestamp(date = new Date()): string {
  return (
    new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(date) + " WIB"
  );
}

function truncateLine(
  doc: import("jspdf").jsPDF,
  text: string,
  maxWidth: number
): string {
  const clean = (text || "-").replace(/\s+/g, " ").trim();
  if (!clean) return "-";
  if (doc.getTextWidth(clean) <= maxWidth) return clean;
  let out = clean;
  while (out.length > 1 && doc.getTextWidth(`${out}…`) > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function wrapTwoLines(
  doc: import("jspdf").jsPDF,
  text: string,
  maxWidth: number
): string[] {
  const clean = (text || "-").replace(/\s+/g, " ").trim();
  if (!clean) return ["-"];
  const lines = doc.splitTextToSize(clean, maxWidth) as string[];
  if (lines.length <= 2) return lines;
  return [lines[0], truncateLine(doc, lines.slice(1).join(" "), maxWidth)];
}

function isNodeExpandedInUi(
  node: ReportingTreeNode,
  mode: "current" | "full",
  allExpanded: boolean | null | undefined,
  expandedNodes: Record<string, boolean>,
  searchQuery: string
): boolean {
  if (node.children.length === 0) return false;
  if (mode === "full") return true;
  if (allExpanded !== null && allExpanded !== undefined) return allExpanded;
  const isSearchActive = Boolean(searchQuery && searchQuery.trim().length > 0);
  return expandedNodes[node.id] ?? isSearchActive;
}

type LayoutNode = {
  node: ReportingTreeNode;
  depth: number;
  expanded: boolean;
  subtreeWidth: number;
  xCenter: number;
  yTop: number;
  children: LayoutNode[];
};

export interface ReportingPdfMeta {
  directorate: string;
  bu: string;
  searchQuery: string;
  latestPeriod?: string | null;
  source?: string;
}

export async function exportReportingTreeDiagramPdf(params: {
  roots: ReportingTreeNode[];
  mode: "current" | "full";
  allExpanded?: boolean | null;
  expandedNodes: Record<string, boolean>;
  meta: ReportingPdfMeta;
}): Promise<{ filename: string; nodeCount: number }> {
  const { roots, mode, allExpanded, expandedNodes, meta } = params;
  const { jsPDF } = await import("jspdf");

  const CARD_W = 54;
  const CARD_H = 27;
  const GAP_X = 6;
  const GAP_Y = 11;
  const ROOT_GAP = 14;
  const MARGIN = 14;
  const HEADER_H = 24;

  let maxDepth = 0;
  let nodeCount = 0;

  function buildLayoutTree(node: ReportingTreeNode, depth: number): LayoutNode {
    nodeCount += 1;
    if (depth > maxDepth) maxDepth = depth;
    const expanded = isNodeExpandedInUi(
      node,
      mode,
      allExpanded,
      expandedNodes,
      meta.searchQuery
    );
    const childLayouts = expanded
      ? node.children.map((child) => buildLayoutTree(child, depth + 1))
      : [];

    const childrenWidth =
      childLayouts.length > 0
        ? childLayouts.reduce((sum, c) => sum + c.subtreeWidth, 0) +
          GAP_X * (childLayouts.length - 1)
        : 0;

    return {
      node,
      depth,
      expanded,
      subtreeWidth: Math.max(CARD_W, childrenWidth),
      xCenter: 0,
      yTop: MARGIN + HEADER_H + depth * (CARD_H + GAP_Y),
      children: childLayouts,
    };
  }

  const layoutRoots = roots.map((r) => buildLayoutTree(r, 0));

  function assignPositions(item: LayoutNode, leftX: number) {
    if (item.children.length === 0) {
      item.xCenter = leftX + item.subtreeWidth / 2;
      return;
    }

    const totalChildrenWidth =
      item.children.reduce((sum, c) => sum + c.subtreeWidth, 0) +
      GAP_X * (item.children.length - 1);
    let cursorX = leftX + (item.subtreeWidth - totalChildrenWidth) / 2;

    for (const child of item.children) {
      assignPositions(child, cursorX);
      cursorX += child.subtreeWidth + GAP_X;
    }

    const firstCenter = item.children[0].xCenter;
    const lastCenter = item.children[item.children.length - 1].xCenter;
    item.xCenter = (firstCenter + lastCenter) / 2;
  }

  let rootCursorX = MARGIN;
  for (const r of layoutRoots) {
    assignPositions(r, rootCursorX);
    rootCursorX += r.subtreeWidth + ROOT_GAP;
  }

  const totalTreeWidth =
    layoutRoots.reduce((sum, r) => sum + r.subtreeWidth, 0) +
    Math.max(0, layoutRoots.length - 1) * ROOT_GAP;

  const naturalW = Math.max(297, MARGIN * 2 + totalTreeWidth);
  const naturalH = Math.max(
    210,
    MARGIN * 2 + HEADER_H + (maxDepth + 1) * CARD_H + maxDepth * GAP_Y + 8
  );

  // PDF 1.7 hard limit is 14,400 pt (~5,080 mm). Keep comfortably below 4,900 mm.
  const MAX_DIM_MM = 4900;
  const scale = Math.min(1, MAX_DIM_MM / naturalW, MAX_DIM_MM / naturalH);
  const pageW = Math.round(naturalW * scale * 10) / 10;
  const pageH = Math.round(naturalH * scale * 10) / 10;

  const doc = new jsPDF({
    orientation: pageW >= pageH ? "landscape" : "portrait",
    unit: "mm",
    format: [pageW, pageH],
    compress: true,
  });

  // Subtle background
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, pageW, pageH, "F");

  // Header Banner
  const m = MARGIN * scale;
  const hH = (HEADER_H - 6) * scale;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(m, m, pageW - m * 2, hH, 2.5 * scale, 2.5 * scale, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(Math.max(5, 11.5 * scale));
  doc.text(
    "STRUKTUR ORGANISASI — TOP-DOWN TREE HIERARCHY (PT BERAU COAL)",
    m + 5 * scale,
    m + 6.5 * scale
  );

  const filterParts = [
    `Direktorat: ${meta.directorate === "ALL" ? "Semua" : meta.directorate}`,
    `BU: ${meta.bu === "ALL" ? "Semua" : meta.bu}`,
    meta.searchQuery.trim() ? `Pencarian: "${meta.searchQuery.trim()}"` : null,
    `Mode: ${mode === "full" ? "Semua Cabang Terbuka" : "Tampilan Saat Ini"}`,
    `Total Node: ${nodeCount}`,
    meta.latestPeriod ? `Periode: ${meta.latestPeriod}` : null,
    `Dicetak: ${formatWibTimestamp()}`,
  ].filter(Boolean);

  doc.setTextColor(203, 213, 225);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(Math.max(3.5, 7.2 * scale));
  doc.text(
    truncateLine(doc, filterParts.join("  •  "), pageW - m * 2 - 10 * scale),
    m + 5 * scale,
    m + 12.2 * scale
  );

  // Center tree horizontally if canvas was expanded to min A4 width
  const offsetX =
    naturalW > MARGIN * 2 + totalTreeWidth
      ? (naturalW - (MARGIN * 2 + totalTreeWidth)) / 2
      : 0;

  function drawConnectors(item: LayoutNode) {
    if (item.children.length === 0) return;

    const px = (item.xCenter + offsetX) * scale;
    const pyBottom = (item.yTop + CARD_H) * scale;
    const midY = (item.yTop + CARD_H + GAP_Y / 2) * scale;

    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(Math.max(0.15, 0.38 * scale));

    // Vertical stem down from parent
    doc.line(px, pyBottom, px, midY);

    if (item.children.length > 1) {
      const leftX = (item.children[0].xCenter + offsetX) * scale;
      const rightX =
        (item.children[item.children.length - 1].xCenter + offsetX) * scale;
      doc.line(leftX, midY, rightX, midY);
    }

    for (const child of item.children) {
      const cx = (child.xCenter + offsetX) * scale;
      const cyTop = child.yTop * scale;
      doc.line(cx, midY, cx, cyTop);
      drawConnectors(child);
    }
  }

  function drawNodeCard(item: LayoutNode) {
    const { node, depth } = item;
    const tierKey = resolveTierKey(node.positionName, node.jobLevel, depth);
    const palette = TIER_PALETTES[tierKey] ?? TIER_PALETTES.staff;

    const x = (item.xCenter + offsetX - CARD_W / 2) * scale;
    const y = item.yTop * scale;
    const w = CARD_W * scale;
    const h = CARD_H * scale;
    const r = 2.2 * scale;

    // Card background & border
    doc.setFillColor(...palette.bg);
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(Math.max(0.15, 0.35 * scale));
    doc.roundedRect(x, y, w, h, r, r, "FD");

    // Top accent bar
    doc.setFillColor(...palette.accent);
    doc.roundedRect(x, y, w, 1.5 * scale, 0.8 * scale, 0.8 * scale, "F");

    // Tier badge + NIK
    const padX = 2.4 * scale;
    const badgeY = y + 2.8 * scale;
    const badgeH = 3.4 * scale;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(Math.max(2.2, 5.2 * scale));
    const badgeTextW = doc.getTextWidth(palette.shortLabel);
    const badgeW = Math.min(w * 0.48, badgeTextW + 2.8 * scale);

    doc.setFillColor(...palette.badgeBg);
    doc.roundedRect(x + padX, badgeY, badgeW, badgeH, 1 * scale, 1 * scale, "F");
    doc.setTextColor(...palette.badgeText);
    doc.text(
      truncateLine(doc, palette.shortLabel, badgeW - 1.2 * scale),
      x + padX + 1.2 * scale,
      badgeY + 2.4 * scale
    );

    doc.setFont("courier", "normal");
    doc.setFontSize(Math.max(2.2, 5.2 * scale));
    doc.setTextColor(71, 85, 105);
    const nikText = `NIK: ${node.holderNik || "-"}`;
    doc.text(
      truncateLine(doc, nikText, w - padX * 2 - badgeW - 1.5 * scale),
      x + w - padX,
      badgeY + 2.4 * scale,
      { align: "right" }
    );

    // Divider
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(Math.max(0.1, 0.2 * scale));
    doc.line(x + padX, y + 7 * scale, x + w - padX, y + 7 * scale);

    // Holder Name
    doc.setFont("helvetica", "bold");
    doc.setFontSize(Math.max(2.6, 7.1 * scale));
    doc.setTextColor(15, 23, 42);
    const nameLines = wrapTwoLines(doc, node.holderName, w - padX * 2);
    doc.text(nameLines, x + w / 2, y + 10.4 * scale, {
      align: "center",
      lineHeightFactor: 1.15,
    });

    // Position Name
    doc.setFont("helvetica", "bold");
    doc.setFontSize(Math.max(2.3, 5.7 * scale));
    doc.setTextColor(...palette.titleText);
    const posY = y + (nameLines.length > 1 ? 15.8 : 13.8) * scale;
    const posLines = wrapTwoLines(doc, node.positionName, w - padX * 2);
    doc.text(posLines, x + w / 2, posY, {
      align: "center",
      lineHeightFactor: 1.15,
    });

    // Department footer & collapsed indicator
    const footerText =
      !item.expanded && node.children.length > 0
        ? `+${node.children.length} Anggota (${node.totalSubordinatesCount} tim) • ${node.departmentName}`
        : node.departmentName;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(Math.max(2.1, 5.1 * scale));
    doc.setTextColor(100, 116, 139);
    doc.text(
      truncateLine(doc, footerText || "-", w - padX * 2),
      x + w / 2,
      y + h - 2.3 * scale,
      { align: "center" }
    );

    for (const child of item.children) {
      drawNodeCard(child);
    }
  }

  for (const r of layoutRoots) {
    drawConnectors(r);
  }
  for (const r of layoutRoots) {
    drawNodeCard(r);
  }

  const slug =
    meta.directorate !== "ALL"
      ? meta.directorate
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 32)
      : "all";
  const filename = `struktur-organisasi-tree-${slug}-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return { filename, nodeCount };
}

export async function exportReportingTreeOutlinePdf(params: {
  roots: ReportingTreeNode[];
  meta: ReportingPdfMeta;
}): Promise<{ filename: string; nodeCount: number }> {
  const { roots, meta } = params;
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;

  type FlatRow = {
    node: ReportingTreeNode;
    depth: number;
  };
  const rows: FlatRow[] = [];
  function flatten(node: ReportingTreeNode, depth: number) {
    rows.push({ node, depth });
    for (const child of node.children) {
      flatten(child, depth + 1);
    }
  }
  roots.forEach((r) => flatten(r, 0));

  const drawHeader = () => {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 20, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("DAFTAR HIRARKI STRUKTUR ORGANISASI — PT BERAU COAL", margin, 8.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    const subtitle = [
      `Direktorat: ${meta.directorate === "ALL" ? "Semua" : meta.directorate}`,
      `BU: ${meta.bu === "ALL" ? "Semua" : meta.bu}`,
      `Total Posisi: ${rows.length}`,
      `Dicetak: ${formatWibTimestamp()}`,
    ].join("  •  ");
    doc.text(truncateLine(doc, subtitle, pageW - margin * 2), margin, 14.5);

    // Table column headers
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, 23, pageW - margin * 2, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text("HIRARKI & PEMEGANG JABATAN", margin + 2, 27.6);
    doc.text("NIK", margin + 122, 27.6);
    doc.text("JABATAN", margin + 146, 27.6);
    doc.text("DEPARTEMEN / DIVISI", margin + 214, 27.6);
    doc.text("TIM", pageW - margin - 2, 27.6, { align: "right" });
  };

  drawHeader();
  let y = 34;

  for (let i = 0; i < rows.length; i++) {
    if (y > pageH - 14) {
      doc.addPage();
      drawHeader();
      y = 34;
    }

    const { node, depth } = rows[i];
    const tierKey = resolveTierKey(node.positionName, node.jobLevel, depth);
    const palette = TIER_PALETTES[tierKey] ?? TIER_PALETTES.staff;

    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 4, pageW - margin * 2, 5.8, "F");
    }

    const indent = Math.min(depth * 4.5, 48);
    const prefix = depth > 0 ? "└ " : "";

    doc.setFillColor(...palette.accent);
    doc.circle(margin + 2 + indent, y - 1.2, 1.1, "F");

    doc.setFont("helvetica", depth === 0 ? "bold" : "normal");
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(
      truncateLine(doc, `${prefix}${node.holderName}`, 114 - indent),
      margin + 4.5 + indent,
      y
    );

    doc.setFont("courier", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(truncateLine(doc, node.holderNik || "-", 22), margin + 122, y);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...palette.titleText);
    doc.text(truncateLine(doc, node.positionName, 65), margin + 146, y);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    const deptText = node.departmentName && node.departmentName !== "-" ? node.departmentName : node.divisionName;
    doc.text(truncateLine(doc, deptText || "-", 48), margin + 214, y);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    const teamText =
      node.children.length > 0
        ? `${node.children.length} (${node.totalSubordinatesCount})`
        : "-";
    doc.text(teamText, pageW - margin - 2, y, { align: "right" });

    y += 5.8;
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Harmoni HR Monitoring • Halaman ${p} dari ${totalPages}`,
      pageW - margin,
      pageH - 6,
      { align: "right" }
    );
  }

  const filename = `daftar-hirarki-organisasi-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return { filename, nodeCount: rows.length };
}

export async function exportHrCoreForestPdf(params: {
  roots: HrCoreOrgNode[];
  selectedNode?: HrCoreOrgNode | null;
  selectedPositions?: HrCorePosition[];
  query?: string;
  lastLoad?: string | null;
}): Promise<{ filename: string; nodeCount: number }> {
  const { roots, selectedNode, selectedPositions = [], query, lastLoad } = params;
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;

  const flatNodes: Array<{ node: HrCoreOrgNode; level: number }> = [];
  function walk(node: HrCoreOrgNode, level: number) {
    flatNodes.push({ node, level });
    for (const child of node.children) {
      walk(child, level + 1);
    }
  }
  roots.forEach((r) => walk(r, 0));

  const drawHeader = () => {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 20, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("STRUKTUR ORGANISASI (HR CORE TREE)", margin, 8.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    const info = [
      `Total Org-Unit: ${flatNodes.length}`,
      query?.trim() ? `Filter: "${query.trim()}"` : null,
      lastLoad ? `Snapshot: ${formatWibTimestamp(new Date(lastLoad))}` : null,
      `Dicetak: ${formatWibTimestamp()}`,
    ]
      .filter(Boolean)
      .join("  •  ");
    doc.text(truncateLine(doc, info, pageW - margin * 2), margin, 14.5);
  };

  drawHeader();
  let y = 27;

  for (let i = 0; i < flatNodes.length; i++) {
    if (y > pageH - 14) {
      doc.addPage();
      drawHeader();
      y = 27;
    }
    const { node, level } = flatNodes[i];
    const indent = Math.min(level * 6, 72);
    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 4, pageW - margin * 2, 5.6, "F");
    }

    doc.setFillColor(16, 185, 129);
    doc.circle(margin + 2 + indent, y - 1.2, 1, "F");

    doc.setFont("helvetica", level === 0 ? "bold" : "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(
      truncateLine(doc, `${level > 0 ? "└ " : ""}${node.name}`, 185 - indent),
      margin + 4.5 + indent,
      y
    );

    doc.setFont("courier", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`${node.code} · depth ${node.depth}`, pageW - margin - 2, y, {
      align: "right",
    });
    y += 5.6;
  }

  if (selectedNode) {
    if (y > pageH - 42) {
      doc.addPage();
      drawHeader();
      y = 27;
    } else {
      y += 6;
    }
    doc.setFillColor(236, 253, 245);
    doc.roundedRect(margin, y, pageW - margin * 2, 10, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(6, 78, 59);
    doc.text(
      `Detail Unit Dipilih: ${selectedNode.name} (${selectedNode.code}) — ${selectedPositions.length} posisi aktif`,
      margin + 4,
      y + 6.3
    );
    y += 14;

    for (const pos of selectedPositions) {
      if (y > pageH - 14) {
        doc.addPage();
        drawHeader();
        y = 27;
      }
      doc.setFont("courier", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text(pos.positionCode, margin + 4, y);
      doc.setFont("helvetica", "normal");
      doc.text(pos.positionName || "-", margin + 32, y);
      y += 5.2;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Harmoni HR Monitoring • Halaman ${p} dari ${totalPages}`,
      pageW - margin,
      pageH - 6,
      { align: "right" }
    );
  }

  const filename = `struktur-organisasi-hrcore-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return { filename, nodeCount: flatNodes.length };
}

export async function exportBcOrgTreePdf(params: {
  roots: BcOrgUnitNode[];
  meta?: {
    directorate?: string;
    bu?: string;
    status?: string;
    searchQuery?: string;
    updatedAt?: string;
  };
}) {
  const { roots, meta } = params;
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;

  type FlatBcEntry =
    | { kind: "unit"; unit: BcOrgUnitNode; depth: number }
    | {
        kind: "position";
        depth: number;
        position: BcOrgUnitNode["positions"][number];
      };

  const entries: FlatBcEntry[] = [];
  let totalPositions = 0;

  function walk(unit: BcOrgUnitNode, depth: number) {
    entries.push({ kind: "unit", unit, depth });
    for (const pos of unit.positions) {
      totalPositions += 1;
      entries.push({ kind: "position", depth: depth + 1, position: pos });
    }
    for (const child of unit.children) {
      walk(child, depth + 1);
    }
  }
  roots.forEach((r) => walk(r, 0));

  const levelRgb: Record<string, [number, number, number]> = {
    DIRECTORATE: [5, 150, 105],
    DIVISION: [37, 99, 235],
    SUB_DIVISION: [79, 70, 229],
    DEPARTMENT: [217, 119, 6],
    SECTION: [147, 51, 234],
    UNIT: [13, 148, 136],
  };

  const drawHeader = () => {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 20, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("STRUKTUR ORGANISASI PT BERAU COAL (HIRARKI 7 LEVEL)", margin, 8.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    const info = [
      `Total Posisi: ${totalPositions}`,
      meta?.directorate && meta.directorate !== "ALL" ? `Dir: ${meta.directorate}` : "Semua Direktorat",
      meta?.bu && meta.bu !== "ALL" ? `BU: ${meta.bu}` : null,
      meta?.status && meta.status !== "ALL" ? `Status: ${meta.status}` : null,
      meta?.searchQuery?.trim() ? `Cari: "${meta.searchQuery.trim()}"` : null,
      meta?.updatedAt ? `Update: ${meta.updatedAt}` : null,
      `Dicetak: ${formatWibTimestamp()}`,
    ]
      .filter(Boolean)
      .join("  •  ");
    doc.text(truncateLine(doc, info, pageW - margin * 2), margin, 14.5);
  };

  drawHeader();
  let y = 26;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (y > pageH - 13) {
      doc.addPage();
      drawHeader();
      y = 26;
    }

    if (entry.kind === "unit") {
      const { unit, depth } = entry;
      const indent = Math.min(depth * 7, 63);
      const color = levelRgb[unit.level] ?? [15, 23, 42];
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(margin + indent, y - 3.8, pageW - margin * 2 - indent, 5.8, 1, 1, "F");

      doc.setFillColor(...color);
      doc.rect(margin + indent, y - 3.8, 1.4, 5.8, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...color);
      doc.text(unit.levelLabel, margin + indent + 3, y);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      const labelStart = margin + indent + 28;
      doc.text(
        truncateLine(doc, unit.name, pageW - margin - labelStart - 45),
        labelStart,
        y
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.2);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${unit.filledPositions}/${unit.totalPositions} terisi`,
        pageW - margin - 2,
        y,
        { align: "right" }
      );
      y += 6.2;
    } else {
      const { depth, position } = entry;
      const indent = Math.min(depth * 7, 70);
      if (i % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin + indent, y - 3.6, pageW - margin * 2 - indent, 5.2, "F");
      }

      doc.setFillColor(
        position.isVacant ? 225 : 16,
        position.isVacant ? 29 : 185,
        position.isVacant ? 72 : 129
      );
      doc.circle(margin + indent + 2, y - 1.1, 0.9, "F");

      doc.setFont("helvetica", position.isHead ? "bold" : "normal");
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      const posPrefix = position.isHead ? "[Head] " : "";
      const leftText = `${posPrefix}${position.position}`;
      doc.text(
        truncateLine(doc, leftText, 95),
        margin + indent + 4.5,
        y
      );

      doc.setFont("helvetica", position.isVacant ? "italic" : "normal");
      doc.setTextColor(
        position.isVacant ? 190 : 51,
        position.isVacant ? 18 : 65,
        position.isVacant ? 60 : 85
      );
      const holderInfo = position.isVacant
        ? "VACANT"
        : `${position.name}${position.nik ? ` (${position.nik})` : ""}`;
      doc.text(
        truncateLine(doc, holderInfo, 90),
        margin + indent + 102,
        y
      );

      const metaTags = [position.bu, position.company, position.costCenterPayroll ? `CC ${position.costCenterPayroll}` : ""]
        .filter(Boolean)
        .join(" · ");
      if (metaTags) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(truncateLine(doc, metaTags, 55), pageW - margin - 2, y, { align: "right" });
      }
      y += 5.4;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Harmoni HR Monitoring • Halaman ${p} dari ${totalPages}`,
      pageW - margin,
      pageH - 6,
      { align: "right" }
    );
  }

  const filename = `struktur-organisasi-bc-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return { filename, totalPositions };
}
