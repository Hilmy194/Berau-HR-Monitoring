import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import {
  ensureWeSignDailyScheduler,
  getNextWeSignSchedule,
  readWeSignSyncState,
  startWeSignSync,
} from "@/lib/wesign-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  ensureWeSignDailyScheduler();

  return NextResponse.json({
    ...(await readWeSignSyncState()),
    schedule: getNextWeSignSchedule(),
  });
}

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (
    !isRoutePermitted(
      "/organization-development/employee-movement",
      session.user.role,
      session.user.allowedRoutes
    )
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  ensureWeSignDailyScheduler();
  const res = await startWeSignSync("manual");
  if (!res.started) {
    return NextResponse.json({ error: res.reason || "Sync sedang berjalan." }, { status: 409 });
  }

  return NextResponse.json(
    { message: "Sinkronisasi WeSign dimulai di latar belakang." },
    { status: 202 }
  );
}
