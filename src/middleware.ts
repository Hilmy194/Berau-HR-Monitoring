import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { canAccessAdminPath, getDefaultDestination } from "@/lib/roles";
import { isRoutePermitted } from "@/lib/menu-catalogue";

function resolvePublicOrigin(req: { headers: Headers; url: string; nextUrl: { protocol: string } }): string {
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

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;
    const role = token?.role as string | undefined;
    const allowed = Array.isArray(token?.allowedRoutes) ? (token.allowedRoutes as string[]) : null;
    const origin = resolvePublicOrigin(req);

    // Redirect logged-in users away from auth pages
    if (path === "/login" && token) {
      return NextResponse.redirect(new URL(getDefaultDestination(role), origin));
    }

    // The five HR workspaces have database-backed membership checks in their
    // server layouts. Only the access-management area itself remains global.
    const hasBackofficeAccess =
      canAccessAdminPath(path, role) || isRoutePermitted(path, role, allowed);
    if ((path.startsWith("/admin") || path.startsWith("/recruitment")) && !hasBackofficeAccess) {
      return NextResponse.redirect(new URL(getDefaultDestination(role), origin));
    }

    if (
      path.startsWith("/organization-development/goal-setting") &&
      role !== "SUPER_ADMIN"
    ) {
      return NextResponse.redirect(new URL("/organization-development", origin));
    }

    if (
      (path.startsWith("/talent/talent-monitoring") || path.startsWith("/talent/talent-pool")) &&
      role !== "SUPER_ADMIN"
    ) {
      return NextResponse.redirect(new URL("/talent", origin));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const path = req.nextUrl.pathname;
        // Auth pages are always accessible (handled in middleware above for redirect)
        if (path === "/login") return true;
        // All other protected routes require a token
        return !!token;
      },
    },
  }
);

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
