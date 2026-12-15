export interface SubMenuItem {
  id: string; // unique identifier e.g. "onboarding:tasks", "talent:promotion"
  label: string;
  href: string;
  description?: string;
  icon?: string;
}

export interface WorkspaceMenuItem {
  id: string; // "onboarding", "od", "talent", "learning", "retire"
  label: string;
  href: string;
  description: string;
  icon: string;
  submenus: SubMenuItem[];
}

export const MENU_CATALOGUE: WorkspaceMenuItem[] = [
  {
    id: "dashboard",
    label: "Dashboard Monitoring",
    href: "/dashboard-monitoring",
    description: "Executive monitoring seluruh karyawan: demografi, onboarding, OD, talent, learning, dan pensiun.",
    icon: "LayoutDashboard",
    submenus: [
      { id: "dashboard:demographics", label: "Demografi & Karyawan", href: "/dashboard-monitoring", icon: "Users" },
      { id: "dashboard:onboarding", label: "Recruitment", href: "/dashboard-monitoring/onboarding", icon: "BriefcaseBusiness" },
      { id: "dashboard:od", label: "Organization Development", href: "/dashboard-monitoring/organization-development", icon: "Network" },
      { id: "dashboard:talent", label: "Talent Management", href: "/dashboard-monitoring/talent", icon: "UsersRound" },
      { id: "dashboard:learning", label: "Learning & Development", href: "/dashboard-monitoring/learning", icon: "GraduationCap" },
      { id: "dashboard:retire", label: "Retirement", href: "/dashboard-monitoring/retire", icon: "Hourglass" },
      { id: "dashboard:presentation", label: "Presentation", href: "/dashboard-monitoring/presentation", icon: "Presentation" },
    ],
  },
  {
    id: "presentation",
    label: "Presentation",
    href: "/panelist-presentation",
    description: "Penugasan panelist, notifikasi email, form penilaian presentasi (Coaching, Assessment, Promotion), dan AI summary",
    icon: "Presentation",
    submenus: [
      { id: "presentation:overview", label: "Monitoring Peserta", href: "/panelist-presentation", icon: "Presentation" },
      { id: "presentation:assign", label: "Schedule Presentation", href: "/panelist-presentation/assign", icon: "UserPlus" },
    ],
  },
  {
    id: "onboarding",
    label: "Recruitment (Probation Monitoring)",
    href: "/recruitment",
    description: "Rekrutmen, probation monitoring, karyawan baru, task, presentation, coaching, report",
    icon: "BriefcaseBusiness",
    submenus: [
      { id: "onboarding:overview", label: "Recruitment Overview", href: "/recruitment", icon: "BriefcaseBusiness" },
      { id: "onboarding:recruitment", label: "Rekrutmen", href: "/admin/recruitment", icon: "UserPlus" },
      { id: "onboarding:employees", label: "Probation Employees", href: "/admin/employees", icon: "UserRoundCheck" },
      { id: "onboarding:presentations", label: "Presentation", href: "/admin/presentations", icon: "Presentation" },
      { id: "onboarding:tasks", label: "Task Management", href: "/admin/tasks", icon: "ListChecks" },
      { id: "onboarding:coaching", label: "Coaching", href: "/admin/coaching", icon: "MessagesSquare" },
      { id: "onboarding:notifications", label: "Notification", href: "/recruitment/notifications", icon: "BellRing" },
      { id: "onboarding:reports", label: "Reports", href: "/admin/reports", icon: "FileBarChart" },
    ],
  },
  {
    id: "goal-setting",
    label: "Goal Setting",
    href: "/organization-development/goal-setting",
    description: "Monitoring SMART goals, PAT achievement, goal library, cycles, dan sync Entomo",
    icon: "Target",
    submenus: [
      { id: "goal-setting:overview", label: "Goal Setting Overview", href: "/organization-development/goal-setting", icon: "Target" },
      { id: "goal-setting:library", label: "Goal Library", href: "/organization-development/goal-setting/library", icon: "BookOpenCheck" },
      { id: "goal-setting:cycles", label: "Goal Cycles", href: "/organization-development/goal-setting/cycles", icon: "Hourglass" },
      { id: "goal-setting:synchronization", label: "Synchronization", href: "/organization-development/goal-setting/synchronization", icon: "RotateCcw" },
    ],
  },
  {
    id: "od",
    label: "Organization Development (OD)",
    href: "/organization-development",
    description: "Struktur organisasi, competencies, job description, matriks sertifikasi",
    icon: "Network",
    submenus: [
      { id: "od:overview", label: "OD Overview", href: "/organization-development", icon: "Network" },
      { id: "od:structure", label: "Struktur Organisasi", href: "/organization-development/organization-structure", icon: "Building" },
      { id: "od:skills", label: "Competencies", href: "/organization-development/skills", icon: "BookOpenCheck" },
      { id: "od:job-descriptions", label: "Job Descriptions", href: "/organization-development/job-descriptions", icon: "FileText" },
      { id: "od:certifications", label: "Matriks Sertifikasi", href: "/organization-development/certifications", icon: "Award" },
      { id: "od:employee-movement", label: "Employee Movement", href: "/organization-development/employee-movement", icon: "Route" },
    ],
  },
  {
    id: "talent",
    label: "Talent Management",
    href: "/talent",
    description: "Promotion, development program, career mobility, career path, current gap, dictionary",
    icon: "UsersRound",
    submenus: [
      { id: "talent:overview", label: "Talent Overview", href: "/talent", icon: "UsersRound" },
      { id: "talent:monitoring", label: "Talent Monitoring", href: "/talent/talent-monitoring", icon: "ShieldCheck" },
      { id: "talent:talent-pool", label: "Talent Pool", href: "/talent/talent-pool", icon: "LayoutGrid" },
      { id: "talent:succession", label: "Succession Planning", href: "/talent/succession", icon: "Trophy" },
      { id: "talent:my-agility", label: "My Agility", href: "/talent/my-agility", icon: "Compass" },
      { id: "talent:promotion", label: "Promotion", href: "/talent/promotion", icon: "ChartNoAxesCombined" },
      { id: "talent:development-program", label: "Development Program (DP)", href: "/talent/development-program", icon: "GraduationCap" },
      { id: "talent:rotation", label: "Career Mobility", href: "/talent/rotation", icon: "RotateCcw" },
      { id: "talent:career-path", label: "Career Path", href: "/talent/career-path", icon: "Milestone" },
      { id: "talent:gap", label: "Current Gap / Skill Needs", href: "/talent/gap", icon: "GitCompareArrows" },
      { id: "talent:dictionary", label: "Talent Dictionary", href: "/admin/employee-management", icon: "UsersRound" },
    ],
  },
  {
    id: "learning",
    label: "Learning & Development",
    href: "/learning",
    description: "IDP progress, coaching governance, program pelatihan",
    icon: "GraduationCap",
    submenus: [
      { id: "learning:overview", label: "Learning Overview", href: "/learning", icon: "GraduationCap" },
      { id: "learning:idp", label: "IDP Progress Monitoring", href: "/learning/idp", icon: "BookOpenCheck" },
      { id: "learning:training-calendar", label: "Kalender & Katalog Training", href: "/learning/training-calendar", icon: "Calendar" },
      { id: "learning:coaching-governance", label: "Coaching Governance", href: "/learning/coaching-governance", icon: "ClipboardList" },
    ],
  },
  {
    id: "retire",
    label: "Retire (Pensiun)",
    href: "/retire",
    description: "Monitoring pensiun, remaining time, workforce transition",
    icon: "Hourglass",
    submenus: [
      { id: "retire:overview", label: "Retire Overview", href: "/retire", icon: "Hourglass" },
      { id: "retire:notifications", label: "Notifications", href: "/retire/notifications", icon: "BellRing" },
      { id: "retire:monitoring", label: "Retirement Monitoring", href: "/retire/retirement-monitoring", icon: "ClipboardList" },
    ],
  },
];

