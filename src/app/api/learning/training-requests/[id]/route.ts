import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLE, isAdmin } from "@/lib/roles";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE } from "@/lib/workspaces";
import {
  deleteEmployeeTrainingRequest,
  getEmployeeTrainingRequestById,
  updateEmployeeTrainingRequest,
  updateTrainingRequestStatus,
} from "@/lib/services/training-catalog.service";
import {
  listEmployeeMaster,
  resolveEmployeeForSession,
} from "@/lib/services/hr-modules.service";

const approveRejectSchema = z.object({
  status: z.enum(["APPROVED_BY_LEADER", "REJECTED_BY_LEADER"]),
  leaderNotes: z.string().optional(),
});

const editRequestSchema = z.object({
  action: z.literal("UPDATE_REQUEST"),
  catalogItemId: z.string().min(1).optional(),
  preAssessmentNotes: z.string().optional(),
});

async function checkOwnership(
  session: { user: { id: string; role?: string; name?: string | null; email?: string | null } },
  existingItem: { employeePersonnelNumber: string; employeeName: string }
) {
  if (isAdmin(session.user.role)) return true;

  const [profile, allEmployeesMaster] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: session.user.id } }),
    listEmployeeMaster(),
  ]);
  const emp = resolveEmployeeForSession(allEmployeesMaster, session.user);
  const nikMatches =
    (profile?.nik && profile.nik === existingItem.employeePersonnelNumber) ||
    (emp?.employeeId && emp.employeeId === existingItem.employeePersonnelNumber);
  const nameMatches =
    (session.user.name &&
      session.user.name.toLowerCase().trim() === existingItem.employeeName.toLowerCase().trim()) ||
    (emp?.name &&
      emp.name.toLowerCase().trim() === existingItem.employeeName.toLowerCase().trim());

  return Boolean(nikMatches || nameMatches);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const targetId = decodeURIComponent(id || "").trim();
  const item = await getEmployeeTrainingRequestById(targetId);
  if (!item) {
    return NextResponse.json(
      { error: "Pengajuan training tidak ditemukan" },
      { status: 404 }
    );
  }
  return NextResponse.json({ request: item });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const targetId = decodeURIComponent(id || "").trim();
  const json = await request.json().catch(() => null);

  // Branch A: Employee/Admin edits pending request content
  const editParsed = editRequestSchema.safeParse(json);
  if (editParsed.success) {
    const existingItem = await getEmployeeTrainingRequestById(targetId);
    if (!existingItem) {
      return NextResponse.json(
        { error: `Pengajuan training dengan ID "${targetId}" tidak ditemukan.` },
        { status: 404 }
      );
    }

    const canModify = await checkOwnership(session, existingItem);
    if (!canModify) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk mengedit pengajuan ini." },
        { status: 403 }
      );
    }

    if (
      existingItem.status !== "PENDING_LEADER_APPROVAL" &&
      !isAdmin(session.user.role)
    ) {
      return NextResponse.json(
        { error: "Hanya pengajuan berstatus Menunggu Approval Atasan yang dapat diedit." },
        { status: 400 }
      );
    }

    try {
      const updated = await updateEmployeeTrainingRequest(targetId, {
        catalogItemId: editParsed.data.catalogItemId,
        preAssessmentNotes: editParsed.data.preAssessmentNotes,
      });
      return NextResponse.json({ request: updated });
    } catch (err: any) {
      return NextResponse.json(
        { error: err?.message || "Gagal memperbarui pengajuan training." },
        { status: 400 }
      );
    }
  }

  // Branch B: Leader Approves or Rejects training request
  const parsed = approveRejectSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Status tidak valid" },
      { status: 400 }
    );
  }

  const [allEmployeesMaster, existingItem] = await Promise.all([
    listEmployeeMaster(),
    getEmployeeTrainingRequestById(targetId),
  ]);

  if (!existingItem) {
    return NextResponse.json(
      { error: `Pengajuan training dengan ID "${targetId}" tidak ditemukan.` },
      { status: 404 }
    );
  }

  const userNameLower = (session.user.name || "").toLowerCase().trim();
  const employeeInDakar = resolveEmployeeForSession(allEmployeesMaster, session.user, {
    allowFebriwiadiAlias: true,
  });

  const directSubordinates = allEmployeesMaster.filter((emp) => {
    const sup = (emp.supervisorName || "").toLowerCase().trim();
    if (!sup || sup === "-" || sup === "unknown") return false;
    if (employeeInDakar) {
      const empName = employeeInDakar.name.toLowerCase().trim();
      if (
        sup === empName ||
        sup.includes(empName) ||
        empName.includes(sup) ||
        empName.split(" ").some((p) => p.length >= 4 && sup.includes(p))
      ) {
        return true;
      }
    }
    if (userNameLower && userNameLower.length >= 4) {
      if (
        sup === userNameLower ||
        sup.includes(userNameLower) ||
        userNameLower.includes(sup) ||
        userNameLower.split(" ").some((p) => p.length >= 4 && sup.includes(p))
      ) {
        return true;
      }
    }
    return false;
  });

  const isLeader = directSubordinates.length > 0 || session.user.role === ROLE.MANAGER;

  if (!isLeader) {
    return NextResponse.json(
      {
        error:
          "Akses ditolak: Persetujuan pengajuan training hanya dapat dilakukan oleh Leader / Atasan Langsung. Dari sisi HR hanya memiliki wewenang monitoring.",
      },
      { status: 403 }
    );
  }

  const reviewerName = employeeInDakar?.name || session.user.name || "Leader / Atasan";

  try {
    const updated = await updateTrainingRequestStatus(
      targetId,
      parsed.data.status,
      parsed.data.leaderNotes,
      reviewerName
    );

    if (!updated) {
      return NextResponse.json(
        { error: `Pengajuan training dengan ID "${targetId}" tidak ditemukan.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ request: updated });
  } catch (err: any) {
    console.error("[TRAINING_REQUEST_PATCH]", err);
    return NextResponse.json(
      { error: err.message || "Gagal memperbarui status pengajuan" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const targetId = decodeURIComponent(id || "").trim();
  const existingItem = await getEmployeeTrainingRequestById(targetId);

  if (!existingItem) {
    return NextResponse.json(
      { error: `Pengajuan training dengan ID "${targetId}" tidak ditemukan.` },
      { status: 404 }
    );
  }

  const [isOwnerOrAdmin, isLearningEditor] = await Promise.all([
    checkOwnership(session, existingItem),
    canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.LEARNING, "EDITOR"),
  ]);

  if (!isOwnerOrAdmin && !isLearningEditor) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin untuk menghapus pengajuan ini." },
      { status: 403 }
    );
  }

  if (
    existingItem.status !== "PENDING_LEADER_APPROVAL" &&
    !isAdmin(session.user.role) &&
    !isLearningEditor
  ) {
    return NextResponse.json(
      { error: "Hanya pengajuan berstatus Menunggu Approval Atasan yang dapat dibatalkan oleh karyawan." },
      { status: 400 }
    );
  }

  const ok = await deleteEmployeeTrainingRequest(targetId);
  if (!ok) {
    return NextResponse.json(
      { error: "Gagal menghapus pengajuan training." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, deletedId: targetId });
}
