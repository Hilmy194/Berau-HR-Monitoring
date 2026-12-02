"use client";

import { useEffect, useState } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TrainingCatalogItem } from "@/lib/services/training-catalog.service";

interface TrainingCatalogItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem?: TrainingCatalogItem | null;
  onSaved: (item: TrainingCatalogItem, isNew: boolean) => void;
}

export function TrainingCatalogItemDialog({
  open,
  onOpenChange,
  editingItem = null,
  onSaved,
}: TrainingCatalogItemDialogProps) {
  const isEditing = Boolean(editingItem);
  const [saving, setSaving] = useState(false);

  const [id, setId] = useState("");
  const [entity, setEntity] = useState("BC");
  const [rawTitle, setRawTitle] = useState("");
  const [trainingTitle, setTrainingTitle] = useState("");
  const [category, setCategory] = useState("Sertifikasi");
  const [vendor, setVendor] = useState("");
  const [trainingType, setTrainingType] = useState("Public");
  const [tnaStatus, setTnaStatus] = useState("TNA");
  const [skill, setSkill] = useState("");
  const [stemType, setStemType] = useState<"STEM" | "Non-STEM">("STEM");

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setId(editingItem.id);
      setEntity(editingItem.entity || "BC");
      setRawTitle(editingItem.rawTitle || editingItem.trainingTitle);
      setTrainingTitle(editingItem.trainingTitle);
      setCategory(editingItem.category || "Training");
      setVendor(editingItem.vendor);
      setTrainingType(editingItem.trainingType || "Public");
      setTnaStatus(editingItem.tnaStatus || "TNA");
      setSkill(editingItem.skill || "");
      setStemType(editingItem.stemType || "STEM");
    } else {
      setId("");
      setEntity("BC");
      setRawTitle("");
      setTrainingTitle("");
      setCategory("Sertifikasi");
      setVendor("");
      setTrainingType("Public");
      setTnaStatus("TNA");
      setSkill("");
      setStemType("STEM");
    }
  }, [open, editingItem]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isEditing && !id.trim()) {
      toast.error("Kode ID wajib diisi (contoh: BC-042 atau MTL-077).");
      return;
    }
    if (!trainingTitle.trim()) {
      toast.error("Nama Kegiatan Standar wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...(!isEditing ? { id: id.trim() } : {}),
        entity: entity.trim(),
        rawTitle: rawTitle.trim() || trainingTitle.trim(),
        trainingTitle: trainingTitle.trim(),
        category: category.trim(),
        vendor: vendor.trim() || "Internal",
        trainingType,
        tnaStatus,
        ...(skill.trim() ? { skill: skill.trim() } : {}),
        stemType,
      };

      const url = isEditing
        ? `/api/learning/training-catalog/${encodeURIComponent(editingItem!.id)}`
        : "/api/learning/training-catalog";

      const res = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan item katalog.");
      }

      toast.success(
        isEditing
          ? `Item katalog ${editingItem!.id} berhasil diperbarui.`
          : `Item katalog ${json.item.id} berhasil ditambahkan.`
      );
      onSaved(json.item, !isEditing);
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan katalog.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            {isEditing ? <Pencil className="h-4 w-4 text-emerald-700" /> : <Plus className="h-4 w-4 text-emerald-700" />}
            {isEditing ? `Edit Item Katalog (${editingItem?.id})` : "Tambah Item Katalog Training"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Perubahan disimpan langsung ke tabel <code className="font-mono">training_catalog</code> di PostgreSQL.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Kode ID *</Label>
              <Input
                value={id}
                onChange={(e) => setId(e.target.value)}
                disabled={isEditing}
                placeholder="Misal: BC-042 / MTL-077"
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Entitas *</Label>
              <select
                value={entity}
                onChange={(e) => setEntity(e.target.value)}
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="BC">BC</option>
                <option value="MTL">MTL</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Nama Kegiatan Standar *</Label>
            <Input
              value={trainingTitle}
              onChange={(e) => setTrainingTitle(e.target.value)}
              placeholder="Nama program standar"
              className="h-8 text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Nama Kegiatan Asli</Label>
            <Input
              value={rawTitle}
              onChange={(e) => setRawTitle(e.target.value)}
              placeholder="Opsional (otomatis disamakan jika kosong)"
              className="h-8 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Kategori *</Label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="Sertifikasi">Sertifikasi</option>
                <option value="Semi Sertifikasi">Semi Sertifikasi</option>
                <option value="Non Sertifikasi">Non Sertifikasi</option>
                <option value="Training">Training</option>
                <option value="Seminar">Seminar</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Vendor *</Label>
              <Input
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="Nama vendor / lembaga"
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Moda *</Label>
              <select
                value={trainingType}
                onChange={(e) => setTrainingType(e.target.value)}
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="Public">Public</option>
                <option value="Inhouse">Inhouse</option>
                <option value="Outhouse">Outhouse</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Status TNA *</Label>
              <select
                value={tnaStatus}
                onChange={(e) => setTnaStatus(e.target.value)}
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="TNA">TNA</option>
                <option value="NON TNA">NON TNA</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">STEM *</Label>
              <select
                value={stemType}
                onChange={(e) => setStemType(e.target.value as "STEM" | "Non-STEM")}
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="STEM">STEM</option>
                <option value="Non-STEM">Non-STEM</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Bidang Kompetensi / Skill (Opsional)</Label>
            <Input
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              placeholder="Otomatis dideteksi jika dikosongkan"
              className="h-8 text-xs"
            />
          </div>

          <DialogFooter className="gap-2 pt-3 border-t">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              className="gap-1.5 font-semibold text-slate-950"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isEditing ? "Simpan Perubahan" : "Tambah ke Database"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
