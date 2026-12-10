import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  createPresentationSessionAndNotify,
  listPresentationSessions,
  type AssignedPanelistInput,
} from "@/lib/services/panelist-presentation.service";

function resolvePublicOrigin(req: Request): string {
  const fwdHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const fwdProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (fwdHost && !fwdHost.startsWith("localhost") && !fwdHost.startsWith("127.0.0.1")) {
    return `${fwdProto}://${fwdHost}`;
  }
  const host = req.headers.get("host")?.trim();
  if (host && !host.startsWith("localhost") && !host.startsWith("127.0.0.1")) {
    const reqUrl = new URL(req.url);
    const proto = reqUrl.protocol.replace(":", "") || "https";
    return `${proto}://${host}`;
  }
  const envUrl = process.env.HARMONI_URL || process.env.NEXTAUTH_URL;
  if (envUrl && !envUrl.includes("localhost") && !envUrl.includes("127.0.0.1")) {
    return envUrl.replace(/\/$/, "");
  }
  const reqUrl = new URL(req.url);
  return `${reqUrl.protocol}//${reqUrl.host}`;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sessions = await listPresentationSessions();
  return NextResponse.json({ sessions });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      participantName?: string;
      participantNik?: string;
      participantDept?: string;
      presentationType?: string;
      title?: string;
      presentationDate?: string;
      presentationTime?: string;
      location?: string;
      panelists?: AssignedPanelistInput[];
    };

    if (
      !body.participantName?.trim() ||
      !body.presentationDate ||
      !body.panelists?.length
    ) {
      return NextResponse.json(
        {
          error:
            "Nama peserta, tanggal presentasi, dan minimal 1 panelis wajib diisi.",
        },
        { status: 400 }
      );
    }

    const baseUrl = resolvePublicOrigin(request);

    const created = await createPresentationSessionAndNotify({
      participantName: body.participantName,
      participantNik: body.participantNik,
      participantDept: body.participantDept || "-",
      presentationType: body.presentationType || "Coaching",
      title: body.title,
      presentationDate: body.presentationDate,
      presentationTime: body.presentationTime,
      location: body.location,
      panelists: body.panelists,
      createdById: session.user.id,
      createdByName: session.user.name,
      baseUrl,
    });

    const sessions = await listPresentationSessions();
    return NextResponse.json({
      success: true,
      sessionId: created.sessionId,
      emailResults: created.emailResults,
      sessions,
    });
  } catch (error) {
    console.error("[PRESENTATION_SESSION_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Gagal membuat sesi presentasi." },
      { status: 500 }
    );
  }
}