/**
 * Returns all submenu items flat.
 */
export function getAllSubMenuItems(): SubMenuItem[] {
  return MENU_CATALOGUE.flatMap((w) => w.submenus);
}

export const DEFAULT_MANAGER_ALLOWED_ROUTES: string[] = [
  // OD (semua kecuali organization-structure, employee-movement & goal-setting)
  "/organization-development",
  "/organization-development/skills",
  "/organization-development/job-descriptions",
  "/organization-development/certifications",
  // Talent (talent overview, talent dict, current gap, career path, DP, promotion, my agility)
  "/talent",
  "/admin/employee-management",
  "/talent/gap",
  "/talent/career-path",
  "/talent/development-program",
  "/talent/promotion",
  "/talent/my-agility",
  // Learning
  "/learning",
  "/learning/idp",
  "/learning/training-calendar",
  "/learning/coaching-governance",
];

/**
 * Returns default permitted routes for a given role when allowedRoutes is null (unrestricted default).
 */
export function getDefaultRoutesForRole(role?: string | null): string[] {
  if (role === "SUPER_ADMIN") {
    return MENU_CATALOGUE.flatMap((w) => w.submenus.map((s) => s.href));
  }
  if (role === "HR_ADMIN") {
    return MENU_CATALOGUE.flatMap((w) =>
      w.submenus
        .filter(
          (s) =>
            !s.href.startsWith("/organization-development/goal-setting") &&
            s.href !== "/talent/talent-monitoring" &&
            s.href !== "/talent/talent-pool"
        )
        .map((s) => s.href)
    );
  }
  if (role === "HR_USER") {
    const onboarding = MENU_CATALOGUE.find((w) => w.id === "onboarding");
    return onboarding ? onboarding.submenus.map((s) => s.href) : [];
  }
  if (role === "MANAGER") {
    return DEFAULT_MANAGER_ALLOWED_ROUTES;
  }
  return [];
}

