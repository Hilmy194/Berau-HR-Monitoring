import "server-only";

import { isEffectiveLeaderMode } from "@/lib/workspace-mode";
import {
  listEmployeeMaster,
  resolveEmployeeForSession,
} from "@/lib/services/hr-modules.service";
import {
  getReportingStructure,
  type ReportingTreeNode,
} from "@/lib/services/reporting-structure.service";

export interface LeaderSubordinateScope {
  isLeaderScoped: boolean;
  leaderNik: string | null;
  leaderName: string | null;
  subordinateNiks: Set<string>;
  subordinateNames: Set<string>;
  subtreeRoot: ReportingTreeNode | null;
}

function findNodeInTree(
  nodes: ReportingTreeNode[],
  targetNik: string | null,
  targetNameLower: string
): ReportingTreeNode | null {
  for (const node of nodes) {
    if (targetNik && node.holderNik === targetNik) {
      return node;
    }
    if (!targetNik && targetNameLower && node.holderName.trim().toLowerCase() === targetNameLower) {
      return node;
    }
    const found = findNodeInTree(node.children, targetNik, targetNameLower);
    if (found) return found;
  }
  return null;
}

function collectDescendants(
  node: ReportingTreeNode,
  nikSet: Set<string>,
  nameSet: Set<string>
) {
  for (const child of node.children) {
    if (child.holderNik && child.holderNik !== "VACANT") {
      nikSet.add(child.holderNik.trim());
    }
    if (child.holderName && child.holderName !== "Vacant") {
      nameSet.add(child.holderName.trim().toLowerCase());
    }
    collectDescendants(child, nikSet, nameSet);
  }
}

export async function getLeaderSubordinateScope(user: {
  role?: string | null;
  email?: string | null;
  name?: string | null;
}): Promise<LeaderSubordinateScope> {
  const leaderMode = await isEffectiveLeaderMode(user.role);
  if (!leaderMode) {
    return {
      isLeaderScoped: false,
      leaderNik: null,
      leaderName: null,
      subordinateNiks: new Set(),
      subordinateNames: new Set(),
      subtreeRoot: null,
    };
  }

  const [employees, reporting] = await Promise.all([
    listEmployeeMaster().catch(() => []),
    getReportingStructure(),
  ]);

  const leaderEmp = resolveEmployeeForSession(employees, user, {
    allowFebriwiadiAlias: true,
  });
  const leaderNik = leaderEmp?.employeeId ?? null;
  const leaderName = leaderEmp?.name ?? user.name ?? null;
  const targetNameLower = (leaderName || "").trim().toLowerCase();

  let subtreeRoot = findNodeInTree(reporting.roots, leaderNik, targetNameLower);
  if (!subtreeRoot && targetNameLower) {
    subtreeRoot = findNodeInTree(reporting.roots, null, targetNameLower);
  }

  const subordinateNiks = new Set<string>();
  const subordinateNames = new Set<string>();

  // Include the leader themselves so they can also view their own talent/learning data
  if (leaderNik && leaderNik !== "-" && leaderNik !== "VACANT") {
    subordinateNiks.add(leaderNik.trim());
  }
  if (targetNameLower) {
    subordinateNames.add(targetNameLower);
  }

  if (subtreeRoot) {
    collectDescendants(subtreeRoot, subordinateNiks, subordinateNames);
  }

  // Also include any direct reports matched by supervisorName in listEmployeeMaster
  if (targetNameLower) {
    for (const emp of employees) {
      const sup = (emp.supervisorName || "").trim().toLowerCase();
      if (!sup || sup === "-") continue;
      if (sup === targetNameLower || sup.includes(targetNameLower)) {
        if (emp.employeeId) subordinateNiks.add(emp.employeeId.trim());
        if (emp.name) subordinateNames.add(emp.name.trim().toLowerCase());
      }
    }
  }

  return {
    isLeaderScoped: true,
    leaderNik,
    leaderName,
    subordinateNiks,
    subordinateNames,
    subtreeRoot,
  };
}

export function isSubordinateEmployee(
  scope: LeaderSubordinateScope,
  candidate: { nik?: string | null; employeeId?: string | null; name?: string | null; employeeName?: string | null }
): boolean {
  if (!scope.isLeaderScoped) return true;
  const nik = (candidate.nik || candidate.employeeId || "").trim();
  if (nik && scope.subordinateNiks.has(nik)) return true;
  const name = (candidate.name || candidate.employeeName || "").trim().toLowerCase();
  if (name && scope.subordinateNames.has(name)) return true;
  return false;
}
