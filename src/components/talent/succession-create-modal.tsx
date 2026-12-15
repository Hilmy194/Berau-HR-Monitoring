"use client";

import { useState, useRef, useEffect } from "react";
import { Plus, Loader2, UserCheck, ShieldCheck, Briefcase, ChevronDown, Check, Sparkles, RefreshCw, Clock, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type {
  ReadinessLevel,
  SuccessionSource,
  SuccessionTarget,
  SuccessorCandidate,
} from "@/lib/services/succession.service";

export interface SuccessionEmployeeOption {
  name: string;
  nik?: string;
  currentPosition?: string;
  golongan?: string;
  department?: string;
  division?: string;
}

export interface EditingSuccessorItem {
  candidateId?: string;
  targetId: string;
  targetIncumbentName: string;
  targetPositionTitle: string;
  targetGolongan?: string;
  targetDivision: string;
  candidate: SuccessorCandidate;
}

interface SuccessionCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  knownTargets: SuccessionTarget[];
  availableEmployees?: SuccessionEmployeeOption[];
  managerEmployees?: SuccessionEmployeeOption[];
  divisions?: string[];
  positions?: string[];
  golongans?: string[];
  editingItem?: EditingSuccessorItem | null;
  onSuccess?: (updatedPayload?: any, options?: { keepOpen?: boolean }) => void;
}

// Komponen Dropdown Kotak Kecil (Web-based, bukan popup native Mac/Safari yang melayang ke atas)
interface OptionItem {
  value: string;
  label: string;
  header?: boolean;
}

