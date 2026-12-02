"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Award,
  Layers,
  Search,
  BookOpen,
  CalendarRange,
  Info,
  Clock,
  DollarSign,
  Tag,
  Building2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  CADENCE_DEVELOPMENT_PROGRAMS,
  CADENCE_TRAININGS,
  ALL_CADENCE_ITEMS,
  getAgendaForDate,
  type CadenceScheduleItem,
  type CadenceCategory,
} from "@/lib/data/development-program-cadence";
import {
  RAW_REAL_TRAINING_CATALOG,
  normalizeCatalogRecord,
} from "@/lib/data/real-training-catalog";
import { TrainingCatalogUploadDialog } from "@/components/learning/training-catalog-upload-dialog";
import { TrainingCatalogItemDialog } from "@/components/learning/training-catalog-item-dialog";
import { toast } from "sonner";
import type { TrainingCatalogItem } from "@/lib/services/training-catalog.service";

const FALLBACK_CATALOG_ITEMS: TrainingCatalogItem[] = RAW_REAL_TRAINING_CATALOG.map((row) => ({
  ...normalizeCatalogRecord(row),
  date: normalizeCatalogRecord(row).scheduleDate,
}));

// Daftar bulan periode People Capability 2027 Cadence (Nov 2026 s/d Des 2027)
const TIMELINE_MONTHS = [
  { key: "2026-11", label: "Nov 26", fullLabel: "November 2026", year: 2026, monthIndex: 10 },
  { key: "2026-12", label: "Dec 26", fullLabel: "Desember 2026", year: 2026, monthIndex: 11 },
  { key: "2027-01", label: "Jan 27", fullLabel: "Januari 2027", year: 2027, monthIndex: 0 },
  { key: "2027-02", label: "Feb 27", fullLabel: "Februari 2027", year: 2027, monthIndex: 1 },
  { key: "2027-03", label: "Mar 27", fullLabel: "Maret 2027", year: 2027, monthIndex: 2 },
  { key: "2027-04", label: "Apr 27", fullLabel: "April 2027", year: 2027, monthIndex: 3 },
  { key: "2027-05", label: "May 27", fullLabel: "Mei 2027", year: 2027, monthIndex: 4 },
  { key: "2027-06", label: "Jun 27", fullLabel: "Juni 2027", year: 2027, monthIndex: 5 },
  { key: "2027-07", label: "Jul 27", fullLabel: "Juli 2027", year: 2027, monthIndex: 6 },
  { key: "2027-08", label: "Aug 27", fullLabel: "Agustus 2027", year: 2027, monthIndex: 7 },
  { key: "2027-09", label: "Sep 27", fullLabel: "September 2027", year: 2027, monthIndex: 8 },
  { key: "2027-10", label: "Oct 27", fullLabel: "Oktober 2027", year: 2027, monthIndex: 9 },
  { key: "2027-11", label: "Nov 27", fullLabel: "November 2027", year: 2027, monthIndex: 10 },
  { key: "2027-12", label: "Dec 27", fullLabel: "Desember 2027", year: 2027, monthIndex: 11 },
];

const DAYS_OF_WEEK = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export interface DevelopmentProgramCalendarProps {
  initialItems?: CadenceScheduleItem[];
  catalogItems?: TrainingCatalogItem[];
  canEditCatalog?: boolean;
}

