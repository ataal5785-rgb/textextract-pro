import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  FileScanIcon,
  FileTextIcon,
  ImageIcon,
  RefreshCwIcon,
  UploadCloudIcon,
  XIcon,
  ZapIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { ExternalBlob } from "../backend";
import { StepIndicator } from "../components/StepIndicator";
import { useExtractionStore } from "../hooks/useExtractionStore";
import { useCreateSession } from "../hooks/useQueries";
import { SUPPORTED_MIME_TYPES } from "../types";

const SUPPORTED_EXT = [
  "JPG/JPEG",
  "PNG",
  "HEIC/HEIF",
  "WebP",
  "TIFF",
  "BMP",
  "GIF",
  "PDF",
  "DOC/DOCX",
  "XLS/XLSX",
];

const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/tiff",
  "image/bmp",
  "image/gif",
]);

const HEIC_TYPES = new Set(["image/heic", "image/heif"]);

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function getFileCategory(
  mimeType: string,
): "image" | "heic" | "pdf" | "word" | "excel" {
  if (HEIC_TYPES.has(mimeType)) return "heic";
  if (IMAGE_TYPES.has(mimeType)) return "image";
  if (mimeType === "application/pdf") return "pdf";
  if (
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mimeType === "application/msword"
  )
    return "word";
  return "excel";
}

function FilePreview({
  file,
  previewUrl,
  onRemove,
}: {
  file: File;
  previewUrl: string | null;
  onRemove: () => void;
}) {
  const isImage = IMAGE_TYPES.has(file.type);
  const isHeic = HEIC_TYPES.has(file.type);
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="editor-card p-4 flex items-center gap-3"
      data-ocid="upload.file_preview"
    >
      <div className="w-12 h-12 rounded-md bg-secondary flex items-center justify-center shrink-0 overflow-hidden">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={file.name}
            className="w-full h-full object-cover"
          />
        ) : isImage || isHeic ? (
          <ImageIcon className="w-6 h-6 text-muted-foreground" />
        ) : (
          <FileTextIcon className="w-6 h-6 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate text-foreground">
          {file.name}
        </p>
        <p className="text-xs text-muted-foreground">
          {formatBytes(file.size)}
        </p>
        {isHeic && (
          <Badge variant="secondary" className="mt-1 text-[10px]">
            HEIC — Format preview only
          </Badge>
        )}
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="p-1 rounded-md hover:bg-secondary transition-smooth text-muted-foreground hover:text-foreground shrink-0"
        aria-label="Remove file"
        data-ocid="upload.remove_file_button"
      >
        <XIcon className="w-4 h-4" />
      </button>
    </motion.div>
  );
}

