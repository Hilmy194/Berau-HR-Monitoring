import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { listEmployeeMaster, resolveEmployeeForSession } from "@/lib/services/hr-modules.service";
import { getTalentPositionAiProfile } from "@/lib/services/od-talent-matching.service";
import { runTalentAiAnalysis } from "@/lib/services/talent-ai.service";

const requestSchema = z.object({
  analysisType: z.enum(["SKILL_GAP", "CAREER_PATH"]),
});

/**
 * Self-service AI analysis endpoint for employees.
 * Strictly scopes analysis to the authenticated user's own employee record
 * and shares the same `TalentAiAnalysis` database table used by HR.
 */
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Request analisis AI tidak valid." }, { status: 400 });
  }

  const allEmployees = await listEmployeeMaster();
  const employee = resolveEmployeeForSession(allEmployees, session.user);
  if (!employee) {
    return NextResponse.json(
      { error: "Data karyawan tidak ditemukan untuk akun Anda." },
      { status: 404 }
    );
  }

  let targetPosition: string | undefined;
  if (parsed.data.analysisType === "SKILL_GAP") {
    const positionProfile = await getTalentPositionAiProfile(employee.currentPosition);
    targetPosition = positionProfile?.id ?? employee.currentPosition;
  }

  try {
    const result = await runTalentAiAnalysis({
      analysisType: parsed.data.analysisType,
      employeeId: employee.profileId,
      targetPosition,
      requestedBy: session.user.id,
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analisis AI gagal.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
