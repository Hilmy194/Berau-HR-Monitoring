import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { getCompetencyById } from "@/lib/services/organization-development.service";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isRoutePermitted("/organization-development/skills", session.user.role, session.user.allowedRoutes)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const { id } = await params;
    const competency = await getCompetencyById(id);
    if (!competency) return NextResponse.json({ error: "Competency not found." }, { status: 404 });
    return NextResponse.json(competency);
  } catch {
    return NextResponse.json({ error: "Failed to load competency." }, { status: 500 });
  }
}
