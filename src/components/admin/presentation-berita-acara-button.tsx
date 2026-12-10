"use client";

import { useState, type FormEvent } from "react";
import { Download, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ratingValueToLabel } from "@/lib/panelist-coaching-criteria";
import type { PresentationSessionDetail } from "@/lib/services/panelist-presentation.service";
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

async function loadImageWithAspect(
  src: string
): Promise<{ dataUrl: string; aspect: number } | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const aspect = await new Promise<number>((resolve) => {
      const img = new Image();
      img.onload = () =>
        resolve(
          img.naturalWidth && img.naturalHeight
            ? img.naturalWidth / img.naturalHeight
            : 1
        );
      img.onerror = () => resolve(1);
      img.src = dataUrl;
    });
    return { dataUrl, aspect };
  } catch {
    return null;
  }
}

export function PresentationBeritaAcaraButton({
  sessionId,
  initialDetail,
  compact = false,
  label,
}: {
  sessionId: string;
  initialDetail?: PresentationSessionDetail;
  compact?: boolean;
  label?: string;
}) {
  const [generating, setGenerating] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [panelistRepName, setPanelistRepName] = useState(
    () => initialDetail?.evaluations[0]?.panelistName || ""
  );

  const openConfirmDialog = () => {
    setPanelistRepName(
      (prev) => prev.trim() || initialDetail?.evaluations[0]?.panelistName || ""
    );
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = panelistRepName.trim();
    if (!cleaned) {
      toast.error("Nama Perwakilan Panelis wajib diisi.");
      return;
    }
    setConfirmOpen(false);
    void handleDownload(cleaned);
  };

  const handleDownload = async (confirmedRepName: string) => {
    setGenerating(true);
    try {
      let detail = initialDetail;
      if (!detail) {
        const res = await fetch(
          `/api/presentation/sessions/${encodeURIComponent(sessionId)}`,
          { cache: "no-store" }
        );
        const json = await res.json();
        if (!res.ok || !json.detail) {
          throw new Error(json.error || "Gagal mengambil data berita acara.");
        }
        detail = json.detail as PresentationSessionDetail;
      }

      const [{ jsPDF }, berauLogo, harmoniLogo] = await Promise.all([
        import("jspdf"),
        loadImageWithAspect("/BERAU-LOGO.png"),
        loadImageWithAspect("/harmoni-logo-with-script-fit.png"),
      ]);

      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 15;
      const contentWidth = pageWidth - margin * 2;
      const bottomLimit = pageHeight - 18;
      let y = 18;

      const clean = (raw?: string | null) =>
        (raw || "-")
          .replace(/[\u2018\u2019]/g, "'")
          .replace(/[\u201C\u201D]/g, '"')
          .replace(/[\u2013\u2014]/g, "-")
          .replace(/•/g, "-")
          .replace(/[^\x20-\x7E\n]/g, "")
          .trim();

      const splitMultiline = (raw: string, maxW: number): string[] => {
        const paragraphs = clean(raw)
          .split(/\n+/)
          .map((p) => p.trim())
          .filter(Boolean);
        if (paragraphs.length === 0) return ["-"];
        return paragraphs.flatMap((p) => doc.splitTextToSize(p, maxW) as string[]);
      };

      const ensureSpace = (needed: number) => {
        if (y + needed > bottomLimit) {
          doc.addPage();
          y = 20;
        }
      };

      const drawSection = (title: string) => {
        ensureSpace(14);
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(203, 213, 225);
        doc.rect(margin, y, contentWidth, 7.2, "FD");
        doc.setFillColor(16, 185, 129);
        doc.rect(margin, y, 2.5, 7.2, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.8);
        doc.setTextColor(15, 23, 42);
        doc.text(clean(title).toUpperCase(), margin + 5, y + 4.9);
        y += 9.5;
      };

      const drawKeyValueGrid = (
        rows: Array<{ label: string; value: string }>,
        cols = 2
      ) => {
        const colW = contentWidth / cols;
        for (let i = 0; i < rows.length; i += cols) {
          const slice = rows.slice(i, i + cols);
          const prepared = slice.map((item) => {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.4);
            const lines = splitMultiline(item.value, colW - 6.5);
            return { ...item, lines };
          });
          const maxLines = Math.max(...prepared.map((p) => p.lines.length), 1);
          const rowH = Math.max(12, 7.2 + maxLines * 4.1 + 2);
          ensureSpace(rowH + 1);

          prepared.forEach((cell, idx) => {
            const x = margin + idx * colW;
            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(226, 232, 240);
            doc.rect(x, y, colW, rowH, "FD");
            doc.setFont("helvetica", "bold");
            doc.setFontSize(6.8);
            doc.setTextColor(100, 116, 139);
            doc.text(clean(cell.label).toUpperCase(), x + 3.2, y + 4.2);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.4);
            doc.setTextColor(15, 23, 42);
            doc.text(cell.lines, x + 3.2, y + 8.5, { lineHeightFactor: 1.24 });
          });
          y += rowH;
        }
        y += 4;
      };

      // ================= PAGE 1 CORPORATE LETTERHEAD =================
      doc.setFillColor(16, 185, 129);
      doc.rect(0, 0, pageWidth, 2.8, "F");

      if (berauLogo) {
        const h = 13.5;
        doc.addImage(berauLogo.dataUrl, "PNG", margin, 7, h * berauLogo.aspect, h);
      } else {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(15, 23, 42);
        doc.text("PT BERAU COAL", margin, 15);
      }

      if (harmoniLogo) {
        const h = 11.5;
        const w = h * harmoniLogo.aspect;
        doc.addImage(harmoniLogo.dataUrl, "PNG", pageWidth - margin - w, 7.5, w, h);
      }

      y = 26.5;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13.5);
      doc.setTextColor(15, 23, 42);
      doc.text("BERITA ACARA PENILAIAN PRESENTASI KARYAWAN", pageWidth / 2, y, {
        align: "center",
      });
      y += 4.8;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.1);
      doc.setTextColor(100, 116, 139);
      doc.text(
        "HUMAN RESOURCES INFORMATION SYSTEM (HARMONI) - PT BERAU COAL",
        pageWidth / 2,
        y,
        { align: "center" }
      );
      y += 3.5;
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.7);
      doc.line(margin, y, pageWidth - margin, y);
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(0.3);
      doc.line(margin, y + 1.2, pageWidth - margin, y + 1.2);
      doc.setLineWidth(0.2);
      y += 6.5;

      // Pembuka Berita Acara
      const decision =
        detail.finalResult || detail.majorityConclusion || "Belum Diputuskan";
      const introText = `Pada tanggal ${detail.presentationDate}${detail.presentationTime ? ` pukul ${detail.presentationTime}` : ""}${detail.location ? ` bertempat di ${detail.location}` : ""}, telah dilaksanakan sesi Presentasi ${detail.presentationType} atas nama karyawan berikut sebagai dasar evaluasi dan penetapan keputusan HR:`;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.8);
      doc.setTextColor(30, 41, 59);
      const introLines = doc.splitTextToSize(clean(introText), contentWidth) as string[];
      doc.text(introLines, margin, y, { lineHeightFactor: 1.32 });
      y += introLines.length * 4.3 + 4.5;

      // 1. Data Peserta & Keputusan Akhir
      drawSection("1. Identitas Peserta & Keputusan Akhir");
      drawKeyValueGrid(
        [
          { label: "Nama Peserta", value: detail.participantName },
          { label: "NPK / NIK", value: detail.participantNik || "-" },
          { label: "Departemen", value: detail.participantDept },
          { label: "Jenis Presentasi", value: detail.presentationType },
          {
            label: "Jadwal & Lokasi",
            value: `${detail.presentationDate}${detail.presentationTime ? ` (${detail.presentationTime})` : ""}${detail.location ? ` - ${detail.location}` : ""}`,
          },
          {
            label: "Rata-rata Keseluruhan",
            value: `${detail.overallAverage.toFixed(2)} / 4.00 (${detail.ratingLabel})`,
          },
        ],
        2
      );
      drawKeyValueGrid(
        [
          ...(detail.title
            ? [{ label: "Topik / Judul Presentasi", value: detail.title }]
            : []),
          { label: "Hasil Keputusan Akhir", value: decision },
        ],
        detail.title ? 2 : 1
      );

      // 2. Tabel Rekapitulasi Nilai 5 Kategori
      drawSection("2. Rekapitulasi Nilai Per Kategori (Skala 1.00 - 4.00)");
      ensureSpace(14);
      doc.setFillColor(15, 23, 42);
      doc.rect(margin, y, contentWidth, 6.8, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.4);
      doc.setTextColor(255, 255, 255);
      doc.text("NO", margin + 3.5, y + 4.6);
      doc.text("KATEGORI PENILAIAN", margin + 13, y + 4.6);
      doc.text("RATA-RATA", margin + contentWidth - 46, y + 4.6);
      doc.text("PREDIKAT", margin + contentWidth - 22, y + 4.6);
      y += 6.8;

      detail.dimensionAverages.forEach((dim, idx) => {
        const catLines = doc.splitTextToSize(
          clean(dim.title),
          contentWidth - 65
        ) as string[];
        const rowH = Math.max(7, catLines.length * 4 + 2.8);
        ensureSpace(rowH);

        doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
        doc.setDrawColor(226, 232, 240);
        doc.rect(margin, y, contentWidth, rowH, "FD");

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(String(idx + 1), margin + 4.2, y + 4.6);

        doc.setTextColor(15, 23, 42);
        doc.text(catLines, margin + 13, y + 4.6, { lineHeightFactor: 1.2 });

        doc.setFont("helvetica", "bold");
        doc.text(`${dim.average.toFixed(2)} / 4.00`, margin + contentWidth - 46, y + 4.6);

        doc.setFont("helvetica", "normal");
        doc.setTextColor(51, 65, 85);
        doc.text(
          dim.average > 0 ? ratingValueToLabel(dim.average) : "-",
          margin + contentWidth - 22,
          y + 4.6
        );
        y += rowH;
      });
      y += 5;

      // 3. Tabel Daftar Panelis Penilai
      drawSection(
        `3. Daftar Panelis Penilai (${detail.submittedCount} / ${detail.assignedCount || detail.submittedCount})`
      );
      if (detail.evaluations.length > 0) {
        ensureSpace(14);
        doc.setFillColor(15, 23, 42);
        doc.rect(margin, y, contentWidth, 6.8, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.4);
        doc.setTextColor(255, 255, 255);
        doc.text("NO", margin + 3.5, y + 4.6);
        doc.text("NAMA PANELIS", margin + 13, y + 4.6);
        doc.text("SKOR", margin + contentWidth - 78, y + 4.6);
        doc.text("REKOMENDASI", margin + contentWidth - 56, y + 4.6);
        y += 6.8;

        detail.evaluations.forEach((ev, idx) => {
          const rowH = 7.2;
          ensureSpace(rowH);
          doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
          doc.setDrawColor(226, 232, 240);
          doc.rect(margin, y, contentWidth, rowH, "FD");

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(100, 116, 139);
          doc.text(String(idx + 1), margin + 4.2, y + 4.8);

          doc.setFont("helvetica", "bold");
          doc.setTextColor(15, 23, 42);
          doc.text(clean(ev.panelistName).slice(0, 38), margin + 13, y + 4.8);

          doc.setFont("helvetica", "bold");
          doc.text(`${ev.averageScore.toFixed(2)} / 4.00`, margin + contentWidth - 78, y + 4.8);

          doc.setFont("helvetica", "normal");
          doc.setTextColor(51, 65, 85);
          doc.text(clean(ev.conclusion).slice(0, 34), margin + contentWidth - 56, y + 4.8);
          y += rowH;
        });
        y += 5;
      } else {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8.2);
        doc.setTextColor(148, 163, 184);
        doc.text("Belum ada penilaian panelis yang masuk.", margin + 2, y);
        y += 7;
      }

      // 4. Ringkasan Analisis AI (jika tersedia)
      if (detail.aiSummary) {
        drawSection("4. Ringkasan Analisis AI & Tindak Lanjut");
        const notesCat = detail.aiSummary.categorySummaries.find(
          (c) => c.id === "__notes__"
        );
        drawKeyValueGrid(
          [
            {
              label: "Kekuatan Utama (Inti Skill)",
              value: detail.aiSummary.strengthsSummary,
            },
            {
              label: "Area Pengembangan (Inti Skill)",
              value: detail.aiSummary.weaknessSummary,
            },
          ],
          2
        );
        if (notesCat) {
          drawKeyValueGrid(
            [
              {
                label: "Kesimpulan Catatan Tambahan Panelis",
                value: notesCat.summary,
              },
            ],
            1
          );
        }
        drawKeyValueGrid(
          [
            {
              label: "Summary Akhir AI & Rekomendasi Tindak Lanjut",
              value: detail.aiSummary.overallSummary,
            },
          ],
          1
        );
      }

      // 5. Pengesahan / Tanda Tangan
      ensureSpace(40);
      y += 4;
      const printedDate = new Date().toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);
      doc.text(`Berau, ${printedDate}`, pageWidth - margin, y, { align: "right" });
      y += 6;

      const sigW = contentWidth / 2;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.3);
      doc.text("Mengetahui / Penyelenggara HR,", margin + sigW * 0.5, y, {
        align: "center",
      });
      doc.text("Perwakilan Panelis,", margin + sigW * 1.5, y, {
        align: "center",
      });
      y += 18;
      doc.setDrawColor(148, 163, 184);
      doc.line(margin + 12, y, margin + sigW - 12, y);
      doc.line(margin + sigW + 12, y, pageWidth - margin - 12, y);
      y += 4.2;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.8);
      doc.setTextColor(100, 116, 139);
      doc.text("Human Resources - PT Berau Coal", margin + sigW * 0.5, y, {
        align: "center",
      });
      doc.text(
        clean(
          confirmedRepName ||
            detail.evaluations[0]?.panelistName ||
            "Perwakilan Panelis"
        ),
        margin + sigW * 1.5,
        y,
        { align: "center" }
      );

      // Running header (page 2+) and footer on every page
      const pageCount = doc.getNumberOfPages();
      for (let p = 1; p <= pageCount; p++) {
        doc.setPage(p);
        if (p > 1) {
          doc.setFillColor(16, 185, 129);
          doc.rect(0, 0, pageWidth, 1.8, "F");
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.8);
          doc.setTextColor(15, 23, 42);
          doc.text(
            `BERITA ACARA PRESENTASI - ${clean(detail.participantName)}`,
            margin,
            9.5
          );
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.3);
          doc.setTextColor(100, 116, 139);
          doc.text("PT BERAU COAL | HARMONI", pageWidth - margin, 9.5, {
            align: "right",
          });
          doc.setDrawColor(203, 213, 225);
          doc.line(margin, 12, pageWidth - margin, 12);
        }
        doc.setDrawColor(203, 213, 225);
        doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.2);
        doc.setTextColor(100, 116, 139);
        doc.text(
          `Berita Acara Presentasi - ${clean(detail.participantName)} | Harmoni HR Monitoring`,
          margin,
          pageHeight - 7.5
        );
        doc.text(`Halaman ${p} dari ${pageCount}`, pageWidth - margin, pageHeight - 7.5, {
          align: "right",
        });
      }

      const safeName = clean(detail.participantName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      doc.save(
        `Berita-Acara-Presentasi-${safeName || "peserta"}-${detail.presentationDate}.pdf`
      );
      toast.success(`Berita Acara ${detail.participantName} berhasil diunduh.`);
    } catch (err) {
      console.error("[BERITA_ACARA_PDF_ERROR]", err);
      toast.error(
        err instanceof Error ? err.message : "Gagal membuat Berita Acara PDF."
      );
    } finally {
      setGenerating(false);
    }
  };

  const buttonText = label ?? (compact ? "Unduh" : "Unduh Berita Acara");

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={generating}
        onClick={openConfirmDialog}
        className={
          compact
            ? "h-8 gap-1.5 border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100 text-xs px-2.5"
            : "gap-1.5 border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs"
        }
        title="Unduh Berita Acara (PDF)"
      >
        {generating ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : compact ? (
          <Download className="h-3.5 w-3.5" />
        ) : (
          <FileText className="h-3.5 w-3.5" />
        )}
        {generating ? "Membuat..." : buttonText}
      </Button>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Konfirmasi Perwakilan Panelis</DialogTitle>
            <DialogDescription>
              Masukkan nama Perwakilan Panelis yang akan dicantumkan pada kolom tanda tangan Berita Acara.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`panelist-rep-${sessionId}`}>
                Nama Perwakilan Panelis
              </Label>
              <Input
                id={`panelist-rep-${sessionId}`}
                value={panelistRepName}
                onChange={(e) => setPanelistRepName(e.target.value)}
                placeholder="Contoh: Aditya Perkasa"
                autoFocus
                required
              />
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={generating || !panelistRepName.trim()}>
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Unduh Berita Acara
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
