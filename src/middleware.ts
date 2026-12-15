import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { canAccessAdminPath, getDefaultDestination } from "@/lib/roles";
import { isRoutePermitted } from "@/lib/menu-catalogue";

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

async function resolveSessionToken(req: NextRequest) {
  const secret = process.env.NEXTAUTH_SECRET;
  const direct = await getToken({ req, secret });
  if (direct) return direct;

  // Behind an HTTP reverse proxy (Nginx -> 127.0.0.1:3000), req.nextUrl.protocol
  // is http:, while the browser cookie on HTTPS is __Secure-next-auth.session-token.
  const secure = await getToken({ req, secret, secureCookie: true });
  if (secure) return secure;

  return getToken({ req, secret, secureCookie: false });
}

export default async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path === "/login") {
    return NextResponse.next();
  }

  const origin = resolvePublicOrigin(req);
  const token = await resolveSessionToken(req);

  if (!token) {
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("callbackUrl", `${path}${req.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  const role = token.role as string | undefined;
  const allowed = Array.isArray(token.allowedRoutes) ? (token.allowedRoutes as string[]) : null;

  const hasBackofficeAccess =
    canAccessAdminPath(path, role) || isRoutePermitted(path, role, allowed);
  if ((path.startsWith("/admin") || path.startsWith("/recruitment")) && !hasBackofficeAccess) {
    return NextResponse.redirect(new URL(getDefaultDestination(role), origin));
  }

  if (path.startsWith("/organization-development/goal-setting") && role !== "SUPER_ADMIN") {
    return NextResponse.redirect(new URL("/organization-development", origin));
  }

  if (
    (path.startsWith("/talent/talent-monitoring") || path.startsWith("/talent/talent-pool")) &&
    role !== "SUPER_ADMIN"
  ) {
    return NextResponse.redirect(new URL("/talent", origin));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/career-path/:path*",
    "/current-gap/:path*",
    "/tasks/:path*",
    "/presentation/:path*",
    "/coaching/:path*",
    "/profile/:path*",
    "/admin/:path*",
    "/recruitment/:path*",
    "/organization-development/:path*",
    "/talent/:path*",
    "/learning/:path*",
    "/retire/:path*",
    "/workspaces",
    "/account",
    "/login",
  ],
};