function CompactSelect({
  value,
  onChange,
  options,
  placeholder = "-- Pilih --",
  searchPlaceholder = "Cari...",
  className,
}: {
  value: string;
  onChange: (val: string) => void;
  options: OptionItem[];
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      setSearch("");
      const timer = setTimeout(() => searchInputRef.current?.focus(), 0);
      return () => {
        clearTimeout(timer);
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [open]);

  const query = search.trim().toLowerCase();
  const filteredOptions = (() => {
    if (!query) return options;
    const result: OptionItem[] = [];
    let pendingHeader: OptionItem | null = null;
    for (const opt of options) {
      if (opt.header) {
        pendingHeader = opt;
        continue;
      }
      if (!opt.value) continue;
      if (opt.label.toLowerCase().includes(query)) {
        if (pendingHeader) {
          result.push(pendingHeader);
          pendingHeader = null;
        }
        result.push(opt);
      }
    }
    return result;
  })();

  const selected = options.find((o) => !o.header && o.value === value);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "flex h-8 w-full items-center justify-between rounded border border-slate-300 bg-white px-2.5 text-xs text-slate-800 text-left transition-colors focus:outline-none focus:ring-1 focus:ring-indigo-600",
          className
        )}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0 ml-1" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-md border border-slate-300 bg-white shadow-lg text-xs overflow-hidden">
          <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-50/70 px-2 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
              }}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Hapus pencarian"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="max-h-48 overflow-y-auto py-1">
            {filteredOptions.length === 0 ? (
              <div className="px-2.5 py-3 text-center text-slate-400">
                Tidak ada hasil cocok
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                if (opt.header) {
                  return (
                    <div
                      key={idx}
                      className="bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 sticky top-0"
                    >
                      {opt.label}
                    </div>
                  );
                }
                const isSelected = opt.value === value;
                return (
                  <div
                    key={idx}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "cursor-pointer px-2.5 py-1.5 hover:bg-slate-100 text-slate-800 truncate flex items-center justify-between",
                      isSelected ? "bg-indigo-50 text-indigo-900 font-semibold" : ""
                    )}
                    title={opt.label}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0 ml-1" />}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function SuccessionCreateModal({
  isOpen,
  onClose,
  knownTargets = [],
  availableEmployees = [],
  managerEmployees = [],
  divisions = [],
  positions = [],
  golongans = [],
  editingItem = null,
  onSuccess,
}: SuccessionCreateModalProps) {
  const isEditing = Boolean(editingItem);

  // Section 1: Incumbent & Posisi Target
  const [incumbentChoice, setIncumbentChoice] = useState("");
  const [incumbentName, setIncumbentName] = useState("");
  const [incumbentNik, setIncumbentNik] = useState("");
  const [positionTitle, setPositionTitle] = useState("");
  const [targetGolongan, setTargetGolongan] = useState("6A");
  const [targetDivision, setTargetDivision] = useState("");

  // Section 2: Suksesor
  const [selectedSuccessor, setSelectedSuccessor] = useState("");
  const [successorName, setSuccessorName] = useState("");
  const [successorNik, setSuccessorNik] = useState("");
  const [currentPosition, setCurrentPosition] = useState("");
  const [successorGolongan, setSuccessorGolongan] = useState("5B");
  const [department, setDepartment] = useState("");

  // Section 3: Evaluasi
  const [readiness, setReadiness] = useState<ReadinessLevel>("READY_LATER");
  const [source, setSource] = useState<SuccessionSource>("INTERNAL_SUBDIV");
  const [priorityOrder, setPriorityOrder] = useState<number>(1);
  const [aiScore, setAiScore] = useState<number | undefined>(undefined);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [reEvaluating, setReEvaluating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setIncumbentChoice(`TARGET:${editingItem.targetId}`);
      setIncumbentName(editingItem.targetIncumbentName);
      const matchedKnownTarget = knownTargets.find((t) => t.id === editingItem.targetId);
      setIncumbentNik(matchedKnownTarget?.incumbentNik || "");
      setPositionTitle(editingItem.targetPositionTitle);
      setTargetGolongan(editingItem.targetGolongan || "6A");
      setTargetDivision(editingItem.targetDivision || "");

      const c = editingItem.candidate;
      setSelectedSuccessor(c.nik || c.name);
      setSuccessorName(c.name);
      setSuccessorNik(c.nik || "");
      setCurrentPosition(c.currentPosition || "");
      setSuccessorGolongan(c.golongan || "5B");
      setDepartment(c.department || "");
      setReadiness(c.readiness);
      setSource(c.source);
      setPriorityOrder(c.priorityOrder ?? 1);
      setAiScore(c.aiScore);
      setNotes(c.notes || "");
    } else {
      setIncumbentChoice("");
      setIncumbentName("");
      setIncumbentNik("");
      setPositionTitle("");
      setTargetGolongan("6A");
      setTargetDivision("");
      setSelectedSuccessor("");
      setSuccessorName("");
      setSuccessorNik("");
      setCurrentPosition("");
      setSuccessorGolongan("5B");
      setDepartment("");
      setReadiness("READY_LATER");
      setSource("INTERNAL_SUBDIV");
      setPriorityOrder(1);
      setAiScore(undefined);
      setNotes("");
    }
  }, [isOpen, editingItem]);

  // Opsi Incumbent
  const incumbentOptions: OptionItem[] = [
    { value: "", label: "-- Pilih Incumbent Posisi Kunci --" },
    ...(knownTargets.length > 0
      ? [
          { value: "HDR_TARGETS", label: "Posisi Kunci di Pipeline Saat Ini", header: true },
          ...knownTargets.map((t) => ({
            value: `TARGET:${t.id}`,
            label: `${t.incumbentName} — ${t.positionTitle} (${t.golongan})`,
          })),
        ]
      : []),
    ...(managerEmployees.length > 0
      ? [
          { value: "HDR_MANAGERS", label: `Pejabat Manager ke Atas (${managerEmployees.length})`, header: true },
          ...managerEmployees.map((m) => {
            const key = m.nik || m.name;
            return {
              value: key,
              label: `${m.name} — ${m.currentPosition || "Manager"} (${m.golongan || "-"})`,
            };
          }),
        ]
      : []),
  ];

  // Opsi Suksesor
  const successorOptions: OptionItem[] = [
    { value: "", label: "-- Pilih Calon Suksesor dari Database --" },
    ...availableEmployees.map((emp) => {
      const key = emp.nik || emp.name;
      return {
        value: key,
        label: `${emp.name} — ${emp.currentPosition || "Staff"} (${emp.golongan || "-"})`,
      };
    }),
  ];

  // Opsi Jabatan
  const positionOptions: OptionItem[] = [
    { value: "", label: "-- Pilih Jabatan --" },
    ...positions.map((p) => ({ value: p, label: p })),
  ];

  // Opsi Golongan
  const standardGolongans = ["6A", "6B", "5C", "5B", "5A", "6C", "6D", "7", "7A"];
  const allGolongans = [
    ...standardGolongans,
    ...golongans.filter((g) => !standardGolongans.includes(g)),
  ];
  const golonganOptions: OptionItem[] = allGolongans.map((g) => ({ value: g, label: g }));

  // Opsi Divisi
  const divisionOptions: OptionItem[] = [
    { value: "", label: "-- Pilih Divisi / Departemen --" },
    ...divisions.map((d) => ({ value: d, label: d })),
  ];

  function handleIncumbentSelect(val: string) {
    setIncumbentChoice(val);
    if (!val) {
      setIncumbentName("");
      setIncumbentNik("");
      setPositionTitle("");
      setTargetGolongan("6A");
      setTargetDivision("");
      return;
    }

    if (val.startsWith("TARGET:")) {
      const targetId = val.replace("TARGET:", "");
      const foundTarget = knownTargets.find((t) => t.id === targetId);
      if (foundTarget) {
        setIncumbentName(foundTarget.incumbentName);
        setIncumbentNik(foundTarget.incumbentNik || "");
        setPositionTitle(foundTarget.positionTitle);
        setTargetGolongan(foundTarget.golongan || "6A");
        setTargetDivision(foundTarget.division || "");
        return;
      }
    }

    const foundManager = managerEmployees.find(
      (m) => (m.nik && m.nik === val) || m.name === val
    );
    if (foundManager) {
      setIncumbentName(foundManager.name);
      setIncumbentNik(foundManager.nik || "");
      setPositionTitle(foundManager.currentPosition || "");
      setTargetGolongan(foundManager.golongan || "6A");
      setTargetDivision(foundManager.division || foundManager.department || "");
    }
  }

  function handleSuccessorSelect(val: string) {
    setSelectedSuccessor(val);
    if (!val) {
      setSuccessorName("");
      setSuccessorNik("");
      setCurrentPosition("");
      setSuccessorGolongan("5B");
      setDepartment("");
      return;
    }

    const found = availableEmployees.find(
      (e) => (e.nik && e.nik === val) || e.name === val
    );
    if (found) {
      setSuccessorName(found.name);
      setSuccessorNik(found.nik || "");
      setCurrentPosition(found.currentPosition || "");
      setSuccessorGolongan(found.golongan || "5B");
      setDepartment(found.department || found.division || "");
    }
  }

  async function handleReEvaluateAi() {
    if (!editingItem) return;
    setReEvaluating(true);
    try {
      const res = await fetch("/api/talent/succession", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RE_EVALUATE_AI",
          candidateId: editingItem.candidateId ?? editingItem.candidate.id,
          targetId: editingItem.targetId,
          successorName: successorName.trim() || editingItem.candidate.name,
          targetPositionTitle: positionTitle.trim() || editingItem.targetPositionTitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengevaluasi kesiapan via AI");
      }
      if (data.aiReadiness) {
        setReadiness(data.aiReadiness as ReadinessLevel);
      }
      if (typeof data.aiPriorityOrder === "number") {
        setPriorityOrder(data.aiPriorityOrder);
      }
      if (typeof data.aiScore === "number") {
        setAiScore(data.aiScore);
      }
      toast.success(data.message || "Kesiapan & prioritas kandidat berhasil dievaluasi ulang by AI.");
      if (onSuccess) onSuccess(data, { keepOpen: true });
    } catch (err: any) {
      toast.error(err.message || "Gagal mengevaluasi ulang via AI.");
    } finally {
      setReEvaluating(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!incumbentName.trim()) {
      toast.error("Pilih Incumbent Posisi Kunci.");
      return;
    }
    if (!positionTitle.trim()) {
      toast.error("Pilih Jabatan Target.");
      return;
    }
    if (!successorName.trim()) {
      toast.error("Pilih Calon Suksesor.");
      return;
    }

    const targetOrSuccessorChanged =
      Boolean(isEditing && editingItem) &&
      (positionTitle.trim().toLowerCase() !== editingItem!.targetPositionTitle.trim().toLowerCase() ||
        successorName.trim().toLowerCase() !== editingItem!.candidate.name.trim().toLowerCase());

    setLoading(true);
    try {
      const payload = {
        ...(isEditing && editingItem
          ? {
              candidateId: editingItem.candidateId ?? editingItem.candidate.id,
              targetId: editingItem.targetId,
              originalSuccessorName: editingItem.candidate.name,
              reEvaluateAi: targetOrSuccessorChanged,
            }
          : {}),
        targetIncumbentName: incumbentName.trim(),
        targetIncumbentNik: incumbentNik.trim() || undefined,
        targetPositionTitle: positionTitle.trim(),
        targetGolongan: targetGolongan.trim() || "6A",
        targetDivision: targetDivision.trim(),
        targetDirectorate: "OPERATION & HSE DIRECTORATE",
        successorName: successorName.trim(),
        successorNik: successorNik.trim() || undefined,
        currentPosition: currentPosition.trim() || "Specialist",
        golongan: successorGolongan.trim() || "5B",
        department: department.trim() || undefined,
        source,
        notes: notes.trim() || undefined,
      };

      const res = await fetch("/api/talent/succession", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan data");
      }

      toast.success(
        data.message ||
          (isEditing
            ? `Data suksesor ${successorName} berhasil diperbarui!`
            : `Suksesor ${successorName} berhasil ditambahkan!`)
      );
      onClose();
      if (onSuccess) onSuccess(data);
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl p-5">
        <DialogHeader className="border-b pb-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-100 text-purple-700 font-bold shrink-0">
              <UserCheck className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle className="text-sm font-bold text-slate-900">
                {isEditing ? "Edit Data Kandidat Suksesor" : "Tambah Kandidat Suksesor"}
              </DialogTitle>
              <DialogDescription className="text-[11px] text-slate-500">
                {isEditing
                  ? "Perbarui informasi kandidat suksesor, prioritas, atau posisi target. Status kesiapan dinilai otomatis oleh AI."
                  : "Pilih posisi kunci incumbent dan calon suksesor dari database; kesiapan Ready Now / Ready Later dinilai otomatis oleh AI."}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 pt-2 text-xs">
          {/* ========================================================================= */}
          {/* 1. INCUMBENT POSISI KUNCI                                                 */}
          {/* ========================================================================= */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <p className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5 uppercase">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
              1. Incumbent Posisi Kunci (Level Manager ke Atas)
            </p>

            <div className="space-y-1">
              <Label className="text-[11px] text-slate-600">Pilih Incumbent *</Label>
              <CompactSelect
                value={incumbentChoice}
                onChange={handleIncumbentSelect}
                options={incumbentOptions}
                placeholder="-- Pilih Incumbent Posisi Kunci --"
              />
            </div>

            <div className="grid gap-2 grid-cols-1 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-[11px] text-slate-600">Jabatan Target *</Label>
                <CompactSelect
                  value={positionTitle}
                  onChange={setPositionTitle}
                  options={positionOptions}
                  placeholder="-- Pilih Jabatan Target --"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] text-slate-600">Golongan *</Label>
                <CompactSelect
                  value={targetGolongan}
                  onChange={setTargetGolongan}
                  options={golonganOptions}
                  placeholder="-- Golongan --"
                />
              </div>

              <div className="space-y-1 sm:col-span-3">
                <Label className="text-[11px] text-slate-600">Divisi / Unit Kerja *</Label>
                <CompactSelect
                  value={targetDivision}
                  onChange={setTargetDivision}
                  options={divisionOptions}
                  placeholder="-- Pilih Divisi / Unit Kerja --"
                />
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* 2. CALON SUKSESOR                                                         */}
          {/* ========================================================================= */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <p className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5 uppercase">
              <UserCheck className="h-3.5 w-3.5 text-purple-600" />
              2. Calon Suksesor yang Dinominasikan
            </p>

            <div className="space-y-1">
              <Label className="text-[11px] text-slate-600">Pilih Calon Suksesor dari Database *</Label>
              <CompactSelect
                value={selectedSuccessor}
                onChange={handleSuccessorSelect}
                options={successorOptions}
                placeholder="-- Pilih Calon Suksesor dari Database --"
              />
            </div>

            <div className="grid gap-2 grid-cols-1 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-[11px] text-slate-600">Jabatan Calon</Label>
                <CompactSelect
                  value={currentPosition}
                  onChange={setCurrentPosition}
                  options={positionOptions}
                  placeholder="-- Pilih Jabatan --"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] text-slate-600">Golongan Calon</Label>
                <CompactSelect
                  value={successorGolongan}
                  onChange={setSuccessorGolongan}
                  options={golonganOptions}
                  placeholder="-- Golongan --"
                />
              </div>

              <div className="space-y-1 sm:col-span-3">
                <Label className="text-[11px] text-slate-600">Departemen / Divisi Calon</Label>
                <CompactSelect
                  value={department}
                  onChange={setDepartment}
                  options={divisionOptions}
                  placeholder="-- Pilih Dept / Divisi --"
                />
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* 3. EVALUASI KESIAPAN                                                      */}
          {/* ========================================================================= */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <p className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5 uppercase">
              <Briefcase className="h-3.5 w-3.5 text-emerald-600" />
              3. Evaluasi Kesiapan & Prioritas
            </p>

            <div className="grid gap-2 grid-cols-1 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-[11px] text-slate-600 flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-purple-600" />
                  Kesiapan &amp; Urutan Prioritas (Otomatis by AI — Tanpa Input Manual)
                </Label>
                {isEditing ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-purple-200 bg-purple-50/70 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {readiness === "READY_NOW" ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                          Ready Now
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                          <Clock className="h-3 w-3 text-amber-700" />
                          Ready Later
                        </span>
                      )}
                      <span className="inline-flex items-center rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                        Prioritas #{priorityOrder}
                      </span>
                      {typeof aiScore === "number" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-purple-800">
                          <Sparkles className="h-2.5 w-2.5 text-purple-600" />
                          Skor AI: {aiScore}/100
                        </span>
                      )}
                      <span className="text-[11px] text-slate-600">
                        Dihitung AI (4 pilar evidence)
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={reEvaluating || loading}
                      onClick={handleReEvaluateAi}
                      className="h-7 px-2.5 text-[11px] gap-1 border-purple-300 text-purple-800 bg-white hover:bg-purple-100"
                    >
                      {reEvaluating ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      <span>{reEvaluating ? "Mengevaluasi..." : "Evaluasi Ulang AI"}</span>
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-md border border-purple-200 bg-purple-50/70 px-3 py-2 text-[11px] text-purple-950">
                    <Sparkles className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                    <span>
                      Saat disimpan, AI langsung mengevaluasi <strong>seluruh kandidat dalam incumbent ini</strong>: menghitung <strong>Skor AI</strong>, menetapkan <strong>Ready Now / Ready Later</strong>, mengurutkan <strong>Prioritas (#1..N)</strong>, dan men-generate <strong>IDP Suksesi</strong>.
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-1 sm:col-span-2">
                <Label className="text-[11px] text-slate-600">Sumber *</Label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as SuccessionSource)}
                  className="w-full h-8 rounded border border-slate-300 bg-white px-2 text-xs text-slate-800"
                >
                  <option value="INTERNAL_SUBDIV">Internal Dept</option>
                  <option value="OUTSIDE_ORGANIZATION">Lintas Divisi / Unit</option>
                  <option value="GENERAL">Umum / Lintas Fungsi</option>
                </select>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <Label className="text-[11px] text-slate-600">Catatan Khusus (Opsional)</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan kesiapan / pertimbangan rotasi..."
                  rows={2}
                  className="text-xs bg-white py-1.5"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
              className="h-8 text-xs"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="h-8 text-xs bg-purple-600 hover:bg-purple-700 text-white font-bold gap-1 px-3.5"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{isEditing ? "Menyimpan..." : "Mengevaluasi AI Pool & Menyimpan..."}</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isEditing ? "Simpan Perubahan" : "Simpan Suksesor"}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