export function DevelopmentProgramCalendar({
  initialItems,
  catalogItems,
  canEditCatalog = false,
}: DevelopmentProgramCalendarProps = {}) {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<
    "CALENDAR" | "CADENCE_MATRIX" | "TRAINING_CATALOG_LIST"
  >("CALENDAR");
  const [currentMonthKey, setCurrentMonthKey] = useState<string>("2026-11");
  const [selectedCategory, setSelectedCategory] = useState<CadenceCategory | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [catalogEntityFilter, setCatalogEntityFilter] = useState<string>("ALL");
  const [catalogTnaFilter, setCatalogTnaFilter] = useState<string>("ALL");
  const [selectedDateIso, setSelectedDateIso] = useState<string | null>("2026-11-24");
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [catalogDialogOpen, setCatalogDialogOpen] = useState(false);
  const [editingCatalogItem, setEditingCatalogItem] = useState<TrainingCatalogItem | null>(null);
  const [deletingCatalogItem, setDeletingCatalogItem] = useState<TrainingCatalogItem | null>(null);
  const [deletingCatalogLoading, setDeletingCatalogLoading] = useState(false);

  // Sumber data: Prioritaskan data dari database jika tersedia
  const allItems = useMemo(() => {
    return initialItems && initialItems.length > 0 ? initialItems : ALL_CADENCE_ITEMS;
  }, [initialItems]);

  const [catalogList, setCatalogList] = useState<TrainingCatalogItem[]>(() =>
    catalogItems && catalogItems.length > 0 ? catalogItems : FALLBACK_CATALOG_ITEMS
  );

  useEffect(() => {
    if (catalogItems && catalogItems.length > 0) {
      setCatalogList(catalogItems);
    }
  }, [catalogItems]);

  const filteredCatalogList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogList.filter((item) => {
      if (catalogEntityFilter !== "ALL" && item.entity !== catalogEntityFilter) return false;
      if (catalogTnaFilter !== "ALL" && item.tnaStatus !== catalogTnaFilter) return false;
      if (q) {
        const hay = `${item.id} ${item.entity} ${item.rawTitle} ${item.trainingTitle} ${item.category} ${item.vendor} ${item.skill}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalogList, catalogEntityFilter, catalogTnaFilter, searchQuery]);

  const exclusiveDpItems = useMemo(() => allItems.filter((p) => p.category === "EXCLUSIVE_DP"), [allItems]);
  const inclusiveDpItems = useMemo(() => allItems.filter((p) => p.category === "INCLUSIVE_DP"), [allItems]);
  const eventProjectItems = useMemo(() => allItems.filter((p) => p.category === "EVENT_PROJECT"), [allItems]);
  const trainingItems = useMemo(() => allItems.filter((p) => p.category === "TRAINING_CATALOG"), [allItems]);
  const bcCatalogCount = useMemo(() => catalogList.filter((c) => c.entity === "BC").length, [catalogList]);
  const mtlCatalogCount = useMemo(() => catalogList.filter((c) => c.entity === "MTL").length, [catalogList]);

  // Bulan aktif saat ini
  const activeMonthInfo = useMemo(() => {
    return TIMELINE_MONTHS.find((m) => m.key === currentMonthKey) || TIMELINE_MONTHS[0];
  }, [currentMonthKey]);

  // Navigasi bulan
  const handlePrevMonth = () => {
    const idx = TIMELINE_MONTHS.findIndex((m) => m.key === currentMonthKey);
    if (idx > 0) {
      setCurrentMonthKey(TIMELINE_MONTHS[idx - 1].key);
    }
  };

  const handleNextMonth = () => {
    const idx = TIMELINE_MONTHS.findIndex((m) => m.key === currentMonthKey);
    if (idx < TIMELINE_MONTHS.length - 1) {
      setCurrentMonthKey(TIMELINE_MONTHS[idx + 1].key);
    }
  };

  // Filter agenda berdasarkan kategori & pencarian
  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      const matchCategory = selectedCategory === "ALL" || item.category === selectedCategory;
      const matchSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.code && item.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.targetAudience && item.targetAudience.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.vendorOrProvider && item.vendorOrProvider.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchCategory && matchSearch;
    });
  }, [allItems, selectedCategory, searchQuery]);

  // Generate struktur grid kalender bulanan
  const calendarDays = useMemo(() => {
    const { year, monthIndex } = activeMonthInfo;
    const firstDayOfMonth = new Date(year, monthIndex, 1);
    const lastDayOfMonth = new Date(year, monthIndex + 1, 0);

    // Dapatkan hari dalam minggu untuk tanggal 1 (0: Minggu -> 6, 1: Senin -> 0, dst)
    let startDayOfWeek = firstDayOfMonth.getDay() - 1;
    if (startDayOfWeek === -1) startDayOfWeek = 6; // Minggu jadi kolom ke-7

    const totalDays = lastDayOfMonth.getDate();
    const days: Array<{
      dayNumber: number;
      dateIso: string;
      isCurrentMonth: boolean;
      isToday: boolean;
      events: CadenceScheduleItem[];
    }> = [];

    // Hari dari bulan sebelumnya untuk padding
    const prevMonthLastDay = new Date(year, monthIndex, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = prevMonthLastDay - i;
      const prevMonthYear = monthIndex === 0 ? year - 1 : year;
      const prevMonthIdx = monthIndex === 0 ? 11 : monthIndex - 1;
      const iso = `${prevMonthYear}-${String(prevMonthIdx + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({
        dayNumber: d,
        dateIso: iso,
        isCurrentMonth: false,
        isToday: iso === "2026-11-24",
        events: [],
      });
    }

    // Hari dalam bulan aktif
    for (let day = 1; day <= totalDays; day++) {
      const dayStr = String(day).padStart(2, "0");
      const monthStr = String(monthIndex + 1).padStart(2, "0");
      const iso = `${year}-${monthStr}-${dayStr}`;

      // Cari event yang aktif pada tanggal ini
      const matchingEvents = filteredItems.filter((item) => {
        return iso >= item.startIso && iso <= item.endIso;
      });

      days.push({
        dayNumber: day,
        dateIso: iso,
        isCurrentMonth: true,
        isToday: iso === "2026-11-24",
        events: matchingEvents,
      });
    }

    // Hari dari bulan berikutnya untuk mengisi grid 35 atau 42 kotak
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextMonthYear = monthIndex === 11 ? year + 1 : year;
      const nextMonthIdx = monthIndex === 11 ? 0 : monthIndex + 1;
      const iso = `${nextMonthYear}-${String(nextMonthIdx + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
      days.push({
        dayNumber: i,
        dateIso: iso,
        isCurrentMonth: false,
        isToday: iso === "2026-11-24",
        events: [],
      });
    }

    return days;
  }, [activeMonthInfo, filteredItems]);

  // Agenda untuk tanggal yang sedang dipilih
  const selectedAgenda = useMemo(() => {
    if (!selectedDateIso) return null;
    return getAgendaForDate(selectedDateIso, allItems);
  }, [selectedDateIso, allItems]);

  // Handle klik tanggal
  const handleDateClick = (iso: string) => {
    setSelectedDateIso(iso);
    setIsDetailOpen(true);
  };

  // Format tanggal bahasa Indonesia
  const formatIndoDate = (isoStr: string) => {
    const d = new Date(isoStr);
    return d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  return (
    <div className="space-y-4">
      {/* ========================================================================= */}
      {/* 1. HEADER SECTION & NAVIGATION TABS                                       */}
      {/* ========================================================================= */}
      <Card className="border-border/80 shadow-sm overflow-hidden bg-white">
        <div className="p-4 sm:p-5 border-b bg-gradient-to-r from-emerald-600/10 via-teal-50/50 to-white">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white font-bold shadow-xs">
                  <CalendarRange className="h-4 w-4" />
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  People Capability Cadence &amp; Training Calendar
                </h3>
                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 text-[10px] font-bold">
                  TechConnect GO WIN 2026 - 2027
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                Visualisasi terpadu jadwal <strong>Development Program (Exclusive &amp; Inclusive DP)</strong>, <strong>Event &amp; Project</strong>, serta <strong>Katalog Pelatihan</strong> satu tahun ke depan. Klik tanggal untuk melihat agenda detail.
              </p>
            </div>

            {/* Mode Selector Buttons */}
            <div className="flex items-center gap-2 self-start lg:self-auto">
              <div className="bg-slate-100 p-1 rounded-xl flex items-center border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("CALENDAR")}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                    viewMode === "CALENDAR"
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <CalendarIcon className="h-3.5 w-3.5" />
                  <span>Kalender Bulanan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("CADENCE_MATRIX")}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                    viewMode === "CADENCE_MATRIX"
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Cadence Roadmap (Gantt)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("TRAINING_CATALOG_LIST")}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                    viewMode === "TRAINING_CATALOG_LIST"
                      ? "bg-white text-blue-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Katalog Training ({catalogList.length})</span>
                </button>
              </div>
            </div>
          </div>

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4">
            <div className="bg-white/80 p-2.5 rounded-xl border border-slate-200/90 shadow-2xs">
              <span className="text-[10px] font-semibold text-purple-700 uppercase tracking-wider block">Exclusive DP</span>
              <p className="text-sm sm:text-base font-black text-slate-900">{exclusiveDpItems.length} Batches</p>
              <span className="text-[10px] text-slate-500">ECDP, MDP, FMDP, ENDP, FADP</span>
            </div>
            <div className="bg-white/80 p-2.5 rounded-xl border border-slate-200/90 shadow-2xs">
              <span className="text-[10px] font-semibold text-emerald-700 uppercase tracking-wider block">Inclusive DP</span>
              <p className="text-sm sm:text-base font-black text-slate-900">
                {inclusiveDpItems.reduce((acc, curr) => acc + (curr.pax || 0), 0) || 580} Total Pax
              </p>
              <span className="text-[10px] text-slate-500">JNDP, SMDP, MMDP, EMDP</span>
            </div>
            <button
              type="button"
              onClick={() => setViewMode("TRAINING_CATALOG_LIST")}
              className="text-left bg-white/80 hover:bg-blue-50/70 p-2.5 rounded-xl border border-slate-200/90 hover:border-blue-300 shadow-2xs transition-colors"
            >
              <span className="text-[10px] font-semibold text-blue-700 uppercase tracking-wider block">Katalog Training</span>
              <p className="text-sm sm:text-base font-black text-slate-900">
                {catalogList.length} Program Resmi
              </p>
              <span className="text-[10px] text-slate-500">
                BC: {bcCatalogCount} · MTL: {mtlCatalogCount} · {trainingItems.length} Sesi
              </span>
            </button>
            <div className="bg-white/80 p-2.5 rounded-xl border border-slate-200/90 shadow-2xs">
              <span className="text-[10px] font-semibold text-amber-700 uppercase tracking-wider block">Event &amp; Project</span>
              <p className="text-sm sm:text-base font-black text-slate-900">{eventProjectItems.length} Inisiatif Strategis</p>
              <span className="text-[10px] text-slate-500">MyLearning 3.0 &amp; Learning Day</span>
            </div>
          </div>
        </div>

        {/* Filter Bar & Controls */}
        <div className="p-3 sm:p-4 bg-slate-50/70 border-b flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 font-medium mr-1 flex items-center gap-1 text-[11px]">
              <Filter className="h-3 w-3" /> Filter:
            </span>
            <Button
              variant={selectedCategory === "ALL" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory("ALL")}
              className="h-7 text-xs px-2.5"
            >
              Semua ({allItems.length})
            </Button>
            <Button
              variant={selectedCategory === "EXCLUSIVE_DP" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory("EXCLUSIVE_DP")}
              className="h-7 text-xs px-2.5 border-purple-200 hover:border-purple-300"
            >
              Exclusive DP
            </Button>
            <Button
              variant={selectedCategory === "INCLUSIVE_DP" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory("INCLUSIVE_DP")}
              className="h-7 text-xs px-2.5 border-emerald-200 hover:border-emerald-300"
            >
              Inclusive DP
            </Button>
            <Button
              variant={selectedCategory === "EVENT_PROJECT" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory("EVENT_PROJECT")}
              className="h-7 text-xs px-2.5 border-amber-200 hover:border-amber-300"
            >
              Event &amp; Project
            </Button>
            <Button
              variant={selectedCategory === "TRAINING_CATALOG" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory("TRAINING_CATALOG")}
              className="h-7 text-xs px-2.5 border-blue-200 hover:border-blue-300"
            >
              Training Katalog
            </Button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              type="text"
              placeholder="Cari program atau training..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* VIEW 1: KALENDER BULANAN (DAY-BY-DAY INTERACTIVE)                         */}
        {/* ========================================================================= */}
        {viewMode === "CALENDAR" && (
          <div className="p-4 sm:p-5">
            {/* Month Navigator Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handlePrevMonth}
                  className="h-8 w-8 rounded-lg"
                  title="Bulan sebelumnya"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight min-w-[150px] text-center">
                  {activeMonthInfo.fullLabel}
                </h4>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleNextMonth}
                  className="h-8 w-8 rounded-lg"
                  title="Bulan berikutnya"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              {/* Month Quick Select */}
              <div className="flex items-center gap-2">
                <select
                  value={currentMonthKey}
                  onChange={(e) => setCurrentMonthKey(e.target.value)}
                  className="h-8 text-xs font-semibold rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {TIMELINE_MONTHS.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.fullLabel}
                    </option>
                  ))}
                </select>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setCurrentMonthKey("2026-11");
                    setSelectedDateIso("2026-11-24");
                    setIsDetailOpen(true);
                  }}
                  className="h-8 text-xs text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50"
                >
                  Hari Ini (24 Nov)
                </Button>
              </div>
            </div>

            {/* Calendar Legend */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] mb-3 p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="font-semibold text-slate-500">Keterangan:</span>
              <span className="flex items-center gap-1.5 text-purple-700">
                <span className="h-2.5 w-2.5 rounded-full bg-purple-500"></span> Exclusive DP
              </span>
              <span className="flex items-center gap-1.5 text-emerald-700">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span> Inclusive DP
              </span>
              <span className="flex items-center gap-1.5 text-blue-700">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-500"></span> Training Katalog
              </span>
              <span className="flex items-center gap-1.5 text-amber-700">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500"></span> Event &amp; Project
              </span>
              <span className="ml-auto text-slate-400 italic">
                *Klik kotak tanggal untuk membuka rincian agenda
              </span>
            </div>

            {/* Calendar Grid 7 Columns */}
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
              {/* Day of Week Headers */}
              <div className="grid grid-cols-7 border-b bg-slate-100/80 text-center text-xs font-bold text-slate-600">
                {DAYS_OF_WEEK.map((day, idx) => (
                  <div
                    key={day}
                    className={`py-2 border-r last:border-r-0 ${
                      idx >= 5 ? "bg-slate-200/50 text-slate-500" : ""
                    }`}
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Day Cells Grid */}
              <div className="grid grid-cols-7 auto-rows-[minmax(95px,auto)] divide-x divide-y divide-slate-200">
                {calendarDays.map((cell, idx) => {
                  const isSelected = selectedDateIso === cell.dateIso;
                  const hasEvents = cell.events.length > 0;
                  const isWeekend = (idx % 7 === 5) || (idx % 7 === 6);

                  return (
                    <div
                      key={cell.dateIso + idx}
                      onClick={() => handleDateClick(cell.dateIso)}
                      className={`p-1.5 flex flex-col justify-between cursor-pointer transition-all hover:bg-emerald-50/40 relative group ${
                        !cell.isCurrentMonth
                          ? "bg-slate-50/60 text-slate-400 opacity-60"
                          : isWeekend
                          ? "bg-slate-50/40"
                          : "bg-white"
                      } ${
                        isSelected
                          ? "ring-2 ring-emerald-500 bg-emerald-50/50 z-10"
                          : ""
                      }`}
                    >
                      {/* Top Header of Cell: Day Number */}
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold inline-flex items-center justify-center h-5 w-5 rounded-full ${
                            cell.isToday
                              ? "bg-emerald-600 text-white shadow-2xs"
                              : isSelected
                              ? "bg-emerald-100 text-emerald-800"
                              : "text-slate-700"
                          }`}
                        >
                          {cell.dayNumber}
                        </span>

                        {hasEvents && (
                          <span className="text-[10px] font-bold text-slate-400 group-hover:text-emerald-700">
                            {cell.events.length} item
                          </span>
                        )}
                      </div>

                      {/* Event Badges List in Cell */}
                      <div className="space-y-1 mt-1 flex-1 overflow-hidden">
                        {cell.events.slice(0, 2).map((ev) => {
                          const badgeColor =
                            ev.category === "EXCLUSIVE_DP"
                              ? "bg-purple-50 text-purple-700 border-purple-200"
                              : ev.category === "INCLUSIVE_DP"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : ev.category === "EVENT_PROJECT"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-blue-50 text-blue-700 border-blue-200";

                          return (
                            <div
                              key={ev.id}
                              className={`text-[9.5px] font-semibold truncate rounded px-1.5 py-0.5 border ${badgeColor} leading-tight`}
                              title={`${ev.name} (${ev.categoryLabel})`}
                            >
                              {ev.code ? `[${ev.code}] ` : ""}{ev.name}
                            </div>
                          );
                        })}

                        {cell.events.length > 2 && (
                          <div className="text-[9px] font-bold text-slate-500 pl-1">
                            +{cell.events.length - 2} lainnya...
                          </div>
                        )}
                      </div>

                      {/* Small Bottom Indicator Dot for Category */}
                      {hasEvents && (
                        <div className="flex items-center gap-1 pt-1 justify-end">
                          {cell.events.some((e) => e.category === "EXCLUSIVE_DP") && (
                            <span className="h-1.5 w-1.5 rounded-full bg-purple-500"></span>
                          )}
                          {cell.events.some((e) => e.category === "INCLUSIVE_DP") && (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                          )}
                          {cell.events.some((e) => e.category === "TRAINING_CATALOG") && (
                            <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                          )}
                          {cell.events.some((e) => e.category === "EVENT_PROJECT") && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 2: CADENCE ROADMAP (GANTT MATRIX TECHCONNECT GO WIN)                 */}
        {/* ========================================================================= */}
        {viewMode === "CADENCE_MATRIX" && (
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                Matriks Cadence People Capability 2026 - 2027 (TechConnect GO WIN)
              </span>
              <span>Geser tabel untuk melihat seluruh 14 bulan pelaksanaan</span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-2xs">
              <table className="w-full text-left text-xs border-collapse min-w-[1100px]">
                {/* Header Months */}
                <thead>
                  <tr className="bg-slate-900 text-white text-[11px] font-bold">
                    <th className="px-3 py-2.5 w-64 border-r border-slate-800 sticky left-0 bg-slate-900 z-10">
                      Development Program
                    </th>
                    <th className="px-2.5 py-2.5 w-24 text-center border-r border-slate-800">
                      Start Date
                    </th>
                    <th className="px-2.5 py-2.5 w-24 text-center border-r border-slate-800">
                      End Date
                    </th>
                    {TIMELINE_MONTHS.map((m) => (
                      <th
                        key={m.key}
                        className={`px-1 py-2 text-center text-[10px] uppercase font-bold border-r border-slate-800 ${
                          m.key === "2026-11" ? "bg-emerald-800 text-emerald-100" : ""
                        }`}
                      >
                        {m.label}
                      </th>
                    ))}
                    <th className="px-2.5 py-2.5 w-16 text-center">Pax*</th>
                  </tr>
                </thead>

                {/* Body Table */}
                <tbody className="divide-y divide-slate-200 bg-white">
                  {/* GROUP 1: EXCLUSIVE DP */}
                  <tr className="bg-purple-900 text-white font-bold text-xs">
                    <td colSpan={18} className="px-3 py-1.5">
                      Exclusive DP ({exclusiveDpItems.length} Program)
                    </td>
                  </tr>
                  {exclusiveDpItems.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => {
                        setSelectedDateIso(p.startIso);
                        setIsDetailOpen(true);
                      }}
                      className="hover:bg-purple-50/40 cursor-pointer transition-colors group"
                    >
                      <td className="px-3 py-2 font-semibold text-slate-900 border-r border-slate-200 sticky left-0 bg-white group-hover:bg-purple-50/40 z-10 flex items-center justify-between">
                        <span>{p.name}</span>
                        <Info className="h-3.5 w-3.5 text-slate-300 group-hover:text-purple-600" />
                      </td>
                      <td className="px-2.5 py-2 text-center text-[11px] text-slate-600 font-mono border-r border-slate-200">
                        {p.startDateDisplay}
                      </td>
                      <td className="px-2.5 py-2 text-center text-[11px] text-slate-600 font-mono border-r border-slate-200">
                        {p.endDateDisplay}
                      </td>
                      {TIMELINE_MONTHS.map((m) => {
                        const isActive = p.activeMonths.includes(m.key);
                        return (
                          <td
                            key={m.key}
                            className={`p-0.5 border-r border-slate-100 text-center ${
                              isActive ? "bg-cyan-100" : ""
                            }`}
                          >
                            {isActive && (
                              <div className="h-5 w-full rounded bg-cyan-400/80 shadow-2xs" />
                            )}
                          </td>
                        );
                      })}
                      <td className="px-2.5 py-2 text-center font-bold text-slate-800 font-mono">
                        {p.pax ?? "-"}
                      </td>
                    </tr>
                  ))}

                  {/* GROUP 2: INCLUSIVE DP */}
                  <tr className="bg-emerald-800 text-white font-bold text-xs">
                    <td colSpan={18} className="px-3 py-1.5">
                      Inclusive DP ({inclusiveDpItems.length} Program)
                    </td>
                  </tr>
                  {inclusiveDpItems.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => {
                        setSelectedDateIso(p.startIso);
                        setIsDetailOpen(true);
                      }}
                      className="hover:bg-emerald-50/40 cursor-pointer transition-colors group"
                    >
                      <td className="px-3 py-2 font-semibold text-slate-900 border-r border-slate-200 sticky left-0 bg-white group-hover:bg-emerald-50/40 z-10 flex items-center justify-between">
                        <span>{p.name}</span>
                        <Info className="h-3.5 w-3.5 text-slate-300 group-hover:text-emerald-600" />
                      </td>
                      <td className="px-2.5 py-2 text-center text-[11px] text-slate-600 font-mono border-r border-slate-200">
                        {p.startDateDisplay}
                      </td>
                      <td className="px-2.5 py-2 text-center text-[11px] text-slate-600 font-mono border-r border-slate-200">
                        {p.endDateDisplay}
                      </td>
                      {TIMELINE_MONTHS.map((m) => {
                        const isActive = p.activeMonths.includes(m.key);
                        return (
                          <td
                            key={m.key}
                            className={`p-0.5 border-r border-slate-100 text-center ${
                              isActive ? "bg-cyan-100" : ""
                            }`}
                          >
                            {isActive && (
                              <div className="h-5 w-full rounded bg-cyan-400/80 shadow-2xs" />
                            )}
                          </td>
                        );
                      })}
                      <td className="px-2.5 py-2 text-center font-bold text-slate-800 font-mono">
                        {p.pax ?? "-"}
                      </td>
                    </tr>
                  ))}

                  {/* GROUP 3: EVENT & PROJECT */}
                  <tr className="bg-slate-800 text-white font-bold text-xs">
                    <td colSpan={18} className="px-3 py-1.5">
                      Event &amp; Project ({eventProjectItems.length} Inisiatif)
                    </td>
                  </tr>
                  {eventProjectItems.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => {
                        setSelectedDateIso(p.startIso);
                        setIsDetailOpen(true);
                      }}
                      className="hover:bg-amber-50/40 cursor-pointer transition-colors group"
                    >
                      <td className="px-3 py-2 font-semibold text-slate-900 border-r border-slate-200 sticky left-0 bg-white group-hover:bg-amber-50/40 z-10 flex items-center justify-between">
                        <span>{p.name}</span>
                        <Info className="h-3.5 w-3.5 text-slate-300 group-hover:text-amber-600" />
                      </td>
                      <td className="px-2.5 py-2 text-center text-[11px] text-slate-600 font-mono border-r border-slate-200">
                        {p.startDateDisplay}
                      </td>
                      <td className="px-2.5 py-2 text-center text-[11px] text-slate-600 font-mono border-r border-slate-200">
                        {p.endDateDisplay}
                      </td>
                      {TIMELINE_MONTHS.map((m) => {
                        const isActive = p.activeMonths.includes(m.key);
                        return (
                          <td
                            key={m.key}
                            className={`p-0.5 border-r border-slate-100 text-center ${
                              isActive ? "bg-cyan-100" : ""
                            }`}
                          >
                            {isActive && (
                              <div className="h-5 w-full rounded bg-cyan-400/80 shadow-2xs" />
                            )}
                          </td>
                        );
                      })}
                      <td className="px-2.5 py-2 text-center text-xs text-slate-500 font-medium">
                        {p.remarks ? "Project" : "-"}
                      </td>
                    </tr>
                  ))}

                  {/* GROUP 4: TRAINING KATALOG RESMI BC & MTL */}
                  <tr className="bg-blue-800 text-white font-bold text-xs">
                    <td colSpan={18} className="px-3 py-1.5 flex items-center justify-between">
                      <span>Jadwal Pelatihan (Katalog Training Resmi BC &amp; MTL) ({trainingItems.length} Sesi)</span>
                      <span className="text-[10px] font-normal text-blue-200">Klik Katalog Training ({catalogList.length}) untuk daftar lengkap</span>
                    </td>
                  </tr>
                  {trainingItems.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => {
                        setSelectedDateIso(p.startIso);
                        setIsDetailOpen(true);
                      }}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors group"
                    >
                      <td className="px-3 py-2 font-semibold text-slate-900 border-r border-slate-200 sticky left-0 bg-white group-hover:bg-blue-50/40 z-10 flex items-center justify-between">
                        <span className="truncate max-w-[200px]" title={p.name}>
                          {p.name}
                        </span>
                        <Badge variant="outline" className="text-[9px] px-1 py-0 border-blue-200 text-blue-700">
                          {p.stemType}
                        </Badge>
                      </td>
                      <td className="px-2.5 py-2 text-center text-[11px] text-slate-600 font-mono border-r border-slate-200">
                        {p.startDateDisplay}
                      </td>
                      <td className="px-2.5 py-2 text-center text-[11px] text-slate-600 font-mono border-r border-slate-200">
                        {p.endDateDisplay}
                      </td>
                      {TIMELINE_MONTHS.map((m) => {
                        const isActive = p.activeMonths.includes(m.key);
                        return (
                          <td
                            key={m.key}
                            className={`p-0.5 border-r border-slate-100 text-center ${
                              isActive ? "bg-blue-100" : ""
                            }`}
                          >
                            {isActive && (
                              <div className="h-5 w-full rounded bg-blue-500/80 shadow-2xs" />
                            )}
                          </td>
                        );
                      })}
                      <td className="px-2.5 py-2 text-center font-bold text-slate-800 font-mono">
                        {p.pax ?? "20"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-slate-400 italic text-right">
              *) Jadwal dapat disesuaikan (The schedule is subject to change at any time) berdasarkan kesiapan komite suksesi dan kuota operasional site.
            </p>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 3: KATALOG TRAINING LENGKAP (BC & MTL DARI POSTGRESQL)               */}
        {/* ========================================================================= */}
        {viewMode === "TRAINING_CATALOG_LIST" && (
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Katalog Training Resmi (BC &amp; MTL) — {filteredCatalogList.length} dari {catalogList.length} Program
                </h4>
                <p className="text-xs text-slate-500">
                  Data diambil langsung dari tabel <code className="font-mono">training_catalog</code> di PostgreSQL.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={catalogEntityFilter}
                  onChange={(e) => setCatalogEntityFilter(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">Semua Entitas ({catalogList.length})</option>
                  <option value="BC">BC ({bcCatalogCount})</option>
                  <option value="MTL">MTL ({mtlCatalogCount})</option>
                </select>
                <select
                  value={catalogTnaFilter}
                  onChange={(e) => setCatalogTnaFilter(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">Semua TNA</option>
                  <option value="TNA">TNA</option>
                  <option value="NON TNA">NON TNA</option>
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    window.location.href = "/api/learning/training-catalog?format=csv";
                  }}
                  className="h-8 text-xs gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export / Template CSV</span>
                </Button>
                {canEditCatalog && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingCatalogItem(null);
                        setCatalogDialogOpen(true);
                      }}
                      className="h-8 text-xs gap-1 border-emerald-300 text-emerald-800 hover:bg-emerald-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Tambah Item</span>
                    </Button>
                    <TrainingCatalogUploadDialog
                      onImported={(latest) => {
                        setCatalogList(latest);
                        router.refresh();
                      }}
                    />
                  </>
                )}
              </div>
            </div>

            <div className="overflow-x-auto border rounded-xl border-slate-200 max-h-[540px]">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 sticky top-0 z-10 border-b">
                  <tr>
                    <th className="px-3 py-2.5 font-bold">ID</th>
                    <th className="px-3 py-2.5 font-bold">Entitas</th>
                    <th className="px-3 py-2.5 font-bold">Nama Kegiatan Standar</th>
                    <th className="px-3 py-2.5 font-bold">Kategori</th>
                    <th className="px-3 py-2.5 font-bold">Vendor</th>
                    <th className="px-3 py-2.5 font-bold">Moda</th>
                    <th className="px-3 py-2.5 font-bold">TNA</th>
                    {canEditCatalog && (
                      <th className="px-3 py-2.5 font-bold text-right">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredCatalogList.length === 0 ? (
                    <tr>
                      <td colSpan={canEditCatalog ? 8 : 7} className="px-3 py-8 text-center text-slate-500">
                        Tidak ada program yang cocok dengan filter pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredCatalogList.map((item) => {
                      const hasRawDiff =
                        item.rawTitle &&
                        item.rawTitle.trim().toLowerCase() !== item.trainingTitle.trim().toLowerCase();
                      return (
                        <tr key={item.id} className="hover:bg-blue-50/40 transition-colors">
                          <td className="px-3 py-2 font-mono font-semibold text-slate-700 whitespace-nowrap">
                            {item.id}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <Badge
                              variant="outline"
                              className={
                                item.entity === "MTL"
                                  ? "border-amber-300 bg-amber-50 text-amber-800 text-[10px]"
                                  : "border-emerald-300 bg-emerald-50 text-emerald-800 text-[10px]"
                              }
                            >
                              {item.entity}
                            </Badge>
                          </td>
                          <td className="px-3 py-2">
                            <p className="font-semibold text-slate-900">{item.trainingTitle}</p>
                            {hasRawDiff && (
                              <p className="text-[11px] text-slate-500">Asli: {item.rawTitle}</p>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <Badge variant="outline" className="text-[10px]">
                              {item.category}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-slate-700">{item.vendor}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <Badge variant="outline" className="text-[10px] text-slate-600">
                              {item.trainingType}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <Badge
                              variant="outline"
                              className={
                                item.tnaStatus === "TNA"
                                  ? "border-teal-300 bg-teal-50 text-teal-800 text-[10px]"
                                  : "border-slate-200 bg-slate-100 text-slate-600 text-[10px]"
                              }
                            >
                              {item.tnaStatus}
                            </Badge>
                          </td>
                          {canEditCatalog && (
                            <td className="px-3 py-2 whitespace-nowrap text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  title={`Edit ${item.id}`}
                                  onClick={() => {
                                    setEditingCatalogItem(item);
                                    setCatalogDialogOpen(true);
                                  }}
                                  className="h-7 w-7 text-slate-600 hover:text-slate-900"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  title={`Hapus ${item.id}`}
                                  onClick={() => setDeletingCatalogItem(item)}
                                  className="h-7 w-7 text-red-600 hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      <TrainingCatalogItemDialog
        open={catalogDialogOpen}
        onOpenChange={(open) => {
          setCatalogDialogOpen(open);
          if (!open) setEditingCatalogItem(null);
        }}
        editingItem={editingCatalogItem}
        onSaved={(savedItem, isNew) => {
          setCatalogList((prev) =>
            isNew
              ? [...prev, savedItem].sort((a, b) => a.id.localeCompare(b.id))
              : prev.map((c) => (c.id === savedItem.id ? savedItem : c))
          );
          router.refresh();
        }}
      />

      <Dialog
        open={Boolean(deletingCatalogItem)}
        onOpenChange={(open) => !open && setDeletingCatalogItem(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Hapus Item Katalog Training?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600 pt-1">
              Anda akan menghapus <strong className="font-mono">{deletingCatalogItem?.id}</strong>{" "}
              (<strong>{deletingCatalogItem?.trainingTitle}</strong>) dari database PostgreSQL.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deletingCatalogLoading}
              onClick={() => setDeletingCatalogItem(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={deletingCatalogLoading}
              onClick={async () => {
                if (!deletingCatalogItem) return;
                setDeletingCatalogLoading(true);
                try {
                  const res = await fetch(
                    `/api/learning/training-catalog/${encodeURIComponent(deletingCatalogItem.id)}`,
                    { method: "DELETE" }
                  );
                  const data = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    throw new Error(data.error || "Gagal menghapus item katalog.");
                  }
                  setCatalogList((prev) =>
                    prev.filter((c) => c.id !== deletingCatalogItem.id)
                  );
                  toast.success(`Item ${deletingCatalogItem.id} berhasil dihapus.`);
                  setDeletingCatalogItem(null);
                  router.refresh();
                } catch (err: any) {
                  toast.error(err?.message || "Gagal menghapus item katalog.");
                } finally {
                  setDeletingCatalogLoading(false);
                }
              }}
              className="bg-red-600 hover:bg-red-700 text-white gap-1.5"
            >
              {deletingCatalogLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>Ya, Hapus Item</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* 2. POPUP MODAL DETAIL AGENDA PER TANGGAL YANG DIKLIK                      */}
      {/* ========================================================================= */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader className="border-b pb-3">
            <div className="flex items-center gap-2 text-emerald-700 font-semibold text-xs">
              <CalendarIcon className="h-4 w-4" />
              <span>Agenda Harian People Capability &amp; Training</span>
            </div>
            <DialogTitle className="text-lg font-bold text-slate-900">
              {selectedDateIso ? formatIndoDate(selectedDateIso) : "Detail Agenda"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Menampilkan seluruh program pengembangan dan pelatihan aktif pada tanggal ini.
            </DialogDescription>
          </DialogHeader>

          {/* Isi Agenda Hari Ini */}
          <div className="space-y-4 py-2">
            {selectedAgenda && selectedAgenda.totalEvents > 0 ? (
              <>
                {/* 1. SEKSI DEVELOPMENT PROGRAMS */}
                {selectedAgenda.developmentPrograms.length > 0 && (
                  <div className="space-y-2.5">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-purple-800 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <GraduationCap className="h-4 w-4" />
                        Development Program ({selectedAgenda.developmentPrograms.length})
                      </span>
                      <Badge className="bg-purple-100 text-purple-800 text-[10px]">
                        Corporate Cadence
                      </Badge>
                    </h5>

                    <div className="space-y-2">
                      {selectedAgenda.developmentPrograms.map((dp) => (
                        <div
                          key={dp.id}
                          className="bg-white p-3.5 rounded-xl border border-purple-200/90 shadow-2xs space-y-2 hover:border-purple-400 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <Badge
                                  className={
                                    dp.category === "EXCLUSIVE_DP"
                                      ? "bg-purple-600 text-white text-[10px]"
                                      : dp.category === "INCLUSIVE_DP"
                                      ? "bg-emerald-600 text-white text-[10px]"
                                      : "bg-amber-600 text-white text-[10px]"
                                  }
                                >
                                  {dp.categoryLabel}
                                </Badge>
                                <span className="font-bold text-sm text-slate-900">{dp.name}</span>
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5">
                                Provider: <strong>{dp.vendorOrProvider}</strong>
                              </p>
                            </div>
                            {dp.pax && (
                              <Badge variant="outline" className="font-mono text-xs border-slate-300">
                                👥 {dp.pax} Pax
                              </Badge>
                            )}
                          </div>

                          {dp.description && (
                            <p className="text-xs text-slate-600 bg-purple-50/50 p-2.5 rounded-lg border border-purple-100">
                              {dp.description}
                            </p>
                          )}

                          <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 pt-1">
                            <div>
                              <span className="text-slate-400">Periode Cadence:</span>{" "}
                              <strong className="text-slate-800">{dp.startDateDisplay} s/d {dp.endDateDisplay}</strong>
                            </div>
                            <div>
                              <span className="text-slate-400">Sasaran Peserta:</span>{" "}
                              <span className="text-slate-700 font-medium">{dp.targetAudience}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. SEKSI PELATIHAN DARI KATALOG */}
                {selectedAgenda.trainings.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-blue-800 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="h-4 w-4" />
                        Pelatihan / Training Terjadwal ({selectedAgenda.trainings.length})
                      </span>
                      <Badge className="bg-blue-100 text-blue-800 text-[10px]">
                        Katalog Training Resmi BC &amp; MTL
                      </Badge>
                    </h5>

                    <div className="space-y-2">
                      {selectedAgenda.trainings.map((trn) => (
                        <div
                          key={trn.id}
                          className="bg-white p-3.5 rounded-xl border border-blue-200/90 shadow-2xs space-y-2 hover:border-blue-400 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {trn.code && (
                                  <Badge variant="outline" className="font-mono text-[10px] text-slate-700">
                                    {trn.code}
                                  </Badge>
                                )}
                                <Badge className="bg-blue-600 text-white text-[10px]">
                                  {trn.stemType}
                                </Badge>
                                <Badge variant="outline" className="text-[10px] text-slate-600">
                                  {trn.trainingType}
                                </Badge>
                                <span className="font-bold text-sm text-slate-900">{trn.name}</span>
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5">
                                Lembaga / Vendor: <strong>{trn.vendorOrProvider}</strong>
                              </p>
                            </div>
                            {Boolean(trn.estimatedCost && trn.estimatedCost > 0) && (
                              <div className="text-right">
                                <span className="text-[10px] text-slate-400 block">Total Biaya</span>
                                <span className="font-bold text-xs text-emerald-700">
                                  Rp {trn.estimatedCost!.toLocaleString("id-ID")}
                                </span>
                              </div>
                            )}
                          </div>

                          {trn.description && (
                            <p className="text-xs text-slate-600 bg-blue-50/40 p-2.5 rounded-lg border border-blue-100">
                              {trn.description}
                            </p>
                          )}

                          <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 pt-1">
                            <div>
                              <span className="text-slate-400">Jadwal Sesi:</span>{" "}
                              <strong className="text-slate-800">{trn.startDateDisplay}</strong>
                            </div>
                            <div>
                              <span className="text-slate-400">Kode Budget / WBS:</span>{" "}
                              <span className="font-mono text-slate-800 font-bold">{trn.budgetCode}</span>
                            </div>
                            <div className="col-span-2">
                              <span className="text-slate-400">Target Karyawan:</span>{" "}
                              <span className="text-slate-700 font-medium">{trn.targetAudience}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-8 space-y-2 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <CalendarIcon className="h-8 w-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  Tidak Ada Jadwal Pelatihan atau Development Program
                </p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Pada tanggal {selectedDateIso ? formatIndoDate(selectedDateIso) : ""} tidak ada sesi yang dijadwalkan. Silakan klik tanggal lain yang memiliki penanda warna pada kalender.
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsDetailOpen(false)}
            >
              Tutup
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
