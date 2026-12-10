import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  listPresentationSessions,
  submitPresentationEvaluation,
} from "@/lib/services/panelist-presentation.service";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      sessionId?: string;
      presentationDate?: string;
      panelistName?: string;
      panelistEmail?: string;
      participantName?: string;
      participantDept?: string;
      scores?: Record<string, number>;
      strength?: string;
      weakness?: string;
      conclusion?: string;
      additionalNote?: string;
    };

    if (
      !body.presentationDate ||
      !body.panelistName?.trim() ||
      !body.participantName?.trim() ||
      !body.conclusion?.trim() ||
      !body.scores
    ) {
      return NextResponse.json(
        {
          error:
            "Tanggal presentasi, nama penilai, nama peserta, kesimpulan, dan nilai kriteria wajib diisi.",
        },
        { status: 400 }
      );
    }

    const created = await submitPresentationEvaluation({
      sessionId: body.sessionId,
      presentationDate: body.presentationDate,
      panelistName: body.panelistName,
      panelistEmail: body.panelistEmail || session.user.email || undefined,
      participantName: body.participantName,
      participantDept: body.participantDept || "-",
      scores: body.scores,
      strength: body.strength,
      weakness: body.weakness,
      conclusion: body.conclusion,
      additionalNote: body.additionalNote,
      submittedById: session.user.id,
    });

    const sessions = await listPresentationSessions();
    return NextResponse.json({ success: true, id: created.id, sessions });
  } catch (error) {
    console.error("[PRESENTATION_EVALUATE_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Gagal menyimpan penilaian presentasi." },
      { status: 500 }
    );
  }
}
