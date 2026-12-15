import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ROLE, ROLE_LABELS } from "@/lib/roles";
import { listBigQueryEmployeeDirectoryOptions } from "@/lib/services/bq-employee.service";
import { resolveEmployeeForSession } from "@/lib/services/hr-modules.service";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Lock,
  Sparkles,
  User,
  XCircle,
} from "lucide-react";
import { AdminHeader } from "@/components/admin/admin-header";

export const metadata = {
  title: "Pilih Role Masuk - Harmoni Berau Coal",
};

export default async function ChooseRolePage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const isHrAdmin =
    session.user.role === ROLE.SUPER_ADMIN ||
    session.user.role === ROLE.HR_ADMIN ||
    session.user.role === ROLE.HR_USER;

  // Non-HR (Karyawan / Leader) langsung masuk ke Employee Gateway
  // (yang otomatis mengarah ke My Employee Workspace bila belum di-assign menu HR).
  if (!isHrAdmin) {
    redirect("/employee-gateway");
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
  const roleLabel = isHrAdmin
    ? ROLE_LABELS[session.user.role as keyof typeof ROLE_LABELS] ?? session.user.role
    : "Karyawan";
  const isSuper = session.user.role === ROLE.SUPER_ADMIN;

  return (
    <main className="relative min-h-screen lg:h-screen lg:max-h-screen lg:overflow-hidden bg-slate-950 text-white flex flex-col justify-between">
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

      {/* Header */}
      <AdminHeader
        user={session.user}
        roleLabel={roleLabel}
        firstName={firstName}
        isSuper={isSuper}
      />

      {/* Main Content */}
      <div className="relative mx-auto flex flex-1 w-full max-w-5xl flex-col justify-between px-5 py-6 sm:px-8 lg:px-10 overflow-y-auto lg:overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0 mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-primary mb-1.5">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Role Gateway &middot; HR &amp; Karyawan
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Pilih role masuk<span className="text-primary"> Anda.</span>
              </h1>
              <span className="text-xs sm:text-sm text-slate-400 hidden sm:inline">
                — Masuk sebagai HR Backoffice atau sebagai Karyawan.
              </span>
            </div>
          </div>
        </div>

        {/* 2 Role Cards: HR & Karyawan */}
        <div className="grid flex-1 gap-6 md:grid-cols-2 content-center my-auto">
          {/* CARD 1: HR */}
          {isHrAdmin ? (
            <a
              href="/api/workspace-mode?mode=hr&next=/admin"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 p-6 sm:p-7 shadow-lg shadow-black/20 outline-none transition-all duration-200 hover:border-primary hover:bg-primary hover:shadow-[0_12px_36px_rgba(109,209,59,0.22)] focus-visible:border-primary focus-visible:bg-primary min-h-[280px]"
            >
              <span className="pointer-events-none absolute -bottom-4 -right-1 text-6xl font-black text-white/[0.025] transition-colors duration-200 group-hover:text-slate-950/[0.06]">
                01
              </span>

              <div className="relative flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.07] text-primary transition-colors duration-200 group-hover:border-slate-950/15 group-hover:bg-slate-950 group-hover:text-primary">
                  <Building2 className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-white/70 transition-all duration-200 group-hover:rotate-12 group-hover:border-slate-950 group-hover:bg-slate-950 group-hover:text-white">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div className="relative py-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary transition-colors duration-200 group-hover:text-slate-950/70">
                  01 / Full HR Backoffice
                </p>
                <h2 className="text-xl font-bold tracking-tight text-white transition-colors duration-200 group-hover:text-slate-950 leading-snug">
                  HR
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400 transition-colors duration-200 group-hover:text-slate-900/80">
                  Kelola seluruh modul SDM perusahaan (Onboarding, OD, Talent, Learning, Retire, Presentation) sesuai hak akses.
                </p>
              </div>

              <div className="space-y-2 pt-3 pb-3 border-t border-white/5 group-hover:border-slate-950/10">
                <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                  <span>Monitoring &amp; Pengelolaan SDM Se-Perusahaan</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                  <span>Manajemen Pengguna &amp; Hak Akses Menu</span>
                </div>
              </div>

              <div className="relative pt-3 border-t border-white/5 group-hover:border-slate-950/10 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 border border-white/15 text-[10px] font-semibold text-white group-hover:border-slate-950/20 group-hover:bg-slate-950/15 group-hover:text-slate-950">
                  Akses Terbuka
                </span>
              </div>
            </a>
          ) : (
            <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/5 bg-slate-900/40 p-6 sm:p-7 opacity-55 select-none min-h-[280px]">
              <span className="pointer-events-none absolute -bottom-4 -right-1 text-6xl font-black text-white/[0.015]">
                01
              </span>
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/5 bg-white/[0.03] text-slate-500">
                  <Building2 className="h-5 w-5" strokeWidth={1.8} />
                </div>
                <span className="flex h-7 items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/20 px-2.5 text-[10px] font-semibold text-amber-400">
                  <Lock className="h-3 w-3" /> Terkunci
                </span>
              </div>
              <div className="relative py-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  01 / HR Backoffice
                </p>
                <h2 className="text-xl font-bold tracking-tight text-slate-400 leading-snug">
                  HR
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Menu ini khusus diperuntukkan bagi Admin HR &amp; Super Admin yang terdaftar di Manajemen Pengguna.
                </p>
              </div>
              <div className="space-y-2 pt-3 pb-3 border-t border-white/5">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <XCircle className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                  <span>Role akun Anda bukan HR Admin</span>
                </div>
              </div>
              <div className="relative pt-3 border-t border-white/5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-0.5 border border-white/10 text-[10px] text-slate-500">
                  Khusus HR Admin
                </span>
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                  <Lock className="h-3 w-3" /> Akses Terkunci
                </span>
              </div>
            </div>
          )}

          {/* CARD 2: KARYAWAN -> Set mode=leader & masuk ke /employee-gateway */}
          <a
            href="/api/workspace-mode?mode=leader&next=/employee-gateway"
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 p-6 sm:p-7 shadow-lg shadow-black/20 outline-none transition-all duration-200 hover:border-primary hover:bg-primary hover:shadow-[0_12px_36px_rgba(109,209,59,0.22)] focus-visible:border-primary focus-visible:bg-primary min-h-[280px]"
          >
            <span className="pointer-events-none absolute -bottom-4 -right-1 text-6xl font-black text-white/[0.025] transition-colors duration-200 group-hover:text-slate-950/[0.06]">
              02
            </span>

            <div className="relative flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.07] text-primary transition-colors duration-200 group-hover:border-slate-950/15 group-hover:bg-slate-950 group-hover:text-primary">
                <User className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </div>
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-white/70 transition-all duration-200 group-hover:rotate-12 group-hover:border-slate-950 group-hover:bg-slate-950 group-hover:text-white">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="relative py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-primary transition-colors duration-200 group-hover:text-slate-950/70">
                02 / Employee Portal
              </p>
              <h2 className="text-xl font-bold tracking-tight text-white transition-colors duration-200 group-hover:text-slate-950 leading-snug">
                Karyawan
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400 transition-colors duration-200 group-hover:text-slate-900/80">
                {employeeInDakar
                  ? `${employeeInDakar.currentPosition} · ${employeeInDakar.department}`
                  : `Masuk ke My Employee Workspace dan menu tambahan yang ditugaskan untuk ${userName}.`}
              </p>
            </div>

            <div className="space-y-2 pt-3 pb-3 border-t border-white/5 group-hover:border-slate-950/10">
              <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                <span>My Employee Workspace (Training, Coaching, Panelist)</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                <span>Menu Tambahan Sesuai Penugasan di Manajemen Pengguna</span>
              </div>
            </div>

            <div className="relative pt-3 border-t border-white/5 group-hover:border-slate-950/10 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 border border-white/15 text-[10px] font-semibold text-white group-hover:border-slate-950/20 group-hover:bg-slate-950/15 group-hover:text-slate-950">
                Akses Terbuka
              </span>
            </div>
          </a>
        </div>

        <footer className="relative mt-6 pt-3 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <span>Harmoni &middot; PT Berau Coal</span>
          <span>Human Resources Monitoring System</span>
        </footer>
      </div>
    </main>
  );
}
