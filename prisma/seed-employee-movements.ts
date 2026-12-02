import fs from "fs";
import path from "path";
import "./load-env";
import { PrismaClient } from "@prisma/client";
import {
  ingestWeSignMovements,
  parseRawWeSignCsv,
  parseRawWeSignXlsx,
} from "../src/lib/services/employee-movement.service";
import { isXlsxBuffer } from "../src/lib/utils/xlsx-reader";

const prisma = new PrismaClient();

async function main() {
  const customInput = process.argv[2];
  const samplePath = path.resolve(
    process.cwd(),
    customInput || "data/private/wesign-movement-sample.csv"
  );
  if (!fs.existsSync(samplePath)) {
    console.error("Source file not found at:", samplePath);
    process.exit(1);
  }

  const buffer = fs.readFileSync(samplePath);
  const isXlsx = samplePath.toLowerCase().endsWith(".xlsx") || isXlsxBuffer(buffer);
  let sheetName: string | undefined;
  const rawRows = isXlsx
    ? (() => {
        const parsed = parseRawWeSignXlsx(buffer);
        sheetName = parsed.sheetName;
        return parsed.rawRows;
      })()
    : parseRawWeSignCsv(buffer.toString("utf8"));

  console.log(`Parsed ${rawRows.length} raw WeSign rows from ${path.basename(samplePath)}${sheetName ? ` (sheet: ${sheetName})` : ""}.`);

  const summary = await ingestWeSignMovements({
    rawRows,
    sourceSystem: "WESIGN",
    sourceFile: path.basename(samplePath),
    mode: "upsert",
    sheetName,
  });

  console.log("Seed WeSign Employee Movements complete:", summary);
  const totalInDb = await prisma.employeeMovement.count();
  const totalApprovals = await prisma.employeeMovementApproval.count();
  console.log(`DB counts -> employee_movements: ${totalInDb}, employee_movement_approvals: ${totalApprovals}`);
}

main()
  .catch((err) => {
    console.error("Failed to seed employee movements:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

