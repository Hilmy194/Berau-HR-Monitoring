import Link from "next/link";
import { Award, FileText, Search, ShieldCheck, CheckCircle2, AlertTriangle, Filter, BookOpen } from "lucide-react";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { CertificationsBranchExplorer } from "@/components/admin/certifications-branch-explorer";

export const metadata = {
  title: "Matriks Sertifikasi & Izin Bekerja - Harmoni",
};

interface PageProps {
  searchParams: Promise<{
    category?: string;
    search?: string;
  }>;
}

export default async function CertificationsMatrixPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const selectedCategory = params.category || "all";
  const search = params.search?.trim() || "";

  const where: any = {};
  if (selectedCategory !== "all") {
    where.categoryNumber = parseInt(selectedCategory, 10);
  }
  if (search) {
    where.OR = [
      { workPermitPosition: { contains: search, mode: "insensitive" } },
      { category: { contains: search, mode: "insensitive" } },
      { internalCertificates: { contains: search, mode: "insensitive" } },
      { externalCertificates: { contains: search, mode: "insensitive" } },
      { license: { contains: search, mode: "insensitive" } },
    ];
  }

  const [rows, totalCount, categoryStats] = await Promise.all([
    prisma.positionCertificationRequirement.findMany({
      where,
      orderBy: { orderIndex: "asc" },
    }),
    prisma.positionCertificationRequirement.count(),
    prisma.positionCertificationRequirement.groupBy({
      by: ["categoryNumber", "category"],
      _count: { id: true },
      orderBy: { categoryNumber: "asc" },
    }),
  ]);

  const categories = [
    { num: "all", label: "Semua Kategori", count: totalCount },
    ...categoryStats.map((c) => ({
      num: String(c.categoryNumber),
      label: c.category.replace(" (Jabatan Fungsional - Foreman Up)", ""),
      count: c._count.id,
    })),
  ];

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Organization Development & HSE"
        title="Matriks Sertifikasi & Izin Bekerja (Working Permit)"
        description="Standar Izin Bekerja di Daerah Operasi (No. Dokumen: S-HCT-04.01) — Persyaratan Wajib Lisensi, Sertifikasi Internal, dan Eksternal per Posisi (Halaman 2 - 10)."
        icon={Award}
      />

      {/* Top Statistic Highlights */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="text-xs font-medium text-muted-foreground">Total Posisi Terdaftar</div>
          <div className="mt-1 text-2xl font-bold text-foreground">{totalCount}</div>
          <div className="mt-0.5 text-[11px] text-emerald-600 font-medium">Halaman 2 - 10 Dokumen</div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="text-xs font-medium text-muted-foreground">Pengawas Internal</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">
            {categoryStats.find((c) => c.categoryNumber === 2)?._count.id || 0}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">Foreman Up (KPO)</div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="text-xs font-medium text-muted-foreground">Pengawas Eksternal</div>
          <div className="mt-1 text-2xl font-bold text-cyan-600">
            {categoryStats.find((c) => c.categoryNumber === 3)?._count.id || 0}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">POP, POM & POU</div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="text-xs font-medium text-muted-foreground">Pengawas Teknis</div>
          <div className="mt-1 text-2xl font-bold text-blue-600">
            {categoryStats.find((c) => c.categoryNumber === 4)?._count.id || 0}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">KEMNAKER Specialist</div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="text-xs font-medium text-muted-foreground">Tenaga Teknis</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">
            {categoryStats.find((c) => c.categoryNumber === 5)?._count.id || 0}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">Operator, Mekanik, K3</div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="text-xs font-medium text-muted-foreground">SIB Management</div>
          <div className="mt-1 text-2xl font-bold text-purple-600">
            {categoryStats.find((c) => c.categoryNumber === 6)?._count.id || 0}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">Izin Khusus Berisiko</div>
        </div>
      </div>

      {/* Interactive Card Catalog + Matrix Table */}
      <CertificationsBranchExplorer rows={rows} />
    </div>
  );
}
