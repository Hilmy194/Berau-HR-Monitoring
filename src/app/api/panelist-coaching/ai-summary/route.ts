import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { generateAndSaveParticipantAiSummary } from "@/lib/services/panelist-coaching.service";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { participantKey?: string };
    if (!body.participantKey?.trim()) {
      return NextResponse.json(
        { error: "participantKey wajib diisi." },
        { status: 400 }
      );
    }

    const aiSummary = await generateAndSaveParticipantAiSummary(
      body.participantKey.trim()
    );
    return NextResponse.json({ success: true, aiSummary });
  } catch (error) {
    console.error("[PANELIST_AI_SUMMARY_ERROR]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal membuat ringkasan AI.",
      },
      { status: 500 }
    );
  }
}
