import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/roles";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE } from "@/lib/workspaces";
import { normalizeCatalogRecord } from "@/lib/data/real-training-catalog";
import { listTrainingCatalog, mapDbCatalogToItem } from "@/lib/services/training-catalog.service";
import { buildTrainingCatalogCsv } from "@/lib/services/training-catalog-import.service";

const createCatalogSchema = z.object({
  id: z.string().trim().min(1, "ID wajib diisi").max(40),
  entity: z.string().trim().min(1).max(20).default("BC"),
  rawTitle: z.string().trim().optional(),
  trainingTitle: z.string().trim().min(2, "Nama kegiatan standar wajib diisi").max(300),
  category: z.string().trim().min(1).max(80).default("Training"),
  vendor: z.string().trim().min(1).max(200).default("Internal"),
  trainingType: z.string().trim().min(1).max(40).default("Public"),
  tnaStatus: z.string().trim().min(1).max(40).default("TNA"),
  skill: z.string().trim().optional(),
  stemType: z.enum(["STEM", "Non-STEM"]).optional(),
  totalCost: z.number().min(0).optional(),
  budgetCode: z.string().trim().optional(),
  scheduleDate: z.string().trim().optional(),
  description: z.string().trim().optional(),
});

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const entity = searchParams.get("entity") || undefined;
  const category = searchParams.get("category") || undefined;
  const tnaStatus = searchParams.get("tnaStatus") || undefined;
  const stemType = searchParams.get("stemType") || undefined;
  const skill = searchParams.get("skill") || undefined;
  const trainingType = searchParams.get("trainingType") || undefined;
  const search = searchParams.get("search") || undefined;
  const format = searchParams.get("format") || "json";

  try {
    const catalog = await listTrainingCatalog({
      entity,
      category,
      tnaStatus,
      stemType,
      skill,
      trainingType,
      search,
    });

    if (format === "csv") {
      const csv = buildTrainingCatalogCsv(catalog);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="katalog-training-harmoni.csv"',
        },
      });
    }

    return NextResponse.json({ catalog });
  } catch (err: any) {
    console.error("[TRAINING_CATALOG_GET]", err);
    return NextResponse.json({ error: "Gagal mengambil katalog training" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [hasLearningEdit, hasTalentEdit] = await Promise.all([
    canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.LEARNING, "EDITOR"),
    canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.TALENT, "EDITOR"),
  ]);

  if (!isAdmin(session.user.role) && !hasLearningEdit && !hasTalentEdit) {
    return NextResponse.json(
      { error: "Akses editor workspace Talent / Learning diperlukan." },
      { status: 403 }
    );
  }

  const parsed = createCatalogSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data katalog tidak valid." },
      { status: 400 }
    );
  }

  const normalized = normalizeCatalogRecord({
    id: parsed.data.id,
    entity: parsed.data.entity,
    rawTitle: parsed.data.rawTitle || parsed.data.trainingTitle,
    trainingTitle: parsed.data.trainingTitle,
    category: parsed.data.category,
    vendor: parsed.data.vendor,
    trainingType: parsed.data.trainingType,
    tnaStatus: parsed.data.tnaStatus,
    skill: parsed.data.skill,
    stemType: parsed.data.stemType,
    totalCost: parsed.data.totalCost,
    budgetCode: parsed.data.budgetCode,
    scheduleDate: parsed.data.scheduleDate,
    description: parsed.data.description,
  });

  try {
    const existing = await prisma.trainingCatalog.findUnique({
      where: { id: normalized.id },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Kode ID '${normalized.id}' sudah terdaftar di katalog.` },
        { status: 409 }
      );
    }

    const created = await prisma.trainingCatalog.create({ data: normalized });
    revalidatePath("/talent/development-program");
    revalidatePath("/learning/idp");
    revalidatePath("/trainings");

    return NextResponse.json({ item: mapDbCatalogToItem(created) }, { status: 201 });
  } catch (err: any) {
    console.error("[TRAINING_CATALOG_POST]", err);
    return NextResponse.json(
      { error: err?.message || "Gagal menambahkan item katalog training." },
      { status: 500 }
    );
  }
}
