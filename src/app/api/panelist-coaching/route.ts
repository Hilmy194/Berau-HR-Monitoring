import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  createPanelistEvaluation,
  getPanelistCoachingDashboard,
} from "@/lib/services/panelist-coaching.service";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await getPanelistCoachingDashboard();
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      presentationDate?: string;
      panelistName?: string;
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

    const created = await createPanelistEvaluation({
      presentationDate: body.presentationDate,
      panelistName: body.panelistName,
      participantName: body.participantName,
      participantDept: body.participantDept || "-",
      scores: body.scores,
      strength: body.strength,
      weakness: body.weakness,
      conclusion: body.conclusion,
      additionalNote: body.additionalNote,
      submittedById: session.user.id,
    });

    const dashboard = await getPanelistCoachingDashboard();
    return NextResponse.json({ success: true, id: created.id, dashboard });
  } catch (error) {
    console.error("[PANELIST_COACHING_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Gagal menyimpan penilaian panelist." },
      { status: 500 }
    );
  }
}
