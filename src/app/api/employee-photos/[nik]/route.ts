import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getEmployeePhotoDir, isValidPhotoNik } from "@/lib/employee-photos";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ nik: string }> }
) {
  const { nik } = await context.params;
  const cleanNik = decodeURIComponent(nik).trim();
  if (!isValidPhotoNik(cleanNik)) {
    return new NextResponse("Invalid NIK", { status: 400 });
  }

  const filePath = path.join(getEmployeePhotoDir(), `${cleanNik}.jpg`);
  try {
    const buffer = await fs.readFile(filePath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return new NextResponse("Photo not found", { status: 404 });
  }
}
