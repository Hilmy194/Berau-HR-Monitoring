import { NextRequest, NextResponse } from "next/server";
import { WORKSPACE_MODE_COOKIE } from "@/lib/workspace-mode";

export async function GET(req: NextRequest) {
  const modeParam = req.nextUrl.searchParams.get("mode");
  const mode = modeParam === "leader" ? "leader" : "hr";

  const rawNext = req.nextUrl.searchParams.get("next") || "/admin";
  const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/admin";

  const response = NextResponse.redirect(new URL(safeNext, req.url));
  response.cookies.set(WORKSPACE_MODE_COOKIE, mode, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 12,
  });

  return response;
}
