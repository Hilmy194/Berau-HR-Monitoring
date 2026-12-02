"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TrainingCatalogItem } from "@/lib/services/training-catalog.service";

interface ImportPreviewResponse {
  success: boolean;
  dryRun: boolean;
  mode: "upsert" | "replace";
  fileName: string;
  detectedFormat: "xlsx" | "csv";
  sheetName: string | null;
  totalRowsRead: number;
  validRowsCount: number;
  insertedCount: number;
  updatedCount: number;
  deletedCount: number;
  duplicatesCollapsed: number;
  entityBreakdown: Record<string, number>;
  warnings: string[];
  errors: string[];
  previewRows: Array<{
    rowNumber: number;
    id: string;
    entity: string;
    rawTitle: string;
    trainingTitle: string;
    category: string;
    vendor: string;
    trainingType: string;
    tnaStatus: string;
    action: "INSERT" | "UPDATE";
  }>;
}

export function TrainingCatalogUploadDialog({
  onImported,
}: {
  onImported?: (latestCatalog: TrainingCatalogItem[]) => void;
}) {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [importMode, setImportMode] = useState<"upsert" | "replace">("upsert");
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);

  async function runImport(dryRun: boolean) {
    if (!uploadFile) {
      toast.error("Pilih 1 file Excel (.xlsx) atau CSV (.csv) terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("mode", importMode);
      formData.append("dryRun", dryRun ? "true" : "false");

      const res = await fetch("/api/learning/training-catalog/import", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memproses file Excel katalog.");
      }

      if (dryRun) {
        setPreview(json);
        toast.success(
          `Preview siap: ${json.validRowsCount} baris valid (${json.insertedCount} baru, ${json.updatedCount} update${json.deletedCount ? `, ${json.deletedCount} dihapus` : ""}).`
        );
      } else {
        const latestRes = await fetch("/api/learning/training-catalog");
        if (latestRes.ok) {
          const latestJson = await latestRes.json();
          if (Array.isArray(latestJson.catalog)) {
            onImported?.(latestJson.catalog);
          }
        }
        toast.success(
          `Berhasil menyimpan katalog ke PostgreSQL (${json.insertedCount} baru, ${json.updatedCount} diperbarui${json.deletedCount ? `, ${json.deletedCount} dihapus` : ""}).`
        );
        setUploadOpen(false);
        setUploadFile(null);
        setPreview(null);
      }
    } catch (err: any) {
      toast.error(err?.message || "Terjadi kesalahan saat memproses file.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={uploadOpen}
      onOpenChange={(open) => {
        setUploadOpen(open);
        if (!open) {
          setUploadFile(null);
          setPreview(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          className="h-8 text-xs gap-1.5 font-semibold text-slate-950"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload Excel (.xlsx / .csv)
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
            Import Katalog Training dari Excel (.xlsx / .csv)
          </DialogTitle>
          <DialogDescription className="text-xs">
            Unggah file Excel atau CSV untuk memasukkan/memperbarui data ke tabel{" "}
            <code className="font-mono">training_catalog</code> di PostgreSQL.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
            <p className="font-semibold text-slate-800">Format Kolom Excel yang Didukung:</p>
            <p className="font-mono text-[11px] text-slate-600 break-words">
              ID | Entitas | Nama Kegiatan Asli | Nama Kegiatan Standar | Kategori | Vendor | Inhouse/Public/Moda (Sumber) | TNA/Non TNA (Sumber)
            </p>
            <p className="text-[11px] text-slate-500">
              Opsional tambahan: <code className="font-mono">Skill</code>,{" "}
              <code className="font-mono">STEM</code>, <code className="font-mono">Biaya</code>,{" "}
              <code className="font-mono">Budget Code</code>,{" "}
              <code className="font-mono">Jadwal</code>.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="catalog-excel-file" className="text-xs font-semibold">
                Pilih File Excel (.xlsx) atau CSV (.csv)
              </Label>
              <Input
                id="catalog-excel-file"
                type="file"
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                onChange={(e) => {
                  setUploadFile(e.target.files?.[0] ?? null);
                  setPreview(null);
                }}
                className="text-xs cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Mode Simpan ke Database</Label>
              <Select
                value={importMode}
                onValueChange={(v) => {
                  setImportMode(v as "upsert" | "replace");
                  setPreview(null);
                }}
              >
                <SelectTrigger className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upsert">
                    Merge / Upsert per ID (Tambah baru &amp; update ID yang cocok)
                  </SelectItem>
                  <SelectItem value="replace">
                    Ganti Seluruh Katalog (Replace All sesuai isi file)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {preview && (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-emerald-950">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Hasil Preview ({preview.detectedFormat.toUpperCase()}
                  {preview.sheetName ? ` · Sheet "${preview.sheetName}"` : ""})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge className="bg-emerald-600 text-white">+{preview.insertedCount} Baru</Badge>
                  <Badge className="bg-blue-600 text-white">~{preview.updatedCount} Update</Badge>
                  {preview.deletedCount > 0 && (
                    <Badge className="bg-red-600 text-white">-{preview.deletedCount} Dihapus</Badge>
                  )}
                  {Object.entries(preview.entityBreakdown).map(([ent, cnt]) => (
                    <Badge key={ent} variant="outline" className="bg-white">
                      {ent}: {cnt}
                    </Badge>
                  ))}
                </div>
              </div>

              {(preview.warnings.length > 0 || preview.errors.length > 0) && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Catatan Validasi ({preview.warnings.length + preview.errors.length})
                  </div>
                  <ul className="list-disc pl-4 max-h-24 overflow-y-auto space-y-0.5">
                    {preview.errors.map((err, i) => (
                      <li key={`err-${i}`} className="text-red-700">
                        {err}
                      </li>
                    ))}
                    {preview.warnings.map((w, i) => (
                      <li key={`warn-${i}`}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="max-h-56 overflow-auto rounded-lg border bg-white">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead className="text-[11px]">Aksi</TableHead>
                      <TableHead className="text-[11px]">ID</TableHead>
                      <TableHead className="text-[11px]">Entitas</TableHead>
                      <TableHead className="text-[11px]">Nama Kegiatan Standar</TableHead>
                      <TableHead className="text-[11px]">Kategori</TableHead>
                      <TableHead className="text-[11px]">Vendor</TableHead>
                      <TableHead className="text-[11px]">Moda</TableHead>
                      <TableHead className="text-[11px]">TNA</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.previewRows.slice(0, 60).map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="py-1.5">
                          <Badge
                            variant="outline"
                            className={
                              row.action === "INSERT"
                                ? "border-emerald-300 bg-emerald-50 text-emerald-700 text-[10px]"
                                : "border-blue-300 bg-blue-50 text-blue-700 text-[10px]"
                            }
                          >
                            {row.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-1.5 font-mono text-[11px]">{row.id}</TableCell>
                        <TableCell className="py-1.5 text-[11px]">{row.entity}</TableCell>
                        <TableCell className="py-1.5 text-[11px] font-medium">
                          {row.trainingTitle}
                        </TableCell>
                        <TableCell className="py-1.5 text-[11px]">{row.category}</TableCell>
                        <TableCell className="py-1.5 text-[11px]">{row.vendor}</TableCell>
                        <TableCell className="py-1.5 text-[11px]">{row.trainingType}</TableCell>
                        <TableCell className="py-1.5 text-[11px]">{row.tnaStatus}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {preview.previewRows.length > 60 && (
                <p className="text-[11px] text-slate-500">
                  Menampilkan 60 dari {preview.previewRows.length} baris preview.
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 pt-3 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={() => setUploadOpen(false)}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => runImport(true)}
            disabled={!uploadFile || submitting}
            className="gap-1.5"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Preview Excel
          </Button>
          <Button
            type="button"
            onClick={() => runImport(false)}
            disabled={!uploadFile || submitting}
            className="gap-1.5 font-semibold text-slate-950"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            Simpan ke Database
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
