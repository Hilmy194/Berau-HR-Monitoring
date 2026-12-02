import zlib from "zlib";

export interface XlsxSheet {
  name: string;
  rows: string[][];
}

export interface XlsxWorkbook {
  sheets: XlsxSheet[];
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isNaN(code) ? "" : String.fromCodePoint(code);
    })
    .replace(/&#([0-9]+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isNaN(code) ? "" : String.fromCodePoint(code);
    })
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function extractXmlText(xmlFragment: string): string {
  // Remove phonetic guide runs (<rPh>) before concatenating <t> text
  const withoutPhonetic = xmlFragment.replace(/<rPh\b[\s\S]*?<\/rPh>/gi, "");
  const parts: string[] = [];
  const tRegex = /<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/gi;
  let match: RegExpExecArray | null;
  while ((match = tRegex.exec(withoutPhonetic)) !== null) {
    parts.push(decodeXmlEntities(match[1]));
  }
  if (parts.length > 0) {
    return parts.join("");
  }
  return decodeXmlEntities(withoutPhonetic.replace(/<[^>]+>/g, ""));
}

function parseAttributes(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([A-Za-z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrText)) !== null) {
    attrs[match[1]] = decodeXmlEntities(match[2] ?? match[3] ?? "");
  }
  return attrs;
}

function colRefToIndex(cellRef: string): number {
  const letters = cellRef.replace(/[^A-Za-z]/g, "").toUpperCase();
  let index = 0;
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return index;
}

/**
 * Extracts entries from a ZIP archive (OOXML .xlsx container) using Node built-in zlib.
 * Reads the Central Directory so entries using data descriptors (compressedSize=0 in local header) still work reliably.
 */
function unzipEntries(buffer: Buffer): Map<string, Buffer> {
  const EOCD_SIGNATURE = 0x06054b50;
  const CD_SIGNATURE = 0x02014b50;
  const LOCAL_SIGNATURE = 0x04034b50;

  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (buffer.readUInt32LE(i) === EOCD_SIGNATURE) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error("File Excel (.xlsx) tidak valid: struktur ZIP tidak ditemukan.");
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);

  const entries = new Map<string, Buffer>();
  let cursor = cdOffset;

  for (let entryIdx = 0; entryIdx < totalEntries; entryIdx++) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== CD_SIGNATURE) {
      break;
    }

    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const fileNameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    const fileName = buffer.toString("utf8", cursor + 46, cursor + 46 + fileNameLen);
    cursor += 46 + fileNameLen + extraLen + commentLen;

    if (fileName.endsWith("/")) continue;
    if (localHeaderOffset + 30 > buffer.length || buffer.readUInt32LE(localHeaderOffset) !== LOCAL_SIGNATURE) {
      continue;
    }

    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = Math.min(buffer.length, dataStart + compressedSize);
    const compressedSlice = buffer.subarray(dataStart, dataEnd);

    if (compressionMethod === 0) {
      entries.set(fileName, Buffer.from(compressedSlice));
    } else if (compressionMethod === 8) {
      entries.set(fileName, zlib.inflateRawSync(compressedSlice));
    }
  }

  return entries;
}

function normalizeZipPath(baseDir: string, target: string): string {
  const raw = target.startsWith("/") ? target.slice(1) : `${baseDir}${target}`;
  const segments = raw.split("/");
  const resolved: string[] = [];
  for (const seg of segments) {
    if (!seg || seg === ".") continue;
    if (seg === "..") resolved.pop();
    else resolved.push(seg);
  }
  return resolved.join("/");
}

function parseSharedStrings(xml: string | undefined): string[] {
  if (!xml) return [];
  const strings: string[] = [];
  const siRegex = /<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/gi;
  let match: RegExpExecArray | null;
  while ((match = siRegex.exec(xml)) !== null) {
    strings.push(extractXmlText(match[1]));
  }
  return strings;
}