function CorrectionModeToggle({
  mode,
  onChange,
}: {
  mode: "auto" | "manual";
  onChange: (m: "auto" | "manual") => void;
}) {
  return (
    <div
      className="p-4 editor-card flex flex-col gap-2"
      data-ocid="upload.correction_panel"
    >
      <p className="text-sm font-semibold text-foreground">Correction mode</p>
      <div className="flex gap-2">
        {(["auto", "manual"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onChange(m)}
            data-ocid={`upload.${m}_correction_toggle`}
            className={[
              "px-4 py-1.5 rounded-md text-sm font-medium border transition-smooth",
              mode === m
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:border-primary/40 hover:text-foreground",
            ].join(" ")}
          >
            {m === "auto" ? "Auto-correct" : "Manual correction"}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {mode === "auto"
          ? "Extracted text will be automatically cleaned and normalized."
          : "Extracted text is presented as-is for full manual editing."}
      </p>
    </div>
  );
}

export default function UploadPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [extractionStage, setExtractionStage] = useState("");

  const {
    uploadProgress,
    isProcessing,
    correctionMode,
    setUploadProgress,
    setIsProcessing,
    setExtractedText,
    setCorrectedText,
    setOriginalImageUrl,
    setSessionFilename,
    setSessionMimeType,
    setCurrentSessionId,
    resetSession,
    setCorrectionMode,
  } = useExtractionStore();

  const createSession = useCreateSession();

  const handleFile = useCallback(
    (file: File) => {
      if (!SUPPORTED_MIME_TYPES.includes(file.type)) {
        toast.error(`Unsupported file type: ${file.type || "unknown"}`);
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        toast.error("File too large. Maximum size is 50 MB.");
        return;
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(file);
      setSessionFilename(file.name.replace(/\.[^.]+$/, ""));
      setSessionMimeType(file.type);
      if (IMAGE_TYPES.has(file.type)) {
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        setOriginalImageUrl(url);
      } else {
        setPreviewUrl(null);
      }
    },
    [previewUrl, setOriginalImageUrl, setSessionFilename, setSessionMimeType],
  );

  const clearFile = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    resetSession();
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [previewUrl, resetSession]);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const handleExtract = async () => {
    if (!selectedFile) return;
    setIsProcessing(true);
    setUploadProgress(5);

    try {
      const category = getFileCategory(selectedFile.type);

      if (category === "image") {
        setExtractionStage("Loading OCR engine…");
        const Tesseract = await import("tesseract.js");
        const worker = await Tesseract.createWorker("eng", 1, {
          logger: (m: { status: string; progress: number }) => {
            if (m.status === "recognizing text") {
              setExtractionStage("Recognizing text…");
              setUploadProgress(15 + Math.round(m.progress * 75));
            } else if (m.status === "loading tesseract core") {
              setExtractionStage("Loading OCR engine…");
            } else if (m.status === "initializing tesseract") {
              setExtractionStage("Initializing OCR…");
            }
          },
        });
        setUploadProgress(10);
        const result = await worker.recognize(selectedFile);
        await worker.terminate();
        const raw = result.data.text;
        const corrected =
          correctionMode === "auto"
            ? raw
                .replace(/\s{2,}/g, " ")
                .replace(/\n{3,}/g, "\n\n")
                .trim()
            : raw;
        setExtractedText(raw);
        setCorrectedText(corrected);
        setUploadProgress(92);
        setExtractionStage("Saving session…");
        try {
          const bytes = new Uint8Array(await selectedFile.arrayBuffer());
          const blob = ExternalBlob.fromBytes(bytes).withUploadProgress((pct) =>
            setUploadProgress(92 + Math.round(pct * 7)),
          );
          const sessionId = await createSession.mutateAsync({
            fileBlob: blob,
            filename: selectedFile.name,
            mimeType: selectedFile.type,
          });
          setCurrentSessionId(sessionId);
        } catch {
          // best-effort
        }
        setUploadProgress(100);
        setExtractionStage("Done!");
        toast.success("Text extracted successfully!");
        setTimeout(() => {
          setIsProcessing(false);
          navigate({ to: "/extract" });
        }, 350);
      } else if (category === "excel") {
        setExtractionStage("Parsing spreadsheet…");
        const arrayBuffer = await selectedFile.arrayBuffer();
        const XLSX = await import("xlsx");
        setUploadProgress(40);
        const wb = XLSX.read(arrayBuffer, { type: "array" });
        const texts: string[] = [];
        for (const sheetName of wb.SheetNames) {
          const ws = wb.Sheets[sheetName];
          const csv = XLSX.utils.sheet_to_csv(ws);
          texts.push(`--- Sheet: ${sheetName} ---\n${csv}`);
        }
        const raw = texts.join("\n\n");
        const corrected =
          correctionMode === "auto"
            ? raw
                .replace(/\s{2,}/g, " ")
                .replace(/\n{3,}/g, "\n\n")
                .trim()
            : raw;
        setExtractedText(raw);
        setCorrectedText(corrected);
        setUploadProgress(88);
        setExtractionStage("Saving session…");
        try {
          const bytes = new Uint8Array(await selectedFile.arrayBuffer());
          const blob = ExternalBlob.fromBytes(bytes).withUploadProgress((pct) =>
            setUploadProgress(88 + Math.round(pct * 11)),
          );
          const sessionId = await createSession.mutateAsync({
            fileBlob: blob,
            filename: selectedFile.name,
            mimeType: selectedFile.type,
          });
          setCurrentSessionId(sessionId);
        } catch {
          // best-effort
        }
        setUploadProgress(100);
        setExtractionStage("Done!");
        toast.success("Spreadsheet parsed successfully!");
        setTimeout(() => {
          setIsProcessing(false);
          navigate({ to: "/extract" });
        }, 350);
      } else {
        // PDF / Word — upload to backend for server-side extraction
        setExtractionStage("Uploading to server…");
        const bytes = new Uint8Array(await selectedFile.arrayBuffer());
        const blob = ExternalBlob.fromBytes(bytes).withUploadProgress((pct) =>
          setUploadProgress(5 + Math.round(pct * 85)),
        );
        const sessionId = await createSession.mutateAsync({
          fileBlob: blob,
          filename: selectedFile.name,
          mimeType: selectedFile.type,
        });
        setCurrentSessionId(sessionId);
        setUploadProgress(100);
        setExtractionStage("Processing on server…");
        toast.success("File uploaded! Extraction in progress…");
        setTimeout(() => {
          setIsProcessing(false);
          navigate({ to: "/extract" });
        }, 350);
      }
    } catch (err) {
      setIsProcessing(false);
      setUploadProgress(0);
      setExtractionStage("");
      toast.error(
        `Upload failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      );
    }
  };

  const isHeic = selectedFile ? HEIC_TYPES.has(selectedFile.type) : false;

  return (
    <div className="flex-1 bg-background">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Page header */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary/10 text-primary text-xs font-medium rounded-full">
                <ZapIcon className="w-3 h-3" />
                Precision OCR with font preservation
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                Extract Text from Any Document
              </h1>
            </div>
            {selectedFile && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFile}
                className="text-muted-foreground gap-1.5 shrink-0"
                data-ocid="upload.reset_button"
              >
                <RefreshCwIcon className="w-3.5 h-3.5" />
                Start over
              </Button>
            )}
          </div>
          <StepIndicator />
        </motion.div>

        {/* Upload zone / file preview area */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1, duration: 0.35 }}
          className="space-y-4"
        >
          {selectedFile ? (
            <>
              <FilePreview
                file={selectedFile}
                previewUrl={previewUrl}
                onRemove={clearFile}
              />

              {isHeic && (
                <div
                  className="flex items-start gap-3 p-4 bg-accent/10 border border-accent/30 rounded-lg text-sm"
                  data-ocid="upload.heic_notice"
                >
                  <AlertCircleIcon className="w-4 h-4 mt-0.5 shrink-0 text-accent" />
                  <span className="text-foreground">
                    <strong>HEIC/HEIF format:</strong> In-browser OCR is not
                    supported. Please convert to JPEG or PNG to extract text.
                  </span>
                </div>
              )}

              {!isHeic && !isProcessing && (
                <CorrectionModeToggle
                  mode={correctionMode}
                  onChange={setCorrectionMode}
                />
              )}

              {isProcessing && (
                <div className="space-y-2" data-ocid="upload.loading_state">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{extractionStage || "Processing…"}</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} className="h-1.5" />
                </div>
              )}

              {!isHeic && (
                <Button
                  className="w-full gap-2"
                  size="lg"
                  onClick={handleExtract}
                  disabled={isProcessing}
                  data-ocid="upload.extract_button"
                >
                  {isProcessing ? (
                    <>
                      <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                      {extractionStage || "Processing…"}
                    </>
                  ) : (
                    <>
                      <FileScanIcon className="w-4 h-4" />
                      Extract Text
                      <ArrowRightIcon className="w-4 h-4 ml-auto" />
                    </>
                  )}
                </Button>
              )}
            </>
          ) : (
            <button
              type="button"
              className={[
                "upload-zone w-full cursor-pointer flex flex-col items-center gap-4 py-16 rounded-xl",
                isDragging
                  ? "border-primary/60 bg-primary/10 scale-[1.01]"
                  : "",
              ].join(" ")}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Click or drag to upload file"
              data-ocid="upload.dropzone"
            >
              <div
                className={[
                  "w-16 h-16 rounded-2xl flex items-center justify-center transition-smooth",
                  isDragging
                    ? "bg-primary/20 text-primary"
                    : "bg-primary/10 text-primary",
                ].join(" ")}
              >
                <UploadCloudIcon className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <p className="font-display font-semibold text-foreground text-lg">
                  Drop your file here
                </p>
                <p className="text-muted-foreground text-sm">
                  or click to browse — max 50 MB
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept={SUPPORTED_MIME_TYPES.join(",")}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
                data-ocid="upload.file_input"
              />
              <div className="flex flex-wrap justify-center gap-1.5 max-w-md">
                {SUPPORTED_EXT.map((ext) => (
                  <Badge
                    key={ext}
                    variant="secondary"
                    className="text-[10px] font-mono"
                  >
                    {ext}
                  </Badge>
                ))}
              </div>
            </button>
          )}
        </motion.div>

        {/* Feature grid */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="grid sm:grid-cols-3 gap-4"
        >
          {[
            {
              icon: FileScanIcon,
              title: "Precision OCR",
              desc: "Extracts text with font family, size, weight, and style preservation from images and documents",
            },
            {
              icon: CheckCircleIcon,
              title: "Auto & Manual Correction",
              desc: "Choose automatic text cleanup or take full manual control with a rich text editor",
            },
            {
              icon: FileTextIcon,
              title: "Multi-format Export",
              desc: "Download as Word (.docx), PDF, or Excel (.xlsx) — preserving layout and formatting",
            },
          ].map((feat, i) => (
            <motion.div
              key={feat.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 + i * 0.08 }}
              className="editor-card p-4 space-y-2"
            >
              <div className="w-8 h-8 rounded-md bg-secondary flex items-center justify-center">
                <feat.icon className="w-4 h-4 text-primary" />
              </div>
              <h3 className="font-display font-semibold text-sm text-foreground">
                {feat.title}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {feat.desc}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
