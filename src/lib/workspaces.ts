import { NAV_ITEMS } from "@/lib/constants";
import { ROLE, isSuperAdmin } from "@/lib/roles";

/**
 * The single catalogue for product workspaces. Route protection, navigation
 * and future access-management screens must use this definition instead of
 * maintaining separate hard-coded lists.
 */
export const WORKSPACE = {
  DASHBOARD: "DASHBOARD",
  ONBOARDING: "ONBOARDING",
  ORGANIZATION_DEVELOPMENT: "ORGANIZATION_DEVELOPMENT",
  GOAL_SETTING: "GOAL_SETTING",
  TALENT: "TALENT",
  LEARNING: "LEARNING",
  RETIRE: "RETIRE",
  PRESENTATION: "PRESENTATION",
  PROBATION: "PROBATION",
} as const;

export type WorkspaceKey = (typeof WORKSPACE)[keyof typeof WORKSPACE];
export type WorkspaceAccessLevel = "VIEWER" | "EDITOR" | "ADMIN";

type WorkspaceDefinition = {
  key: WorkspaceKey;
  label: string;
  description: string;
  routes: readonly string[];
  navigation: readonly { label: string; href: string; icon: string }[];
};

export const HR_WORKSPACES: readonly WorkspaceDefinition[] = [
  {
    key: WORKSPACE.DASHBOARD,
    label: "Dashboard",
    description: "Monitoring seluruh karyawan & analitik lintas modul",
    routes: ["/dashboard-monitoring"],
    navigation: NAV_ITEMS.dashboardMonitoring,
  },
  {
    key: WORKSPACE.ONBOARDING,
    label: "Recruitment",
    description: "Rekrutmen, probation monitoring & onboarding transition",
    routes: ["/recruitment", "/admin/recruitment", "/admin/dashboard", "/admin/employees", "/admin/tasks", "/admin/presentations", "/admin/coaching", "/admin/reports"],
    navigation: NAV_ITEMS.recruitment,
  },
  {
    key: WORKSPACE.GOAL_SETTING,
    label: "Goal Setting",
    description: "SMART goals, PAT achievement & Entomo sync",
    routes: ["/organization-development/goal-setting"],
    navigation: NAV_ITEMS.goalSetting,
  },
  {
    key: WORKSPACE.ORGANIZATION_DEVELOPMENT,
    label: "Organization Development",
    description: "Structure, competencies & job architecture",
    routes: ["/organization-development"],
    navigation: NAV_ITEMS.organizationDevelopment,
  },
  {
    key: WORKSPACE.TALENT,
    label: "Talent",
    description: "Promotion, mobility, gap & talent cards",
    routes: ["/talent", "/admin/employee-management", "/admin/talent-development"],
    navigation: NAV_ITEMS.talentModule,
  },
  {
    key: WORKSPACE.LEARNING,
    label: "Learning",
    description: "IDP, training & development recommendation",
    routes: ["/learning"],
    navigation: NAV_ITEMS.learning,
  },
  {
    key: WORKSPACE.RETIRE,
    label: "Retire",
    description: "Retirement monitoring & workforce transition",
    routes: ["/retire"],
    navigation: NAV_ITEMS.retire,
  },
  {
    key: WORKSPACE.PRESENTATION,
    label: "Presentation",
    description: "Penugasan panelist, form penilaian & AI summary",
    routes: ["/panelist-presentation"],
    navigation: NAV_ITEMS.presentation,
  },
] as const;

export const PROBATION_WORKSPACE: WorkspaceDefinition = {
  key: WORKSPACE.PROBATION,
  label: "My Probation",
  description: "100-day onboarding, task, coaching & presentation",
  routes: ["/dashboard", "/tasks", "/presentation", "/coaching", "/notifications", "/profile"],
  navigation: NAV_ITEMS.employee,
};

export function getWorkspaceForPath(pathname: string) {
  return HR_WORKSPACES.find((workspace) =>
    workspace.routes.some((route) => pathname === route || pathname.startsWith(`${route}/`))
  );
}

export function hasWorkspaceAccess(
  role: string,
  grants: Array<{ workspace: string; accessLevel: string; isActive: boolean }>,
  workspace: WorkspaceKey,
  minimum: WorkspaceAccessLevel = "VIEWER"
) {
  if (isSuperAdmin(role)) return true;
  if (role === ROLE.HR_ADMIN) return workspace !== WORKSPACE.PROBATION && workspace !== WORKSPACE.GOAL_SETTING;
  if (role === ROLE.HR_USER) return workspace === WORKSPACE.ONBOARDING || workspace === WORKSPACE.DASHBOARD;
  if (role === ROLE.MANAGER) return workspace === WORKSPACE.LEARNING || workspace === WORKSPACE.DASHBOARD;
  if (role === ROLE.NEW_HIRE) return workspace === WORKSPACE.PROBATION || workspace === WORKSPACE.LEARNING;

  const levels: WorkspaceAccessLevel[] = ["VIEWER", "EDITOR", "ADMIN"];
  const grant = grants.find((item) => item.workspace === workspace && item.isActive);
  return !!grant && levels.indexOf(grant.accessLevel as WorkspaceAccessLevel) >= levels.indexOf(minimum);
}
