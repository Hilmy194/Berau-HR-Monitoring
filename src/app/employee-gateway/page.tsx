import { redirect } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ROLE } from "@/lib/roles";
import {
  MENU_CATALOGUE,
  isRoutePermitted,
  isWorkspacePermitted,
} from "@/lib/menu-catalogue";
import { listBigQueryEmployeeDirectoryOptions } from "@/lib/services/bq-employee.service";
import { resolveEmployeeForSession } from "@/lib/services/hr-modules.service";
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  GraduationCap,
  Hourglass,
  Network,
  Presentation,
  Sparkles,
  Target,
  User,
  UsersRound,
} from "lucide-react";
import { AdminHeader } from "@/components/admin/admin-header";

export const metadata = {
  title: "Workspace Karyawan - Harmoni Berau Coal",
};

const WORKSPACE_CARD_ICONS: Record<string, typeof Building2> = {
  BarChart3,
  BriefcaseBusiness,
  Network,
  UsersRound,
  GraduationCap,
  Hourglass,
  Target,
  Presentation,
};

export default async function EmployeeGatewayPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const isHrAdmin =
    session.user.role === ROLE.SUPER_ADMIN ||
    session.user.role === ROLE.HR_ADMIN ||
    session.user.role === ROLE.HR_USER;

  const hasExplicitAllowed =
    Array.isArray(session.user.allowedRoutes) && session.user.allowedRoutes.length > 0;

  const isManagerDefault = session.user.role === ROLE.MANAGER;
  const assignedWorkspaces =
    isHrAdmin || hasExplicitAllowed || isManagerDefault
      ? MENU_CATALOGUE.filter((ws) =>
          isWorkspacePermitted(ws.id, session.user.role, session.user.allowedRoutes)
        )
      : [];

  // Karyawan biasa (tidak ter-assign menu tambahan) langsung masuk ke My Employee Workspace
  if (assignedWorkspaces.length === 0) {
    redirect("/dashboard");
  }

  const allEmployeesMaster = await listBigQueryEmployeeDirectoryOptions().catch(() => []);
  const employeeInDakar = resolveEmployeeForSession(
    allEmployeesMaster.map((e) => ({
      employeeId: e.nik,
      email: e.email,
      name: e.name,
      currentPosition: e.position,
      department: e.department,
    })),
    session.user,
    { allowFebriwiadiAlias: true }
  );

  const userName = session.user.name || "Pengguna";
  const firstName = userName.split(" ")[0];

  const totalCards = 1 + assignedWorkspaces.length;
  const gridColsClass =
    totalCards === 2
      ? "md:grid-cols-2 max-w-4xl mx-auto w-full"
      : totalCards === 3
        ? "md:grid-cols-3"
        : "md:grid-cols-2 lg:grid-cols-3";

  return (
    <main className="relative min-h-screen bg-slate-950 text-white flex flex-col justify-between overflow-x-hidden">
      {/* Background ambient lighting */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -left-40 top-20 h-80 w-80 rounded-full bg-primary/10 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="absolute -right-32 bottom-0 h-[24rem] w-[24rem] rounded-full bg-emerald-400/10 blur-[130px]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.035] [background-image:linear-gradient(rgba(255,255,255,0.7)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.7)_1px,transparent_1px)] [background-size:64px_64px]"
        />
      </div>

      <AdminHeader
        user={session.user}
        roleLabel="Karyawan"
        firstName={firstName}
        isSuper={false}
      />

      <div className="relative mx-auto flex flex-1 w-full max-w-7xl flex-col justify-between px-5 py-6 sm:px-8 lg:px-10">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0 mb-6">
          <div>
            {isHrAdmin && (
              <div className="mb-2">
                <Link
                  href="/choose-role"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-primary transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Kembali ke Pilih Role
                </Link>
              </div>
            )}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-primary mb-1.5">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Portal Karyawan &amp; Menu Terdaftar
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Pilih workspace<span className="text-primary"> Anda.</span>
              </h1>
              <span className="text-xs sm:text-sm text-slate-400 hidden sm:inline">
                — Mode Karyawan/Atasan aktif: menu tambahan hanya menampilkan data karyawan di bawah Anda.
              </span>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-6 my-auto">
          {/* SECTION 1: PERSONAL PORTAL (DIPISAH DI ATAS DENGAN TONE EMERALD HARMONI) */}
          <Link
            href="/dashboard"
            className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-5 overflow-hidden rounded-2xl border border-emerald-400/30 bg-gradient-to-r from-emerald-950/85 via-slate-900/95 to-emerald-900/45 p-5 sm:p-6 shadow-lg shadow-emerald-950/30 outline-none transition-all duration-200 hover:border-primary hover:bg-primary hover:from-primary hover:via-primary hover:to-primary hover:shadow-[0_12px_36px_rgba(109,209,59,0.22)] focus-visible:border-primary focus-visible:bg-primary"
          >
            <div className="flex items-start sm:items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-primary transition-colors duration-200 group-hover:border-slate-950/15 group-hover:bg-slate-950 group-hover:text-primary">
                <User className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 transition-colors duration-200 group-hover:border-slate-950/20 group-hover:bg-slate-950/15 group-hover:text-slate-950">
                    Personal Portal
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-200/80 group-hover:text-slate-900/80">
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950" />
                    Pengajuan Training, Coaching &amp; Penilaian Panelist
                  </span>
                </div>
                <h2 className="mt-1.5 text-xl font-bold tracking-tight text-white transition-colors duration-200 group-hover:text-slate-950">
                  My Employee Workspace
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-300 transition-colors duration-200 group-hover:text-slate-900/85">
                  {employeeInDakar
                    ? `${employeeInDakar.currentPosition} · ${employeeInDakar.department}`
                    : `Portal mandiri ${userName} untuk pengajuan training, coaching, tugas, dan penilaian panelist.`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <span className="text-xs font-semibold text-emerald-300 transition-colors duration-200 group-hover:text-slate-950">
                Buka Portal
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-emerald-400/30 text-emerald-300 transition-all duration-200 group-hover:rotate-12 group-hover:border-slate-950 group-hover:bg-slate-950 group-hover:text-white">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </Link>

          {/* SECTION 2: MENU TAMBAHAN YANG TER-ASSIGN */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Menu Tambahan yang Ditugaskan ({assignedWorkspaces.length})
              </p>
              <span className="text-[11px] text-slate-500">
                Menampilkan data karyawan di bawah Anda
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {assignedWorkspaces.map((ws, index) => {
                const Icon = WORKSPACE_CARD_ICONS[ws.icon] ?? Building2;
                const firstAllowedSub = ws.submenus.find((sub) =>
                  isRoutePermitted(sub.href, session.user.role, session.user.allowedRoutes)
                );
                const targetHref = firstAllowedSub?.href ?? ws.href;
                const permittedCount = ws.submenus.filter((sub) =>
                  isRoutePermitted(sub.href, session.user.role, session.user.allowedRoutes)
                ).length;

                return (
                  <a
                    key={ws.id}
                    href={`/api/workspace-mode?mode=leader&next=${encodeURIComponent(targetHref)}`}
                    className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 p-6 shadow-lg shadow-black/20 outline-none transition-all duration-200 hover:border-primary hover:bg-primary hover:shadow-[0_12px_36px_rgba(109,209,59,0.22)] focus-visible:border-primary focus-visible:bg-primary min-h-[220px]"
                  >
                    <span className="pointer-events-none absolute -bottom-4 -right-1 text-6xl font-black text-white/[0.025] transition-colors duration-200 group-hover:text-slate-950/[0.06]">
                      0{index + 1}
                    </span>

                    <div className="relative flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.07] text-primary transition-colors duration-200 group-hover:border-slate-950/15 group-hover:bg-slate-950 group-hover:text-primary">
                        <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                      </div>
                      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-white/70 transition-all duration-200 group-hover:rotate-12 group-hover:border-slate-950 group-hover:bg-slate-950 group-hover:text-white">
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="relative py-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-primary transition-colors duration-200 group-hover:text-slate-950/70">
                        Menu Tambahan
                      </p>
                      <h2 className="text-xl font-bold tracking-tight text-white transition-colors duration-200 group-hover:text-slate-950 leading-snug">
                        {ws.label}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400 transition-colors duration-200 group-hover:text-slate-900/80 line-clamp-2">
                        {ws.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-white/5 group-hover:border-slate-950/10 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 border border-white/15 text-[10px] font-semibold text-white group-hover:border-slate-950/20 group-hover:bg-slate-950/15 group-hover:text-slate-950">
                        {permittedCount} Submenu Dibuka
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        </div>

        <footer className="relative mt-6 pt-3 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <span>Harmoni &middot; PT Berau Coal</span>
          <span>Human Resources Monitoring System</span>
        </footer>
      </div>
    </main>
  );
}
