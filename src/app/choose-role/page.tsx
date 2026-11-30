import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ROLE, ROLE_LABELS } from "@/lib/roles";
import {
  listEmployeeMaster,
  resolveEmployeeForSession,
} from "@/lib/services/hr-modules.service";
import {
  Building2,
  UserCheck,
  User,
  ArrowUpRight,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Lock,
  XCircle,
} from "lucide-react";
import { AdminHeader } from "@/components/admin/admin-header";

export const metadata = {
  title: "Pilih Peran Masuk (Role Gateway) - Harmoni Berau Coal",
};

export default async function ChooseRolePage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const [allEmployeesMaster] = await Promise.all([listEmployeeMaster()]);

  const userNameLower = (session.user.name || "").toLowerCase().trim();

  // Cari apakah user terdaftar sebagai karyawan di Dakar (hindari salah cocok jika email dipakai bersama)
  const employeeInDakar = resolveEmployeeForSession(allEmployeesMaster, session.user, {
    allowFebriwiadiAlias: true,
  });

  // Ambil bawahan langsung di Struktur Organisasi (SO)
  const directSubordinates = allEmployeesMaster.filter((emp) => {
    const sup = (emp.supervisorName || "").toLowerCase().trim();
    if (!sup || sup === "-" || sup === "unknown") return false;

    // 1. Cocokkan dengan nama employeeInDakar bila ada
    if (employeeInDakar) {
      const empName = employeeInDakar.name.toLowerCase().trim();
      if (
        sup === empName ||
        sup.includes(empName) ||
        empName.includes(sup) ||
        empName.split(" ").some((p) => p.length >= 4 && sup.includes(p))
      ) {
        return true;
      }
    }

    // 2. Cocokkan dengan nama session.user.name
    if (userNameLower && userNameLower.length >= 4) {
      if (
        sup === userNameLower ||
        sup.includes(userNameLower) ||
        userNameLower.includes(sup) ||
        userNameLower.split(" ").some((p) => p.length >= 4 && sup.includes(p))
      ) {
        return true;
      }
    }

    return false;
  });

  const hasSubordinates = directSubordinates.length > 0;
  // Syarat mutlak Leader: Terdaftar di SO dan memiliki staf bawahan langsung
  const isActualLeader = hasSubordinates || (session.user.role === ROLE.MANAGER && Boolean(employeeInDakar));
  const isHrAdmin = session.user.role === ROLE.SUPER_ADMIN || session.user.role === ROLE.HR_ADMIN;

  // Khusus karyawan biasa (bukan HR Admin & tidak memiliki bawahan):
  // Langsung otomatis diarahkan ke POV portal karyawan tanpa perlu memilih
  if (!isHrAdmin && !isActualLeader) {
    redirect("/trainings");
  }

  const userName = session.user.name || "Pengguna";
  const firstName = userName.split(" ")[0];
  const roleLabel = ROLE_LABELS[session.user.role as keyof typeof ROLE_LABELS] ?? session.user.role;
  const isSuper = session.user.role === ROLE.SUPER_ADMIN;

  return (
    <main className="relative min-h-screen lg:h-screen lg:max-h-screen lg:overflow-hidden bg-slate-950 text-white flex flex-col justify-between">
      {/* Background ambient lighting - Identical to /admin */}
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

      {/* Slim Header - Identical to /admin */}
      <AdminHeader
        user={session.user}
        roleLabel={roleLabel}
        firstName={firstName}
        isSuper={isSuper}
      />

      {/* Main Content Area */}
      <div className="relative mx-auto flex flex-1 w-full max-w-7xl flex-col justify-between px-5 py-4 sm:px-8 sm:py-5 lg:px-10 lg:py-6 overflow-y-auto lg:overflow-hidden">
        {/* Top Command Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0 mb-3 sm:mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-primary mb-1.5">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Multi-Role Gateway &middot; Pilih Perspektif Akses
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Pilih ruang kerja sisi akses<span className="text-primary"> Anda.</span>
              </h1>
              <span className="text-xs sm:text-sm text-slate-400 hidden sm:inline">
                — Tentukan peran dan perspektif kerja yang ingin Anda gunakan untuk sesi kerja ini.
              </span>
            </div>
          </div>
        </div>

        {/* 3 Role Options Grid - Exactly matching /admin module cards */}
        <div className="grid flex-1 gap-5 md:grid-cols-3 content-center my-auto">
          {/* ========================================================================= */}
          {/* CARD 1: HR ADMINISTRATOR                                                  */}
          {/* ========================================================================= */}
          {isHrAdmin ? (
            <Link
              href="/admin"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 p-6 sm:p-7 shadow-lg shadow-black/20 outline-none transition-all duration-200 hover:border-primary hover:bg-primary hover:shadow-[0_12px_36px_rgba(109,209,59,0.22)] focus-visible:border-primary focus-visible:bg-primary min-h-[290px]"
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

              <div className="relative py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary transition-colors duration-200 group-hover:text-slate-950/70">
                  01 / Full HR Backoffice
                </p>
                <h2 className="text-xl font-bold tracking-tight text-white transition-colors duration-200 group-hover:text-slate-950 leading-snug">
                  HR Administrator
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400 transition-colors duration-200 group-hover:text-slate-900/80">
                  Akses penuh mengelola seluruh talenta, suksesi, struktur organisasi, dan hak akses pengguna se-perusahaan.
                </p>
              </div>

              <div className="space-y-2 pt-3 pb-3 border-t border-white/5 group-hover:border-slate-950/10">
                <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                  <span>Monitoring 48+ Karyawan Se-Perusahaan</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                  <span>Kelola Suksesi &amp; Mutasi Lintas Fungsi</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                  <span>User Management &amp; Hak Akses Menu</span>
                </div>
              </div>

              <div className="relative pt-3 border-t border-white/5 group-hover:border-slate-950/10 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 border border-white/15 text-[10px] font-semibold text-white group-hover:border-slate-950/20 group-hover:bg-slate-950/15 group-hover:text-slate-950">
                  Akses Menyeluruh
                </span>
                <span className="text-xs font-bold text-primary group-hover:text-slate-950 flex items-center gap-1">
                  Masuk sebagai HR Admin &rarr;
                </span>
              </div>
            </Link>
          ) : (
            <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/5 bg-slate-900/40 p-6 sm:p-7 opacity-45 select-none min-h-[290px]">
              <span className="pointer-events-none absolute -bottom-4 -right-1 text-6xl font-black text-white/[0.01]">
                01
              </span>
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/5 bg-white/[0.03] text-slate-500">
                  <Building2 className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <span className="flex h-5 items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/20 px-2 text-[9.5px] font-semibold text-amber-400">
                  <Lock className="h-2.5 w-2.5" /> Terkunci
                </span>
              </div>
              <div className="relative py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  01 / Full HR Backoffice
                </p>
                <h2 className="text-xl font-bold tracking-tight text-slate-400 line-through decoration-slate-600 leading-snug">
                  HR Administrator
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Akses khusus bagi tim Human Resources dan administrator sistem perusahaan.
                </p>
              </div>
              <div className="space-y-2 pt-3 pb-3 border-t border-white/5">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <XCircle className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                  <span>Bukan role Super Admin / HR Admin</span>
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

          {/* ========================================================================= */}
          {/* CARD 2: LEADER / ATASAN TIM                                               */}
          {/* ========================================================================= */}
          {isActualLeader ? (
            <Link
              href="/learning/idp?role=leader"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 p-6 sm:p-7 shadow-lg shadow-black/20 outline-none transition-all duration-200 hover:border-primary hover:bg-primary hover:shadow-[0_12px_36px_rgba(109,209,59,0.22)] focus-visible:border-primary focus-visible:bg-primary min-h-[290px]"
            >
              <span className="pointer-events-none absolute -bottom-4 -right-1 text-6xl font-black text-white/[0.025] transition-colors duration-200 group-hover:text-slate-950/[0.06]">
                02
              </span>

              <div className="relative flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.07] text-primary transition-colors duration-200 group-hover:border-slate-950/15 group-hover:bg-slate-950 group-hover:text-primary">
                  <UserCheck className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-white/70 transition-all duration-200 group-hover:rotate-12 group-hover:border-slate-950 group-hover:bg-slate-950 group-hover:text-white">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div className="relative py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary transition-colors duration-200 group-hover:text-slate-950/70">
                  02 / Team Leadership &amp; Mentoring
                </p>
                <h2 className="text-xl font-bold tracking-tight text-white transition-colors duration-200 group-hover:text-slate-950 leading-snug">
                  Leader / Atasan Tim
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400 transition-colors duration-200 group-hover:text-slate-900/80">
                  Fokus meninjau keselarasan IDP anggota langsung, penyesuaian kriteria AI, dan persetujuan pengajuan training.
                </p>
              </div>

              <div className="space-y-2 pt-3 pb-3 border-t border-white/5 group-hover:border-slate-950/10">
                <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                  <span className="font-semibold">{directSubordinates.length} Anggota Tim di Divisi Anda</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                  <span>Approval Pengajuan Training (TNA Fiori)</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                  <span>Review &amp; Approval IDP Rekomendasi</span>
                </div>
              </div>

              <div className="relative pt-3 border-t border-white/5 group-hover:border-slate-950/10 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 border border-white/15 text-[10px] font-semibold text-white group-hover:border-slate-950/20 group-hover:bg-slate-950/15 group-hover:text-slate-950">
                  {directSubordinates.length} Bawahan di SO
                </span>
                <span className="text-xs font-bold text-primary group-hover:text-slate-950 flex items-center gap-1">
                  Masuk sebagai Leader &rarr;
                </span>
              </div>
            </Link>
          ) : (
            <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/5 bg-slate-900/40 p-6 sm:p-7 opacity-45 select-none min-h-[290px]">
              <span className="pointer-events-none absolute -bottom-4 -right-1 text-6xl font-black text-white/[0.01]">
                02
              </span>
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/5 bg-white/[0.03] text-slate-500">
                  <UserCheck className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <span className="flex h-5 items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/20 px-2 text-[9.5px] font-semibold text-amber-400">
                  <Lock className="h-2.5 w-2.5" /> Terkunci
                </span>
              </div>
              <div className="relative py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  02 / Team Leadership &amp; Mentoring
                </p>
                <h2 className="text-xl font-bold tracking-tight text-slate-400 line-through decoration-slate-600 leading-snug">
                  Leader / Atasan Tim
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Menu ini khusus diperuntukkan bagi atasan tim yang memiliki anggota langsung di Struktur Organisasi (SO).
                </p>
              </div>
              <div className="space-y-2 pt-3 pb-3 border-t border-white/5">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <XCircle className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                  <span>Tidak tercatat sebagai atasan di data SO</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <XCircle className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                  <span>Tidak memiliki staf bawahan langsung</span>
                </div>
              </div>
              <div className="relative pt-3 border-t border-white/5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 border border-white/10 text-[10px] text-slate-500">
                  0 Bawahan di SO
                </span>
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                  <Lock className="h-3 w-3" /> Akses Terkunci
                </span>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* CARD 3: KARYAWAN                                                          */}
          {/* ========================================================================= */}
          <Link
            href="/trainings"
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 p-6 sm:p-7 shadow-lg shadow-black/20 outline-none transition-all duration-200 hover:border-primary hover:bg-primary hover:shadow-[0_12px_36px_rgba(109,209,59,0.22)] focus-visible:border-primary focus-visible:bg-primary min-h-[290px]"
          >
            <span className="pointer-events-none absolute -bottom-4 -right-1 text-6xl font-black text-white/[0.025] transition-colors duration-200 group-hover:text-slate-950/[0.06]">
              03
            </span>

            <div className="relative flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.07] text-primary transition-colors duration-200 group-hover:border-slate-950/15 group-hover:bg-slate-950 group-hover:text-primary">
                <User className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </div>
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-white/70 transition-all duration-200 group-hover:rotate-12 group-hover:border-slate-950 group-hover:bg-slate-950 group-hover:text-white">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="relative py-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-primary transition-colors duration-200 group-hover:text-slate-950/70">
                03 / Self-Service Learning
              </p>
              <h2 className="text-xl font-bold tracking-tight text-white transition-colors duration-200 group-hover:text-slate-950 leading-snug">
                Karyawan ({userName})
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400 transition-colors duration-200 group-hover:text-slate-900/80">
                {employeeInDakar ? (
                  <span>
                    {employeeInDakar.currentPosition} &middot; {employeeInDakar.department}
                  </span>
                ) : (
                  <span>
                    Portal mandiri bagi {userName} untuk katalog pelatihan, usulan training, dan status atasan.
                  </span>
                )}
              </p>
            </div>

            <div className="space-y-2 pt-3 pb-3 border-t border-white/5 group-hover:border-slate-950/10">
              <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                <span>Katalog Training STEM &amp; Non-STEM</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                <span>Form Usulan Pelatihan (100% Dropdown)</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-300 group-hover:text-slate-950">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary group-hover:text-slate-950 shrink-0" />
                <span>Status Verifikasi &amp; Catatan Atasan</span>
              </div>
            </div>

            <div className="relative pt-3 border-t border-white/5 group-hover:border-slate-950/10 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 border border-white/15 text-[10px] font-semibold text-white group-hover:border-slate-950/20 group-hover:bg-slate-950/15 group-hover:text-slate-950">
                {employeeInDakar ? "Karyawan Aktif" : "Portal Mandiri"}
              </span>
              <span className="text-xs font-bold text-primary group-hover:text-slate-950 flex items-center gap-1">
                Masuk sebagai Karyawan &rarr;
              </span>
            </div>
          </Link>
        </div>

        {/* Footer Guidance Note */}
        <div className="rounded-xl border border-white/10 bg-slate-900/60 px-4 py-3 text-center text-xs text-slate-400 flex items-center justify-center gap-2 shrink-0 my-2">
          <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
          <span>
            <strong className="text-white">Informasi Akses:</strong> Anda dapat berganti perspektif peran kapan saja selama sesi kerja aktif melalui menu akun profil di pojok kanan atas layar (&quot;Ganti Peran&quot;).
          </span>
        </div>

        {/* Compact Footer - Identical to /admin */}
        <footer className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-white/35 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <Image src="/harmoni-logo.png" alt="" width={12} height={12} className="h-3 w-3 object-contain" aria-hidden="true" />
            Harmoni
          </span>
          <span>Human Resources Monitoring · PT Berau Coal</span>
        </footer>
      </div>
    </main>
  );
}
