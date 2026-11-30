import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ROLE } from "@/lib/roles";
import {
  listEmployeeMaster,
  resolveEmployeeForSession,
} from "@/lib/services/hr-modules.service";
import {
  Building2,
  UserCheck,
  User,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  LogOut,
  Lock,
  AlertCircle,
  XCircle,
} from "lucide-react";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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

  return (
    <div className="min-h-screen bg-[hsl(210,40%,98%)] text-slate-900 flex flex-col justify-between py-6 px-4 sm:px-6 lg:px-8">
      {/* Top Brand Bar */}
      <div className="max-w-6xl mx-auto w-full flex items-center justify-between pb-4 border-b border-slate-200/80">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs border border-slate-200 overflow-hidden p-1">
            <Image
              src="/harmoni-logo.png"
              alt="Harmoni PT Berau Coal"
              width={40}
              height={40}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="leading-tight">
            <span className="text-base font-extrabold tracking-tight text-slate-900">Harmoni</span>
            <span className="text-[11px] font-semibold text-secondary block">
              PT Berau Coal &middot; HR Monitoring System
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex flex-col text-right leading-tight">
            <span className="text-xs font-bold text-slate-900">{userName}</span>
            <span className="text-[11px] text-slate-500">
              {session.user.email} &middot; {session.user.role}
            </span>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 gap-1.5 shadow-2xs"
          >
            <Link href="/signout">
              <LogOut className="h-3.5 w-3.5 text-slate-500" />
              <span>Keluar</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-6xl mx-auto w-full my-auto py-8 space-y-6">
        {/* Module Hero - Harmoni Signature Style */}
        <ModuleHero
          eyebrow="Multi-Role Gateway"
          title="Pilih Tampilan Sisi Akses"
          description={`Selamat datang, ${userName}! Silakan tentukan peran dan perspektif kerja yang ingin Anda gunakan untuk sesi kerja ini:`}
          icon={Sparkles}
        />

        {/* 3 Role Options Grid - Harmoni Signature Card Pattern */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-1">
          {/* ========================================================================= */}
          {/* CARD 1: HR ADMINISTRATOR                                                  */}
          {/* ========================================================================= */}
          {isHrAdmin ? (
            <Card className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md flex flex-col justify-between">
              <CardHeader className="space-y-3 pb-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary">Akses Menyeluruh</Badge>
                </div>
                <CardTitle className="pt-2 text-lg font-bold text-slate-900 group-hover:text-primary transition-colors">
                  HR Administrator
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                  Akses penuh mengelola seluruh talenta, suksesi, struktur organisasi, dan hak akses pengguna se-perusahaan.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-2.5 text-xs text-slate-600 pb-5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  <span>Monitoring 48+ Karyawan Se-Perusahaan</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  <span>Kelola Suksesi &amp; Mutasi Lintas Fungsi</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  <span>User Management &amp; Hak Akses Menu</span>
                </div>
              </CardContent>

              <CardFooter className="pt-3 border-t border-slate-100 bg-slate-50/50">
                <Button
                  asChild
                  variant="outline"
                  className="w-full justify-between h-11 border-slate-200 bg-white hover:bg-slate-50 hover:text-primary hover:border-primary/50 text-slate-800 font-bold text-xs sm:text-sm shadow-2xs group"
                >
                  <Link href="/admin">
                    <span>Masuk sebagai HR Admin</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ) : (
            <Card className="overflow-hidden rounded-2xl border-slate-200 bg-slate-50/70 opacity-60 select-none flex flex-col justify-between">
              <CardHeader className="space-y-3 pb-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-200 text-slate-500">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 text-[10px] gap-1">
                    <Lock className="h-3 w-3" /> Terkunci
                  </Badge>
                </div>
                <CardTitle className="pt-2 text-lg font-bold text-slate-700 line-through decoration-slate-400">
                  HR Administrator
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                  Akses khusus bagi tim Human Resources dan administrator sistem perusahaan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs text-slate-400 pb-5">
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>Bukan role Super Admin / HR Admin</span>
                </div>
              </CardContent>
              <CardFooter className="pt-3 border-t border-slate-200 bg-slate-100/60">
                <Button disabled variant="outline" className="w-full justify-between h-11 border-slate-200 text-slate-400 cursor-not-allowed">
                  <span>Khusus HR Administrator</span>
                  <Lock className="h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          )}

          {/* ========================================================================= */}
          {/* CARD 2: LEADER / ATASAN TIM                                               */}
          {/* ========================================================================= */}
          {isActualLeader ? (
            <Card className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md flex flex-col justify-between">
              <CardHeader className="space-y-3 pb-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary">
                    {directSubordinates.length} Bawahan di SO
                  </Badge>
                </div>
                <CardTitle className="pt-2 text-lg font-bold text-slate-900 group-hover:text-primary transition-colors">
                  Leader / Atasan Tim
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                  Fokus meninjau keselarasan IDP anggota langsung, penyesuaian kriteria AI, dan persetujuan pengajuan training.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-2.5 text-xs text-slate-600 pb-5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                  <span className="font-medium text-slate-800">
                    {directSubordinates.length} Anggota Tim di Divisi Anda
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                  <span>Approval Pengajuan Training (TNA Fiori)</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                  <span>Review &amp; Approval IDP Rekomendasi</span>
                </div>
              </CardContent>

              <CardFooter className="pt-3 border-t border-slate-100 bg-slate-50/50">
                <Button
                  asChild
                  variant="outline"
                  className="w-full justify-between h-11 border-slate-200 bg-white hover:bg-slate-50 hover:text-primary hover:border-primary/50 text-slate-800 font-bold text-xs sm:text-sm shadow-2xs group"
                >
                  <Link href="/learning/idp?role=leader">
                    <span>Masuk sebagai Leader</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ) : (
            <Card className="overflow-hidden rounded-2xl border-slate-200 bg-slate-50/70 opacity-60 select-none flex flex-col justify-between">
              <CardHeader className="space-y-3 pb-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-200 text-slate-500">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 text-[10px] gap-1">
                    <Lock className="h-3 w-3" /> 0 Bawahan di SO
                  </Badge>
                </div>
                <CardTitle className="pt-2 text-lg font-bold text-slate-700 line-through decoration-slate-400">
                  Leader / Atasan Tim
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                  Menu ini khusus diperuntukkan bagi atasan tim yang memiliki anggota langsung di Struktur Organisasi (SO).
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-2.5 text-xs text-slate-500 pb-5">
                <div className="flex items-center gap-2 text-slate-500">
                  <XCircle className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>Tidak tercatat sebagai atasan di data SO</span>
                </div>
                <div className="flex items-center gap-2 text-slate-500">
                  <XCircle className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>Tidak memiliki staf bawahan langsung</span>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <AlertCircle className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>Akses otomatis terbuka bila nama terdaftar di SO</span>
                </div>
              </CardContent>

              <CardFooter className="pt-3 border-t border-slate-200 bg-slate-100/60">
                <Button
                  disabled
                  variant="outline"
                  className="w-full justify-between h-11 border-slate-200 text-slate-400 cursor-not-allowed"
                >
                  <span>Bukan Atasan (Tidak Ada Bawahan)</span>
                  <Lock className="h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          )}

          {/* ========================================================================= */}
          {/* CARD 3: KARYAWAN                                                          */}
          {/* ========================================================================= */}
          <Card className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md flex flex-col justify-between">
            <CardHeader className="space-y-3 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <User className="h-5 w-5" />
                </div>
                <Badge variant="secondary">
                  {employeeInDakar ? "Karyawan Aktif" : "Portal Mandiri"}
                </Badge>
              </div>
              <CardTitle className="pt-2 text-lg font-bold text-slate-900 group-hover:text-primary transition-colors">
                Karyawan ({userName})
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                {employeeInDakar ? (
                  <span>
                    {employeeInDakar.currentPosition} &middot; {employeeInDakar.department}
                  </span>
                ) : (
                  <span>
                    Portal mandiri bagi {userName} untuk melihat katalog pelatihan, mengajukan usulan training baru, dan memantau status atasan.
                  </span>
                )}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-2.5 text-xs text-slate-600 pb-5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                <span>Katalog Training STEM &amp; Non-STEM</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                <span>Form Usulan Pelatihan (100% Dropdown)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                <span>Status Verifikasi &amp; Catatan Atasan</span>
              </div>
            </CardContent>

            <CardFooter className="pt-3 border-t border-slate-100 bg-slate-50/50">
              <Button
                asChild
                variant="outline"
                className="w-full justify-between h-11 border-slate-200 bg-white hover:bg-slate-50 hover:text-primary hover:border-primary/50 text-slate-800 font-bold text-xs sm:text-sm shadow-2xs group"
              >
                <Link href="/trainings">
                  <span>Masuk sebagai Karyawan</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
            </CardFooter>
          </Card>
        </div>

        {/* Footer Guidance Note */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 text-center text-xs text-slate-600 flex items-center justify-center gap-2 shadow-2xs">
          <ShieldCheck className="h-4.5 w-4.5 text-primary shrink-0" />
          <span>
            <strong>Informasi Akses:</strong> Anda dapat berganti perspektif peran kapan saja selama sesi kerja aktif melalui menu akun profil di pojok kanan atas layar (&quot;Ganti Peran&quot;).
          </span>
        </div>
      </div>

      {/* Corporate Copyright Footer */}
      <div className="text-center text-[11px] text-slate-400 py-2 border-t border-slate-200/60">
        &copy; {new Date().getFullYear()} PT Berau Coal &middot; Harmoni Human Resources Monitoring System
      </div>
    </div>
  );
}
