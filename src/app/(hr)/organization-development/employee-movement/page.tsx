import { Route } from "lucide-react";
import { redirect } from "next/navigation";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import { EmployeeMovementDashboard } from "@/components/organization-development/employee-movement-dashboard";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { requireAuth } from "@/lib/session";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE } from "@/lib/workspaces";
import {
  computeMovementAnalytics,
  listEmployeeMovements,
} from "@/lib/services/employee-movement.service";
import {
  getLeaderSubordinateScope,
  isSubordinateEmployee,
} from "@/lib/services/leader-scope.service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Employee Movement Monitoring - Harmoni",
};

export default async function OrganizationDevelopmentEmployeeMovementPage() {
  const session = await requireAuth();
  if (
    !isRoutePermitted(
      "/organization-development/employee-movement",
      session.user.role,
      session.user.allowedRoutes
    )
  ) {
    redirect("/organization-development");
  }

  const [rawMovements, canEdit, leaderScope] = await Promise.all([
    listEmployeeMovements({}),
    canAccessWorkspace(
      session.user.id,
      session.user.role,
      WORKSPACE.ORGANIZATION_DEVELOPMENT,
      "EDITOR"
    ),
    getLeaderSubordinateScope(session.user),
  ]);

  const movements = leaderScope.isLeaderScoped
    ? rawMovements.filter((m) =>
        isSubordinateEmployee(leaderScope, {
          nik: m.employeeNik,
          name: m.employeeName,
        })
      )
    : rawMovements;

  const analytics = computeMovementAnalytics(movements);

  const serializedMovements = movements.map((m) => ({
    id: m.id,
    employeeNik: m.employeeNik,
    employeeName: m.employeeName,
    requestDate: m.requestDate ? m.requestDate.toISOString() : null,
    requestDateRaw: m.requestDateRaw,
    currentGroupBu: m.currentGroupBu,
    newGroupBu: m.newGroupBu,
    currentCompanyCode: m.currentCompanyCode,
    newCompanyCode: m.newCompanyCode,
    currentDivision: m.currentDivision,
    newDivision: m.newDivision,
    currentDepartment: m.currentDepartment,
    newDepartment: m.newDepartment,
    currentSection: m.currentSection,
    newSection: m.newSection,
    currentPosition: m.currentPosition,
    newPosition: m.newPosition,
    currentLevel: m.currentLevel,
    newLevel: m.newLevel,
    currentSpv: m.currentSpv,
    newSpv: m.newSpv,
    currentWorkLocation: m.currentWorkLocation,
    newWorkLocation: m.newWorkLocation,
    currentHrbp: m.currentHrbp,
    newHrbp: m.newHrbp,
    currentPointOfHiring: m.currentPointOfHiring,
    newPointOfHiring: m.newPointOfHiring,
    currentBuHead: m.currentBuHead,
    newBuHead: m.newBuHead,
    reasonForAction: m.reasonForAction,
    movementCategory: m.movementCategory,
    isCrossDivision: m.isCrossDivision,
    isCrossCompany: m.isCrossCompany,
    picName: m.picName,
    rawStatus: m.rawStatus,
    normalizedStatus: m.normalizedStatus,
    approvalTotalStages: m.approvalTotalStages,
    approvalAssignedStages: m.approvalAssignedStages,
    approvalCompletedStages: m.approvalCompletedStages,
    approvalProgressPct: m.approvalProgressPct,
    currentPendingStage: m.currentPendingStage,
    currentPendingApprover: m.currentPendingApprover,
    firstApprovalDate: m.firstApprovalDate ? m.firstApprovalDate.toISOString() : null,
    lastApprovalDate: m.lastApprovalDate ? m.lastApprovalDate.toISOString() : null,
    leadTimeDays: m.leadTimeDays,
    sourceSystem: m.sourceSystem,
    sourceFile: m.sourceFile,
    syncedAt: m.syncedAt.toISOString(),
    approvals: m.approvals.map((a) => ({
      id: a.id,
      stageOrder: a.stageOrder,
      stageKey: a.stageKey,
      stageLabel: a.stageLabel,
      approverName: a.approverName,
      approvedDate: a.approvedDate ? a.approvedDate.toISOString() : null,
      approvedDateRaw: a.approvedDateRaw,
      status: a.status,
    })),
  }));

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Organization Development"
        title="Employee Movement Monitoring (WeSign)"
        description="Dashboard & tabel monitoring rotasi, mutasi, dan assignment karyawan dari WeSign yang sudah dinormalisasi otomatis ke PostgreSQL serta siap diakses melalui REST API maupun koneksi DB."
        icon={Route}
      />

      <EmployeeMovementDashboard
        movements={serializedMovements}
        analytics={analytics}
        canEdit={canEdit}
      />
    </div>
  );
}

