import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE, type WorkspaceAccessLevel, type WorkspaceKey } from "@/lib/workspaces";
import { ROLE, canAccessBackoffice, getDefaultDestination, isAdmin } from "@/lib/roles";
import { isRoutePermitted, isWorkspacePermitted } from "@/lib/menu-catalogue";

export async function getSession() {
  return getServerSession(authOptions);
}

export async function requireAuth() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login");
  }
  // next/navigation is intentionally typed as `never`; keep the non-null
  // contract explicit for server callers and for isolated type checks.
  return session as NonNullable<typeof session>;
}

export async function requireAdmin() {
  const session = await requireAuth();
  if (!isAdmin(session.user.role)) {
    redirect(getDefaultDestination(session.user.role));
  }
  return session;
}

export async function requireAdminOrManager() {
  const session = await requireAuth();
  const hasExplicitAssignedMenus =
    Array.isArray(session.user.allowedRoutes) && session.user.allowedRoutes.length > 0;
  if (!isAdmin(session.user.role) && session.user.role !== ROLE.MANAGER && !hasExplicitAssignedMenus) {
    redirect(getDefaultDestination(session.user.role));
  }
  return session;
}

export async function requireBackoffice() {
  const session = await requireAuth();
  if (!canAccessBackoffice(session.user.role)) {
    redirect(getDefaultDestination(session.user.role));
  }
  return session;
}

const WORKSPACE_TO_MENU_ID: Partial<Record<WorkspaceKey, string>> = {
  [WORKSPACE.DASHBOARD]: "dashboard",
  [WORKSPACE.ONBOARDING]: "onboarding",
  [WORKSPACE.ORGANIZATION_DEVELOPMENT]: "od",
  [WORKSPACE.GOAL_SETTING]: "goal-setting",
  [WORKSPACE.TALENT]: "talent",
  [WORKSPACE.LEARNING]: "learning",
  [WORKSPACE.RETIRE]: "retire",
  [WORKSPACE.PRESENTATION]: "presentation",
};

/** Use this at workspace boundaries; do not rely on a global role alone. */
export async function requireWorkspaceAccess(workspace: WorkspaceKey, minimum?: WorkspaceAccessLevel) {
  const session = await requireAuth();
  const isEmployeeOrLeader =
    session.user.role === ROLE.MANAGER ||
    session.user.role === ROLE.EMPLOYEE ||
    session.user.role === ROLE.NEW_HIRE;
  if (isEmployeeOrLeader && (!minimum || minimum === "VIEWER")) {
    const menuId = WORKSPACE_TO_MENU_ID[workspace];
    if (menuId && isWorkspacePermitted(menuId, session.user.role, session.user.allowedRoutes)) {
      return session;
    }
  }
  const allowed = await canAccessWorkspace(session.user.id, session.user.role, workspace, minimum);
  if (!allowed) redirect(getDefaultDestination(session.user.role));
  return session;
}

export async function requireGoalSettingAccess() {
  const session = await requireWorkspaceAccess("ORGANIZATION_DEVELOPMENT");
  if (session.user.role !== ROLE.SUPER_ADMIN) {
    redirect("/organization-development");
  }
  return session;
}

export async function requireTalentMonitoringAccess() {
  const session = await requireWorkspaceAccess("TALENT");
  const permitted =
    session.user.role === ROLE.SUPER_ADMIN ||
    (session.user.role === ROLE.MANAGER &&
      isRoutePermitted("/talent/talent-monitoring", session.user.role, session.user.allowedRoutes));
  if (!permitted) {
    redirect("/talent");
  }
  return session;
}

export async function requireTalentPoolAccess() {
  const session = await requireWorkspaceAccess("TALENT");
  const permitted =
    session.user.role === ROLE.SUPER_ADMIN ||
    (session.user.role === ROLE.MANAGER &&
      isRoutePermitted("/talent/talent-pool", session.user.role, session.user.allowedRoutes));
  if (!permitted) {
    redirect("/talent");
  }
  return session;
}

export async function requireMyAgilityAccess() {
  const session = await requireWorkspaceAccess("TALENT");
  const permitted =
    session.user.role === ROLE.SUPER_ADMIN ||
    session.user.role === ROLE.HR_ADMIN ||
    (session.user.role === ROLE.MANAGER &&
      isRoutePermitted("/talent/my-agility", session.user.role, session.user.allowedRoutes));
  if (!permitted) {
    redirect("/talent");
  }
  return session;
}

export async function getCurrentProfile() {
  const session = await requireAuth();
  const profile = await prisma.profile.findUnique({
    where: { userId: session.user.id },
  });
  if (!profile) {
    redirect("/profile/setup");
  }
  return { session, profile };
}
