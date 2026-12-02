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
import { mapDbCatalogToItem } from "@/lib/services/training-catalog.service";

const updateCatalogSchema = z.object({
  entity: z.string().trim().min(1).max(20),
  rawTitle: z.string().trim().optional(),
  trainingTitle: z.string().trim().min(2, "Nama kegiatan standar wajib diisi").max(300),
  category: z.string().trim().min(1).max(80),
  vendor: z.string().trim().min(1).max(200),
  trainingType: z.string().trim().min(1).max(40),
  tnaStatus: z.string().trim().min(1).max(40),
  skill: z.string().trim().optional(),
  stemType: z.enum(["STEM", "Non-STEM"]).optional(),
  totalCost: z.number().min(0).optional(),
  budgetCode: z.string().trim().optional(),
  scheduleDate: z.string().trim().optional(),
  description: z.string().trim().optional(),
});

async function requireCatalogEditor() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      session: null,
    };
  }
  const [hasLearningEdit, hasTalentEdit] = await Promise.all([
    canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.LEARNING, "EDITOR"),
    canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.TALENT, "EDITOR"),
  ]);
  if (!isAdmin(session.user.role) && !hasLearningEdit && !hasTalentEdit) {
    return {
      error: NextResponse.json(
        { error: "Akses editor workspace Talent / Learning diperlukan." },
        { status: 403 }
      ),
      session: null,
    };
  }
  return { error: null, session };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireCatalogEditor();
  if (guard.error) return guard.error;

  const { id } = await params;
  const targetId = decodeURIComponent(id || "").trim();

  const existing = await prisma.trainingCatalog.findUnique({
    where: { id: targetId },
  });
  if (!existing) {
    return NextResponse.json(
      { error: `Item katalog '${targetId}' tidak ditemukan.` },
      { status: 404 }
    );
  }

  const parsed = updateCatalogSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data katalog tidak valid." },
      { status: 400 }
    );
  }

  const normalized = normalizeCatalogRecord({
    id: targetId,
    entity: parsed.data.entity,
    rawTitle: parsed.data.rawTitle || parsed.data.trainingTitle,
    trainingTitle: parsed.data.trainingTitle,
    category: parsed.data.category,
    vendor: parsed.data.vendor,
    trainingType: parsed.data.trainingType,
    tnaStatus: parsed.data.tnaStatus,
    skill: parsed.data.skill,
    stemType: parsed.data.stemType,
    totalCost: parsed.data.totalCost ?? Number(existing.totalCost ?? 0),
    budgetCode: parsed.data.budgetCode,
    scheduleDate: parsed.data.scheduleDate,
    description: parsed.data.description,
  });

  const updated = await prisma.trainingCatalog.update({
    where: { id: targetId },
    data: {
      entity: normalized.entity,
      rawTitle: normalized.rawTitle,
      trainingTitle: normalized.trainingTitle,
      category: normalized.category,
      skill: normalized.skill,
      stemType: normalized.stemType,
      trainingType: normalized.trainingType,
      tnaStatus: normalized.tnaStatus,
      vendor: normalized.vendor,
      totalCost: normalized.totalCost,
      budgetCode: normalized.budgetCode,
      scheduleDate: normalized.scheduleDate,
      preAssessmentRequired: normalized.preAssessmentRequired,
      targetAudience: normalized.targetAudience,
      description: normalized.description,
    },
  });

  revalidatePath("/talent/development-program");
  revalidatePath("/learning/idp");
  revalidatePath("/trainings");

  return NextResponse.json({ item: mapDbCatalogToItem(updated) });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireCatalogEditor();
  if (guard.error) return guard.error;

  const { id } = await params;
  const targetId = decodeURIComponent(id || "").trim();

  const existing = await prisma.trainingCatalog.findUnique({
    where: { id: targetId },
  });
  if (!existing) {
    return NextResponse.json(
      { error: `Item katalog '${targetId}' tidak ditemukan.` },
      { status: 404 }
    );
  }

  await prisma.trainingCatalog.delete({
    where: { id: targetId },
  });

  revalidatePath("/talent/development-program");
  revalidatePath("/learning/idp");
  revalidatePath("/trainings");

  return NextResponse.json({ success: true, deletedId: targetId });
}
