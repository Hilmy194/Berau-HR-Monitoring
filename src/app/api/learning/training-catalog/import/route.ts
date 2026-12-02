import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE } from "@/lib/workspaces";
import {
  importTrainingCatalogFromBuffer,
  type CatalogImportMode,
} from "@/lib/services/training-catalog-import.service";

export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [hasLearningEditAccess, hasTalentEditAccess] = await Promise.all([
    canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.LEARNING, "EDITOR"),
    canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.TALENT, "EDITOR"),
  ]);

  if (!isAdmin(session.user.role) && !hasLearningEditAccess && !hasTalentEditAccess) {
    return NextResponse.json(
      { error: "Akses editor workspace Talent / Learning diperlukan." },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const modeRaw = String(formData.get("mode") ?? "upsert").trim().toLowerCase();
    const dryRunRaw = String(formData.get("dryRun") ?? "false").trim().toLowerCase();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Pilih 1 file Excel (.xlsx) atau CSV (.csv) terlebih dahulu." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json({ error: "File upload kosong." }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file maksimal 10 MB." },
        { status: 400 }
      );
    }

    const fileName = file.name || "katalog-training.xlsx";
    if (!/\.(xlsx|csv)$/i.test(fileName)) {
      return NextResponse.json(
        { error: "Format file harus .xlsx (Excel) atau .csv." },
        { status: 400 }
      );
    }

    const mode: CatalogImportMode = modeRaw === "replace" ? "replace" : "upsert";
    const dryRun = dryRunRaw === "true" || dryRunRaw === "1";

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await importTrainingCatalogFromBuffer({
      buffer,
      fileName,
      mode,
      dryRun,
    });

    if (!dryRun) {
      revalidatePath("/learning");
      revalidatePath("/learning/idp");
      revalidatePath("/talent/development-program");
      revalidatePath("/trainings");
    }

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    console.error("[TRAINING_CATALOG_IMPORT_POST]", err);
    return NextResponse.json(
      { error: err?.message || "Gagal memproses file Excel katalog training." },
      { status: 400 }
    );
  }
}
