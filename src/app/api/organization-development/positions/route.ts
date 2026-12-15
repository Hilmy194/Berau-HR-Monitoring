import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { getPositions } from "@/lib/services/organization-development.service";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isRoutePermitted("/organization-development", session.user.role, session.user.allowedRoutes)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    return NextResponse.json(await getPositions(Object.fromEntries(request.nextUrl.searchParams)));
  } catch {
    return NextResponse.json({ error: "Failed to load positions." }, { status: 500 });
  }
}
