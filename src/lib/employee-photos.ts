import fs from "node:fs";
import path from "node:path";

const SAFE_NIK_PATTERN = /^[A-Za-z0-9_-]{3,24}$/;

export function getEmployeePhotoDir(): string {
  const configured = process.env.EMPLOYEE_PHOTO_DIR?.trim();
  if (!configured) {
    return path.join(process.cwd(), "public", "uploads", "employee-photos");
  }
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

export function isValidPhotoNik(nik: string): boolean {
  return SAFE_NIK_PATTERN.test(nik);
}

export function getSyncedEmployeePhotoNiks(): Set<string> {
  const dir = getEmployeePhotoDir();
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const niks = new Set<string>();
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".jpg")) continue;
      const nik = entry.name.slice(0, -4);
      if (SAFE_NIK_PATTERN.test(nik)) {
        niks.add(nik);
      }
    }
    return niks;
  } catch {
    return new Set<string>();
  }
}

export function resolveEmployeePhotoUrl(
  nik: string | null | undefined,
  existingPhotoUrl: string | null | undefined,
  syncedNiks?: Set<string>
): string | null {
  if (existingPhotoUrl && existingPhotoUrl.trim()) {
    return existingPhotoUrl.trim();
  }
  const cleanNik = nik?.trim();
  if (!cleanNik || !SAFE_NIK_PATTERN.test(cleanNik)) {
    return null;
  }
  if (syncedNiks) {
    return syncedNiks.has(cleanNik) ? `/api/employee-photos/${encodeURIComponent(cleanNik)}` : null;
  }
  const filePath = path.join(getEmployeePhotoDir(), `${cleanNik}.jpg`);
  return fs.existsSync(filePath) ? `/api/employee-photos/${encodeURIComponent(cleanNik)}` : null;
}
