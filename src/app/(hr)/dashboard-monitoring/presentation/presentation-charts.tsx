"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";
import { Award, BarChart3, Building2, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PresentationDashboardMetrics } from "@/lib/services/dashboard-analytics.service";

export function PresentationDashboardCharts({
  conclusionDistribution,
  dimensionAverages,
  typeBreakdown,
  departmentBreakdown,
}: {
  conclusionDistribution: PresentationDashboardMetrics["conclusionDistribution"];
  dimensionAverages: PresentationDashboardMetrics["dimensionAverages"];
  typeBreakdown: PresentationDashboardMetrics["typeBreakdown"];
  departmentBreakdown: PresentationDashboardMetrics["departmentBreakdown"];
}) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* 1. Distribusi Kesimpulan Panelist */}
      <Card className="border-slate-200 shadow-sm transition-all hover:shadow-md">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Distribusi Hasil Kesimpulan
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Proporsi hasil kelulusan presentasi berdasarkan kesimpulan mayoritas panelist
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            {conclusionDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                Belum ada data sesi presentasi.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [`${String(value)} Sesi`, String(name)]}
                    contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0" }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                  <Pie
                    data={conclusionDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {conclusionDistribution.map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={entry.fill} stroke="#ffffff" strokeWidth={2} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. Radar 5 Kategori Penilaian */}
      <Card className="border-slate-200 shadow-sm transition-all hover:shadow-md">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Award className="h-4 w-4 text-violet-600" />
            Rata-rata 5 Kategori Penilaian
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Profil kekuatan dan area pengembangan pada 5 dimensi penilaian (skala 1.00 – 4.00)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="70%" data={dimensionAverages}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis
                  dataKey="shortTitle"
                  tick={{ fill: "#475569", fontSize: 10 }}
                />
                <PolarRadiusAxis angle={30} domain={[0, 4]} tick={{ fontSize: 10 }} />
                <Tooltip
                  formatter={(value: unknown) => [`${Number(value).toFixed(2)} / 4.00`, "Rata-rata"]}
                  contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0" }}
                />
                <Radar
                  name="Skor Rata-rata"
                  dataKey="average"
                  stroke="#059669"
                  fill="#10b981"
                  fillOpacity={0.35}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* 3. Perbandingan Jenis Presentasi */}
      <Card className="border-slate-200 shadow-sm transition-all hover:shadow-md">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <BarChart3 className="h-4 w-4 text-blue-600" />
            Rata-rata Skor per Jenis Presentasi
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Perbandingan performa Coaching, Assessment, dan Promotion
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            {typeBreakdown.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                Belum ada data sesi presentasi.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={typeBreakdown} margin={{ top: 10, right: 16, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="type" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis domain={[0, 4]} tick={{ fontSize: 11, fill: "#475569" }} />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      name === "averageScore" ? `${Number(value).toFixed(2)} / 4.00` : `${String(value)} Sesi`,
                      name === "averageScore" ? "Rata-rata Skor" : "Jumlah Sesi",
                    ]}
                    contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0" }}
                  />
                  <Legend />
                  <Bar dataKey="averageScore" name="Rata-rata Skor" fill="#059669" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="sessions" name="Total Sesi" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 4. Performa per Departemen */}
      <Card className="border-slate-200 shadow-sm transition-all hover:shadow-md">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Building2 className="h-4 w-4 text-amber-600" />
            Perbandingan per Departemen
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Rata-rata skor presentasi pada masing-masing departemen peserta
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            {departmentBreakdown.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                Belum ada data departemen.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={departmentBreakdown}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis type="number" domain={[0, 4]} tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis
                    type="category"
                    dataKey="department"
                    width={140}
                    tick={{ fontSize: 10, fill: "#475569" }}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [`${Number(value).toFixed(2)} / 4.00`, "Rata-rata Skor"]}
                    contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0" }}
                  />
                  <Bar dataKey="averageScore" name="Rata-rata Skor" fill="#10b981" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
