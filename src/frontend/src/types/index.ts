import { type ExtractionSession, SessionStatus } from "../backend";

export type { ExtractionSession };
export { SessionStatus };

export type ExportFormat = "docx" | "pdf" | "xlsx";

export type CorrectionMode = "auto" | "manual";

export interface AppState {
  currentSessionId: bigint | null;
  correctionMode: CorrectionMode;
  uploadProgress: number;
  isProcessing: boolean;
}

export interface FontStyle {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  fontSize: number;
  fontFamily: string;
  color: string;
  alignment: "left" | "center" | "right" | "justify";
}

export interface TextBlock {
  id: string;
  text: string;
  confidence: number;
  bbox: { x: number; y: number; width: number; height: number };
  fontStyle: Partial<FontStyle>;
}

export interface ImageEditState {
  brightness: number;
  contrast: number;
  saturation: number;
  rotation: number;
  cropMode: boolean;
  zoom: number;
}

export const DEFAULT_IMAGE_EDIT_STATE: ImageEditState = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  rotation: 0,
  cropMode: false,
  zoom: 100,
};

export const SUPPORTED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "image/webp",
  "image/tiff",
  "image/bmp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

export const EXPORT_FORMAT_LABELS: Record<ExportFormat, string> = {
  docx: "Word (.docx)",
  pdf: "PDF (.pdf)",
  xlsx: "Excel (.xlsx)",
};
