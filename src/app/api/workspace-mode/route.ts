import { NextRequest, NextResponse } from "next/server";
import { WORKSPACE_MODE_COOKIE } from "@/lib/workspace-mode";

function resolvePublicOrigin(req: NextRequest): string {
  const fwdHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const fwdProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (fwdHost && !fwdHost.startsWith("localhost") && !fwdHost.startsWith("127.0.0.1")) {
    return `${fwdProto}://${fwdHost}`;
  }
  const host = req.headers.get("host")?.trim();
  if (host && !host.startsWith("localhost") && !host.startsWith("127.0.0.1")) {
    const proto = req.nextUrl.protocol.replace(":", "") || "https";
    return `${proto}://${host}`;
  }
  const envUrl = process.env.NEXTAUTH_URL || process.env.HARMONI_URL;
  if (envUrl && !envUrl.includes("localhost") && !envUrl.includes("127.0.0.1")) {
    return envUrl.replace(/\/$/, "");
  }
  return req.url;
}

export async function GET(req: NextRequest) {
  const modeParam = req.nextUrl.searchParams.get("mode");
  const mode = modeParam === "leader" ? "leader" : "hr";

  const rawNext = req.nextUrl.searchParams.get("next") || "/admin";
  const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/admin";

  const baseOrigin = resolvePublicOrigin(req);
  const response = NextResponse.redirect(new URL(safeNext, baseOrigin));
  response.cookies.set(WORKSPACE_MODE_COOKIE, mode, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 12,
  });

  return response;
}