function parseSheetRows(sheetXml: string, sharedStrings: string[]): string[][] {
  const rows: string[][] = [];
  const sheetDataMatch = sheetXml.match(/<(?:\w+:)?sheetData\b[^>]*>([\s\S]*?)<\/(?:\w+:)?sheetData>/i);
  const body = sheetDataMatch ? sheetDataMatch[1] : sheetXml;

  const rowRegex = /<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/gi;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(body)) !== null) {
    const rowContent = rowMatch[1];
    const cellValues = new Map<number, string>();
    let maxCol = 0;
    let sequentialCol = 1;

    const cellRegex = /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/gi;
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      const attrs = parseAttributes(cellMatch[1] ?? "");
      const inner = cellMatch[2] ?? "";
      const ref = attrs.r ?? "";
      const colIdx = ref ? colRefToIndex(ref) : sequentialCol;
      if (colIdx <= 0) continue;
      sequentialCol = colIdx + 1;

      const cellType = attrs.t ?? "";
      const vMatch = inner.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/i);
      const isMatch = inner.match(/<(?:\w+:)?is\b[^>]*>([\s\S]*?)<\/(?:\w+:)?is>/i);
      const vRaw = vMatch ? decodeXmlEntities(vMatch[1]) : null;

      let value = "";
      if (cellType === "inlineStr") {
        value = isMatch ? extractXmlText(isMatch[1]) : "";
      } else if (cellType === "s" && vRaw !== null && /^\d+$/.test(vRaw.trim())) {
        const idx = parseInt(vRaw.trim(), 10);
        value = idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : "";
      } else if (cellType === "b" && vRaw !== null) {
        value = vRaw.trim() === "1" ? "TRUE" : "FALSE";
      } else if (cellType === "e") {
        value = "";
      } else if (vRaw !== null) {
        value = vRaw;
      } else if (isMatch) {
        value = extractXmlText(isMatch[1]);
      }

      cellValues.set(colIdx, value);
      if (colIdx > maxCol) maxCol = colIdx;
    }

    if (maxCol > 0) {
      const rowArray: string[] = [];
      for (let c = 1; c <= maxCol; c++) {
        rowArray.push(cellValues.get(c) ?? "");
      }
      rows.push(rowArray);
    }
  }

  return rows;
}

/**
 * Checks whether a buffer starts with a PKZIP local header signature (OOXML .xlsx).
 */
export function isXlsxBuffer(buffer: Buffer): boolean {
  return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
}

/**
 * Parses an OOXML `.xlsx` workbook buffer into sheet names and 2D string matrices.
 */
export function readXlsxWorkbook(buffer: Buffer): XlsxWorkbook {
  const entries = unzipEntries(buffer);
  const workbookXml = entries.get("xl/workbook.xml")?.toString("utf8");
  if (!workbookXml) {
    throw new Error("File Excel (.xlsx) tidak valid: xl/workbook.xml tidak ditemukan.");
  }

  const relsXml = entries.get("xl/_rels/workbook.xml.rels")?.toString("utf8") ?? "";
  const relMap = new Map<string, string>();
  const relRegex = /<(?:\w+:)?Relationship\b([^>]*?)\/?\s*>/gi;
  let relMatch: RegExpExecArray | null;
  while ((relMatch = relRegex.exec(relsXml)) !== null) {
    const attrs = parseAttributes(relMatch[1] ?? "");
    if (attrs.Id && attrs.Target) {
      relMap.set(attrs.Id, attrs.Target);
    }
  }

  const sharedStringsXml = entries.get("xl/sharedStrings.xml")?.toString("utf8");
  const sharedStrings = parseSharedStrings(sharedStringsXml);

  const sheets: XlsxSheet[] = [];
  const sheetRegex = /<(?:\w+:)?sheet\b([^>]*?)\/?\s*>/gi;
  let sheetMatch: RegExpExecArray | null;

  while ((sheetMatch = sheetRegex.exec(workbookXml)) !== null) {
    const attrs = parseAttributes(sheetMatch[1] ?? "");
    const name = attrs.name || `Sheet ${sheets.length + 1}`;
    const relId = attrs["r:id"] || attrs.id || "";
    const target = relMap.get(relId);
    if (!target) continue;

    const sheetPath = normalizeZipPath("xl/", target);
    const sheetXml = entries.get(sheetPath)?.toString("utf8");
    if (!sheetXml) continue;

    sheets.push({
      name,
      rows: parseSheetRows(sheetXml, sharedStrings),
    });
  }

  return { sheets };
}
