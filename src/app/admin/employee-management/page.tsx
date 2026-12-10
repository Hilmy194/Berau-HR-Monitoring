import { Database, Layers3, UsersRound } from "lucide-react";
import { redirect } from "next/navigation";
import { requireAdminOrManager } from "@/lib/session";
import { isSuperAdmin, ROLE } from "@/lib/roles";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import {
  getLeaderSubordinateScope,
  isSubordinateEmployee,
} from "@/lib/services/leader-scope.service";
import { listEmployeeDirectory } from "@/lib/services/employee-directory.service";
import { getSuccessionPipelineFromDb } from "@/lib/services/succession.service";
import { EmployeeDirectory } from "@/components/admin/employee-directory";

export const dynamic = "force-dynamic";
export const metadata = { title: "Talent Dictionary - Harmoni" };

export default async function EmployeeManagementPage() {
  const session = await requireAdminOrManager();
  if (
    session.user.role === ROLE.MANAGER &&
    !isRoutePermitted(
      "/admin/employee-management",
      session.user.role,
      session.user.allowedRoutes
    )
  ) {
    redirect("/admin");
  }
  const [rawEmployees, successionTargets, leaderScope] = await Promise.all([
    listEmployeeDirectory(),
    getSuccessionPipelineFromDb(),
    getLeaderSubordinateScope(session.user),
  ]);
  const employees = leaderScope.isLeaderScoped
    ? rawEmployees.filter((e) =>
        isSubordinateEmployee(leaderScope, {
          nik: e.nik ?? e.employeeId,
          name: e.name,
        })
      )
    : rawEmployees;
  const isSuper = isSuperAdmin(session.user.role);

  return (
    <div className="space-y-6 pb-8">
      <section className="relative overflow-hidden rounded-[1.75rem] bg-slate-950 px-6 py-7 text-white shadow-xl sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-1/3 h-28 w-72 bg-emerald-400/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-7 sm:flex-row sm:items-end">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <Layers3 className="h-4 w-4" /> Talent Management
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Talent Dictionary</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
              Pantau kelengkapan aspiration dan People Review, lalu buka profil karyawan ke talent card.
            </p>
            <p className="mt-4 flex items-center gap-2 text-xs text-slate-400">
              <Database className="h-3.5 w-3.5 text-primary" /> Data profil karyawan terhubung dengan workspace talent.
            </p>
          </div>
          <div className="flex min-w-40 items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3 backdrop-blur">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <UsersRound className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold leading-none">{employees.length}</p>
              <p className="mt-1 text-xs text-white/55">Total karyawan</p>
            </div>
          </div>
        </div>
      </section>

      <EmployeeDirectory
        employees={employees}
        isSuperAdmin={isSuper}
        successionTargets={successionTargets}
      />
    </div>
  );
}
