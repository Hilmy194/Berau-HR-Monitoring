import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import {
  deletePresentationSession,
  getPresentationSessionDetail,
  listPresentationSessions,
  updatePresentationSession,
} from "@/lib/services/panelist-presentation.service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isRoutePermitted("/panelist-presentation", session.user.role, session.user.allowedRoutes)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { sessionId } = await params;
  const detail = await getPresentationSessionDetail(sessionId);
  if (!detail) {
    return NextResponse.json({ error: "Sesi presentasi tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ detail });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isRoutePermitted("/panelist-presentation", session.user.role, session.user.allowedRoutes)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { sessionId } = await params;
    const body = (await request.json()) as {
      participantName?: string;
      participantNik?: string | null;
      participantDept?: string;
      presentationType?: string;
      title?: string | null;
      presentationDate?: string;
      presentationTime?: string | null;
      location?: string | null;
      finalResult?: string | null;
      panelists?: Array<{ nik?: string; name: string; email?: string }>;
    };

    const isOnlyFinalResultUpdate =
      body.finalResult !== undefined &&
      body.participantName === undefined &&
      body.panelists === undefined;

    if (!isOnlyFinalResultUpdate && !body.participantName?.trim()) {
      return NextResponse.json({ error: "Nama peserta wajib diisi." }, { status: 400 });
    }
    if (Array.isArray(body.panelists) && body.panelists.length === 0) {
      return NextResponse.json({ error: "Minimal 1 panelist harus dipilih." }, { status: 400 });
    }

    const fwdHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const fwdProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    const host = request.headers.get("host")?.trim();
    const reqUrl = new URL(request.url);
    const baseUrl =
      fwdHost && !fwdHost.startsWith("localhost") && !fwdHost.startsWith("127.0.0.1")
        ? `${fwdProto}://${fwdHost}`
        : host && !host.startsWith("localhost") && !host.startsWith("127.0.0.1")
          ? `${reqUrl.protocol.replace(":", "") || "https"}://${host}`
          : process.env.HARMONI_URL && !process.env.HARMONI_URL.includes("localhost") && !process.env.HARMONI_URL.includes("127.0.0.1")
            ? process.env.HARMONI_URL.replace(/\/$/, "")
            : `${reqUrl.protocol}//${reqUrl.host}`;

    const updated = await updatePresentationSession(sessionId, { ...body, baseUrl });
    const sessions = await listPresentationSessions();
    return NextResponse.json({
      session: updated,
      emailResults: updated.emailResults,
      sessions,
    });
  } catch (err) {
    console.error("[PRESENTATION_SESSION_PATCH]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui sesi presentasi." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isRoutePermitted("/panelist-presentation", session.user.role, session.user.allowedRoutes)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { sessionId } = await params;
    await deletePresentationSession(sessionId);
    const sessions = await listPresentationSessions();
    return NextResponse.json({ ok: true, sessions });
  } catch (err) {
    console.error("[PRESENTATION_SESSION_DELETE]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus sesi presentasi." },
      { status: 500 }
    );
  }
}
