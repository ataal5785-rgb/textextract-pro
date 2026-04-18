import { create } from "zustand";
import type { AppState, CorrectionMode, ExportFormat } from "../types";

interface ExtractionStore extends AppState {
  // Current text states
  extractedText: string;
  correctedText: string;
  originalImageUrl: string | null;
  sessionFilename: string | null;
  sessionMimeType: string | null;

  // Actions
  setCurrentSessionId: (id: bigint | null) => void;
  setCorrectionMode: (mode: CorrectionMode) => void;
  setExtractedText: (text: string) => void;
  setCorrectedText: (text: string) => void;
  setOriginalImageUrl: (url: string | null) => void;
  setSessionFilename: (filename: string | null) => void;
  setSessionMimeType: (mimeType: string | null) => void;
  setUploadProgress: (progress: number) => void;
  setIsProcessing: (processing: boolean) => void;
  resetSession: () => void;
}

const initialState: AppState & {
  extractedText: string;
  correctedText: string;
  originalImageUrl: string | null;
  sessionFilename: string | null;
  sessionMimeType: string | null;
} = {
  currentSessionId: null,
  correctionMode: "auto",
  uploadProgress: 0,
  isProcessing: false,
  extractedText: "",
  correctedText: "",
  originalImageUrl: null,
  sessionFilename: null,
  sessionMimeType: null,
};

export const useExtractionStore = create<ExtractionStore>((set) => ({
  ...initialState,

  setCurrentSessionId: (id) => set({ currentSessionId: id }),
  setCorrectionMode: (mode) => set({ correctionMode: mode }),
  setExtractedText: (text) => set({ extractedText: text }),
  setCorrectedText: (text) => set({ correctedText: text }),
  setOriginalImageUrl: (url) => set({ originalImageUrl: url }),
  setSessionFilename: (filename) => set({ sessionFilename: filename }),
  setSessionMimeType: (mimeType) => set({ sessionMimeType: mimeType }),
  setUploadProgress: (progress) => set({ uploadProgress: progress }),
  setIsProcessing: (processing) => set({ isProcessing: processing }),
  resetSession: () => set(initialState),
}));

// Export helpers for export functionality
export async function exportAsDocx(
  text: string,
  filename: string,
): Promise<void> {
  const { Document, Packer, Paragraph, TextRun } = await import("docx");
  const paragraphs = text.split("\n").map(
    (line) =>
      new Paragraph({
        children: [new TextRun({ text: line, size: 24 })],
        spacing: { after: 200 },
      }),
  );
  const doc = new Document({
    sections: [{ properties: {}, children: paragraphs }],
  });
  const buffer = await Packer.toBuffer(doc);
  const blob = new Blob([new Uint8Array(buffer)], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  triggerDownload(blob, `${filename}.docx`);
}

export async function exportAsPdf(
  text: string,
  filename: string,
  imageUrl?: string | null,
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const maxWidth = pageWidth - margin * 2;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);

  if (imageUrl) {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject();
        img.src = imageUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      const imgHeight = (img.height * maxWidth) / img.width;
      doc.addImage(
        dataUrl,
        "JPEG",
        margin,
        margin,
        maxWidth,
        Math.min(imgHeight, 100),
      );
      doc.addPage();
    } catch (_e) {
      // Skip image if it fails
    }
  }

  const lines = doc.splitTextToSize(text, maxWidth);
  let y = margin;
  for (const line of lines as string[]) {
    if (y > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage();
      y = margin;
    }
    doc.text(line, margin, y);
    y += 7;
  }

  doc.save(`${filename}.pdf`);
}

export async function exportAsXlsx(
  text: string,
  filename: string,
): Promise<void> {
  const XLSX = await import("xlsx");
  const rows = text
    .split("\n")
    .filter((l) => l.trim())
    .map((line) => [line]);
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Extracted Text");
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function useExportFormat(): (
  format: ExportFormat,
  text: string,
  filename: string,
  imageUrl?: string | null,
) => Promise<void> {
  return async (format, text, filename, imageUrl) => {
    switch (format) {
      case "docx":
        return exportAsDocx(text, filename);
      case "pdf":
        return exportAsPdf(text, filename, imageUrl);
      case "xlsx":
        return exportAsXlsx(text, filename);
    }
  };
}