/**
 * Checks if a specific route is permitted for a user given their role and allowedRoutes.
 * - SUPER_ADMIN always has full access.
 * - If allowedRoutes is null or undefined, default role-based rules apply.
 * - If allowedRoutes is an array of strings, user is strictly permitted only to those hrefs or submenu ids.
 *   Submenu hierarchy resolution ensures that base overview routes (e.g. /talent) do NOT
 *   accidentally grant access to sibling submenus (e.g. /talent/promotion) that were not granted.
 */
export function isRoutePermitted(
  pathname: string,
  role?: string | null,
  allowedRoutes?: string[] | null
): boolean {
  if (role === "SUPER_ADMIN") return true;

  // Confidential Super Admin modules cannot be accessed by any other role
  if (
    pathname.startsWith("/organization-development/goal-setting") ||
    pathname.startsWith("/talent/talent-monitoring") ||
    pathname.startsWith("/talent/talent-pool")
  ) {
    return false;
  }

  // If no explicit allowedRoutes array is configured, fallback to standard role permissions
  if (allowedRoutes === null || allowedRoutes === undefined) {
    if (role === "HR_ADMIN") {
      return (
        !pathname.startsWith("/organization-development/goal-setting") &&
        !pathname.startsWith("/talent/talent-monitoring") &&
        !pathname.startsWith("/talent/talent-pool")
      );
    }
    if (role === "HR_USER") {
      return pathname.startsWith("/recruitment") || pathname.startsWith("/admin");
    }
    if (role === "MANAGER" || role === "NEW_HIRE" || role === "EMPLOYEE") {
      const cleanPath = pathname.split("?")[0].replace(/\/+$/, "") || "/";
      const employeePortalPermitted = [
        "/dashboard",
        "/tasks",
        "/presentation",
        "/panelist-scoring",
        "/coaching",
        "/notifications",
        "/profile",
        "/trainings",
        "/career-path",
        "/current-gap",
        "/choose-role",
        "/employee-gateway",
        "/account",
      ].some((r) => cleanPath === r || cleanPath.startsWith(`${r}/`));
      if (employeePortalPermitted) return true;

      if (role === "MANAGER") {
        // Exact match for workspace overview roots so "/talent" doesn't leak "/talent/succession"
        if (cleanPath === "/organization-development" || cleanPath === "/talent" || cleanPath === "/learning") {
          return true;
        }
        return DEFAULT_MANAGER_ALLOWED_ROUTES.some(
          (route) =>
            route !== "/organization-development" &&
            route !== "/talent" &&
            route !== "/learning" &&
            (cleanPath === route || cleanPath.startsWith(`${route}/`))
        );
      }

      return false;
    }
    return true;
  }

  // Normalize path (strip query params and trailing slash)
  const cleanPath = pathname.split("?")[0].replace(/\/+$/, "") || "/";

  // Global portal & self-service routes accessible to all authenticated employees/leaders
  if (
    cleanPath === "/admin" ||
    cleanPath === "/workspaces" ||
    cleanPath === "/account" ||
    cleanPath === "/choose-role" ||
    cleanPath === "/employee-gateway" ||
    cleanPath === "/dashboard" ||
    cleanPath.startsWith("/dashboard/") ||
    cleanPath === "/trainings" ||
    cleanPath.startsWith("/trainings/") ||
    cleanPath === "/career-path" ||
    cleanPath.startsWith("/career-path/") ||
    cleanPath === "/current-gap" ||
    cleanPath.startsWith("/current-gap/") ||
    cleanPath === "/tasks" ||
    cleanPath.startsWith("/tasks/") ||
    cleanPath === "/coaching" ||
    cleanPath.startsWith("/coaching/") ||
    cleanPath === "/presentation" ||
    cleanPath.startsWith("/presentation/") ||
    cleanPath === "/notifications" ||
    cleanPath.startsWith("/notifications/") ||
    cleanPath === "/profile" ||
    cleanPath.startsWith("/profile/") ||
    cleanPath === "/panelist-scoring" ||
    cleanPath.startsWith("/panelist-scoring/")
  ) {
    return true;
  }

  const allSubMenus = getAllSubMenuItems();

  // Find all registered submenus that match cleanPath (either exact or prefix for child pages)
  // Sort descending by length so the most specific registered submenu comes first.
  // Example: cleanPath "/talent/promotion" matches "/talent" (length 7) and "/talent/promotion" (length 17).
  // The most specific match is "/talent/promotion", so permission is governed strictly by that submenu,
  // preventing a general "/talent" overview permission from leaking into blocked submenus.
  const matchingSubs = allSubMenus
    .filter((s) => cleanPath === s.href || cleanPath.startsWith(`${s.href}/`))
    .sort((a, b) => b.href.length - a.href.length);

  if (matchingSubs.length > 0) {
    const mostSpecificSub = matchingSubs[0];
    return (
      allowedRoutes.includes(mostSpecificSub.href) ||
      allowedRoutes.includes(mostSpecificSub.id)
    );
  }

  // If the path does not match any registered submenu in the catalogue,
  // check if it directly matches any path or prefix explicitly defined in allowedRoutes
  return allowedRoutes.some((routeOrId) => {
    return cleanPath === routeOrId || cleanPath.startsWith(`${routeOrId}/`);
  });
}

/**
 * Checks if a whole workspace has at least 1 permitted submenu.
 */
export function isWorkspacePermitted(
  workspaceId: string,
  role?: string | null,
  allowedRoutes?: string[] | null
): boolean {
  if (role === "SUPER_ADMIN") return true;
  const target = workspaceId.toLowerCase();
  const workspace = MENU_CATALOGUE.find(
    (w) => w.id.toLowerCase() === target || w.href.toLowerCase() === target
  );
  if (!workspace) return false;

  if (allowedRoutes === null || allowedRoutes === undefined) {
    if (role === "HR_ADMIN") return workspace.id !== "goal-setting";
    if (role === "HR_USER") return workspace.id === "onboarding" || workspace.id === "dashboard";
    if (role === "MANAGER") return workspace.id === "od" || workspace.id === "talent" || workspace.id === "learning";
    return false;
  }

  return workspace.submenus.some((sub) => isRoutePermitted(sub.href, role, allowedRoutes));
}
