import { cookies } from "next/headers";
import { ROLE } from "@/lib/roles";

export const WORKSPACE_MODE_COOKIE = "harmoni_workspace_mode";
export type WorkspaceMode = "hr" | "leader";

export async function getWorkspaceMode(): Promise<WorkspaceMode | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(WORKSPACE_MODE_COOKIE)?.value;
    if (raw === "leader" || raw === "hr") return raw;
    return null;
  } catch {
    return null;
  }
}

/**
 * Returns true if the current request should be scoped as Leader/Employee POV:
 * - Non-HR roles (MANAGER, EMPLOYEE, NEW_HIRE) are always subordinate-scoped when viewing HR modules, OR
 * - HR Admin explicitly entered Leader mode via cookie.
 */
export async function isEffectiveLeaderMode(role?: string | null): Promise<boolean> {
  if (role === ROLE.SUPER_ADMIN || role === ROLE.HR_ADMIN || role === ROLE.HR_USER) {
    const mode = await getWorkspaceMode();
    return mode === "leader";
  }
  return true;
}
