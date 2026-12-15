import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { getPositionById } from "@/lib/services/organization-development.service";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isRoutePermitted("/organization-development", session.user.role, session.user.allowedRoutes)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const { id } = await params;
    const position = await getPositionById(id);
    if (!position) return NextResponse.json({ error: "Position not found." }, { status: 404 });
    return NextResponse.json(position);
  } catch {
    return NextResponse.json({ error: "Failed to load position." }, { status: 500 });
  }
}
