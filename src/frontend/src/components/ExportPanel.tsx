import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DownloadIcon, FileIcon, FileTextIcon, TableIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  useExportFormat,
  useExtractionStore,
} from "../hooks/useExtractionStore";
import type { ExportFormat } from "../types";
import { EXPORT_FORMAT_LABELS } from "../types";

const FORMAT_ICONS: Record<ExportFormat, typeof FileTextIcon> = {
  docx: FileTextIcon,
  pdf: FileIcon,
  xlsx: TableIcon,
};

const FORMAT_COLORS: Record<ExportFormat, string> = {
  docx: "bg-primary/10 text-primary hover:bg-primary/20 border-primary/20",
  pdf: "bg-destructive/10 text-destructive hover:bg-destructive/20 border-destructive/20",
  xlsx: "bg-accent/10 text-accent-foreground hover:bg-accent/20 border-accent/20",
};

interface ExportPanelProps {
  className?: string;
  compact?: boolean;
}

export function ExportPanel({
  className = "",
  compact = false,
}: ExportPanelProps) {
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(
    null,
  );
  const { correctedText, extractedText, sessionFilename, originalImageUrl } =
    useExtractionStore();
  const doExport = useExportFormat();

  const text = correctedText || extractedText;
  const filename = sessionFilename?.replace(/\.[^.]+$/, "") || "extracted-text";
  const hasText = text.trim().length > 0;

  const formats: ExportFormat[] = ["docx", "pdf", "xlsx"];

  const handleExport = async (format: ExportFormat) => {
    if (!hasText) {
      toast.error("No text to export. Extract text from a document first.");
      return;
    }
    setExportingFormat(format);
    try {
      await doExport(format, text, filename, originalImageUrl);
      toast.success(`Exported as ${EXPORT_FORMAT_LABELS[format]}`);
    } catch (err) {
      toast.error(
        `Export failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      );
    } finally {
      setExportingFormat(null);
    }
  };

  if (compact) {
    return (
      <div
        className={`flex items-center gap-2 ${className}`}
        data-ocid="export_panel"
      >
        {formats.map((format) => {
          const Icon = FORMAT_ICONS[format];
          return (
            <Button
              key={format}
              size="sm"
              variant="outline"
              className={`text-xs ${FORMAT_COLORS[format]}`}
              disabled={!hasText || exportingFormat !== null}
              onClick={() => handleExport(format)}
              data-ocid={`export.${format}_button`}
            >
              {exportingFormat === format ? (
                <span className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <Icon className="w-3 h-3" />
              )}
              <span className="hidden sm:inline ml-1">
                {format.toUpperCase()}
              </span>
            </Button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`editor-card p-5 space-y-4 ${className}`}
      data-ocid="export_panel"
    >
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display font-semibold text-foreground">
            Export Document
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {hasText
              ? `${text.split(" ").length} words ready to export`
              : "No text extracted yet"}
          </p>
        </div>
        {hasText && (
          <Badge variant="secondary" className="text-xs">
            Ready
          </Badge>
        )}
      </div>

      <div className="grid gap-2">
        {formats.map((format) => {
          const Icon = FORMAT_ICONS[format];
          const isExporting = exportingFormat === format;
          return (
            <button
              type="button"
              key={format}
              onClick={() => handleExport(format)}
              disabled={!hasText || exportingFormat !== null}
              className={[
                "export-button w-full justify-between border disabled:opacity-40 disabled:cursor-not-allowed",
                FORMAT_COLORS[format],
              ].join(" ")}
              data-ocid={`export.${format}_button`}
            >
              <span className="flex items-center gap-2">
                <Icon className="w-4 h-4" />
                <span>{EXPORT_FORMAT_LABELS[format]}</span>
              </span>
              {isExporting ? (
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <DownloadIcon className="w-4 h-4 opacity-60" />
              )}
            </button>
          );
        })}
      </div>

      {!hasText && (
        <p
          className="text-xs text-muted-foreground text-center py-2 border border-dashed border-border rounded-md"
          data-ocid="export.empty_state"
        >
          Upload and extract text to enable exports
        </p>
      )}
    </div>
  );
}
