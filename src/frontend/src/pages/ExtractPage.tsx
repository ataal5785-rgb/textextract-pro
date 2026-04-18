import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useNavigate } from "@tanstack/react-router";
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  ArrowLeftIcon,
  BoldIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  FileTextIcon,
  ImageIcon,
  ItalicIcon,
  RedoIcon,
  RefreshCwIcon,
  ReplaceAllIcon,
  ReplaceIcon,
  SaveIcon,
  SearchIcon,
  SpellCheckIcon,
  UnderlineIcon,
  UndoIcon,
  WandSparklesIcon,
  XIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ExportPanel } from "../components/ExportPanel";
import {
  useExportFormat,
  useExtractionStore,
} from "../hooks/useExtractionStore";
import { useGetSession, useSaveCorrectedText } from "../hooks/useQueries";
import { SessionStatus } from "../types";
import type { CorrectionMode } from "../types";

// ─── Constants ───────────────────────────────────────────────────────────────

const FONT_FAMILIES = [
  "Default",
  "Arial",
  "Times New Roman",
  "Courier New",
  "Georgia",
  "Verdana",
  "Tahoma",
  "Helvetica",
  "Garamond",
  "Palatino",
  "Trebuchet MS",
  "Impact",
  "Comic Sans MS",
];

const FONT_SIZES = [
  8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 48, 72,
];

// Common OCR misspelling patterns for autocorrect highlighting
const COMMON_OCR_ERRORS: [RegExp, string][] = [
  [/\b0(?=[A-Za-z])/g, "O"],
  [/\bl\b(?=\s|$)/g, "I"],
  [/\brn\b/g, "m"],
  [/\bvv\b/g, "w"],
];

// ─── Sub-components ──────────────────────────────────────────────────────────

function ToolbarBtn({
  onClick,
  active,
  title,
  children,
  ocid,
  disabled,
}: {
  onClick: () => void;
  active?: boolean;
  title: string;
  children: React.ReactNode;
  ocid?: string;
  disabled?: boolean;
}) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            title={title}
            onClick={onClick}
            disabled={disabled}
            className={[
              "tool-button p-1.5 min-w-[28px]",
              active ? "bg-primary/10 text-primary" : "",
              disabled ? "opacity-40 cursor-not-allowed" : "",
            ].join(" ")}
            data-ocid={ocid}
          >
            {children}
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="text-xs">
          {title}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function ConfidenceBadge({ confidence }: { confidence: number }) {
  const pct = Math.round(confidence * 100);
  const variant =
    pct >= 85 ? "default" : pct >= 60 ? "secondary" : "destructive";
  const color =
    pct >= 85
      ? "text-[color:var(--color-success,oklch(0.45_0.15_145))] bg-[color:var(--color-success-bg,oklch(0.97_0.04_145))] border-[color:var(--color-success-border,oklch(0.85_0.08_145))]"
      : pct >= 60
        ? "text-[color:var(--color-warning,oklch(0.5_0.18_75))] bg-[color:var(--color-warning-bg,oklch(0.97_0.05_75))] border-[color:var(--color-warning-border,oklch(0.88_0.08_75))]"
        : "text-destructive bg-destructive/10 border-destructive/30";
  return (
    <Badge
      variant={variant}
      className={`text-xs font-mono border ${color}`}
      data-ocid="extract.confidence_badge"
    >
      {pct}% OCR confidence
    </Badge>
  );
}

// ─── Search & Replace Bar ────────────────────────────────────────────────────

interface SearchBarProps {
  visible: boolean;
  onClose: () => void;
  editorRef: React.RefObject<HTMLDivElement | null>;
  onContentChange: () => void;
}

function SearchReplaceBar({
  visible,
  onClose,
  editorRef,
  onContentChange,
}: SearchBarProps) {
  const [findVal, setFindVal] = useState("");
  const [replaceVal, setReplaceVal] = useState("");
  const [matchCount, setMatchCount] = useState(0);

  const countMatches = useCallback(
    (needle: string) => {
      if (!needle || !editorRef.current) return 0;
      const text = editorRef.current.innerText || "";
      const re = new RegExp(
        needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "gi",
      );
      return (text.match(re) || []).length;
    },
    [editorRef],
  );

  useEffect(() => {
    setMatchCount(countMatches(findVal));
  }, [findVal, countMatches]);

  const handleReplaceOne = () => {
    if (!findVal || !editorRef.current) return;
    const html = editorRef.current.innerHTML;
    const re = new RegExp(findVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    editorRef.current.innerHTML = html.replace(re, replaceVal);
    onContentChange();
    setMatchCount(countMatches(findVal));
    toast.success("Replaced 1 occurrence");
  };

  const handleReplaceAll = () => {
    if (!findVal || !editorRef.current) return;
    const html = editorRef.current.innerHTML;
    const re = new RegExp(findVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const count = (html.match(re) || []).length;
    editorRef.current.innerHTML = html.replace(re, replaceVal);
    onContentChange();
    setMatchCount(0);
    toast.success(`Replaced ${count} occurrence${count !== 1 ? "s" : ""}`);
  };

  if (!visible) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="flex items-center gap-2 flex-wrap p-2 bg-accent/5 border-b border-border"
      data-ocid="extract.search_replace_bar"
    >
      <SearchIcon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      <div className="flex items-center gap-1">
        <Input
          placeholder="Find…"
          value={findVal}
          onChange={(e) => setFindVal(e.target.value)}
          className="h-7 w-36 text-xs"
          data-ocid="extract.find_input"
        />
        {findVal && matchCount > 0 && (
          <span className="text-xs text-muted-foreground shrink-0">
            {matchCount} match{matchCount !== 1 ? "es" : ""}
          </span>
        )}
      </div>
      <ReplaceIcon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      <Input
        placeholder="Replace with…"
        value={replaceVal}
        onChange={(e) => setReplaceVal(e.target.value)}
        className="h-7 w-36 text-xs"
        data-ocid="extract.replace_input"
      />
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-xs px-2 gap-1"
        onClick={handleReplaceOne}
        disabled={!findVal}
        data-ocid="extract.replace_one_button"
      >
        <ReplaceIcon className="w-3 h-3" />
        Replace
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-xs px-2 gap-1"
        onClick={handleReplaceAll}
        disabled={!findVal}
        data-ocid="extract.replace_all_button"
      >
        <ReplaceAllIcon className="w-3 h-3" />
        All
      </Button>
      <button
        type="button"
        onClick={onClose}
        className="ml-auto tool-button p-1"
        data-ocid="extract.search_close_button"
        aria-label="Close search"
      >
        <XIcon className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
}

// ─── Rich Text Editor ────────────────────────────────────────────────────────

interface RichEditorProps {
  value: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
  correctionMode?: CorrectionMode;
}

function RichTextEditor({
  value,
  onChange,
  readOnly,
  correctionMode,
}: RichEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const lastVal = useRef(value);

  // Initialize editor with value once
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value;
      lastVal.current = value;
    }
  }, [value]);

  const pushUndo = useCallback((prev: string) => {
    setUndoStack((s) => [...s.slice(-49), prev]);
    setRedoStack([]);
  }, []);

  const handleInput = useCallback(() => {
    if (!editorRef.current) return;
    const newVal = editorRef.current.innerHTML;
    if (newVal !== lastVal.current) {
      pushUndo(lastVal.current);
      lastVal.current = newVal;
      onChange(newVal);
    }
  }, [onChange, pushUndo]);

  const execCmd = (cmd: string, val?: string) => {
    document.execCommand(cmd, false, val);
    handleInput();
  };

  const handleUndo = useCallback(() => {
    if (!editorRef.current || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, editorRef.current!.innerHTML]);
    setUndoStack((s) => s.slice(0, -1));
    editorRef.current.innerHTML = prev;
    lastVal.current = prev;
    onChange(prev);
  }, [undoStack, onChange]);

  const handleRedo = useCallback(() => {
    if (!editorRef.current || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((s) => [...s, editorRef.current!.innerHTML]);
    setRedoStack((r) => r.slice(0, -1));
    editorRef.current.innerHTML = next;
    lastVal.current = next;
    onChange(next);
  }, [redoStack, onChange]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!editorRef.current?.contains(document.activeElement) && !showSearch)
        return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "z" && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
        } else if (e.key === "y" || (e.key === "z" && e.shiftKey)) {
          e.preventDefault();
          handleRedo();
        } else if (e.key === "h") {
          e.preventDefault();
          setShowSearch((v) => !v);
        }
      }
      if (e.key === "Escape" && showSearch) {
        setShowSearch(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleUndo, handleRedo, showSearch]);

  const wordCount = value
    ? value
        .replace(/<[^>]*>/g, "")
        .trim()
        .split(/\s+/)
        .filter(Boolean).length
    : 0;
  const charCount = value ? value.replace(/<[^>]*>/g, "").length : 0;

  return (
    <div
      className="editor-card overflow-hidden flex flex-col"
      data-ocid="extract.editor_card"
    >
      {/* Toolbar */}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-0.5 p-2 bg-secondary/40 border-b border-border">
          {/* Undo / Redo */}
          <ToolbarBtn
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            disabled={undoStack.length === 0}
            ocid="extract.undo_button"
          >
            <UndoIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
            disabled={redoStack.length === 0}
            ocid="extract.redo_button"
          >
            <RedoIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>

          <Separator orientation="vertical" className="h-5 mx-0.5" />

          {/* Text format */}
          <ToolbarBtn
            onClick={() => execCmd("bold")}
            title="Bold (Ctrl+B)"
            ocid="extract.bold_button"
          >
            <BoldIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            onClick={() => execCmd("italic")}
            title="Italic (Ctrl+I)"
            ocid="extract.italic_button"
          >
            <ItalicIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            onClick={() => execCmd("underline")}
            title="Underline (Ctrl+U)"
            ocid="extract.underline_button"
          >
            <UnderlineIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>

          <Separator orientation="vertical" className="h-5 mx-0.5" />

          {/* Alignment */}
          <ToolbarBtn
            onClick={() => execCmd("justifyLeft")}
            title="Align Left"
            ocid="extract.align_left_button"
          >
            <AlignLeftIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            onClick={() => execCmd("justifyCenter")}
            title="Center"
            ocid="extract.align_center_button"
          >
            <AlignCenterIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            onClick={() => execCmd("justifyRight")}
            title="Align Right"
            ocid="extract.align_right_button"
          >
            <AlignRightIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            onClick={() => execCmd("justifyFull")}
            title="Justify"
            ocid="extract.align_justify_button"
          >
            <AlignJustifyIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>

          <Separator orientation="vertical" className="h-5 mx-0.5" />

          {/* Font family */}
          <select
            className="tool-button py-0.5 text-xs h-7 max-w-[120px]"
            onChange={(e) => execCmd("fontName", e.target.value)}
            defaultValue="Default"
            data-ocid="extract.font_family_select"
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          {/* Font size */}
          <select
            className="tool-button py-0.5 text-xs h-7 w-14"
            onChange={(e) => {
              const idx = FONT_SIZES.indexOf(Number(e.target.value));
              if (idx >= 0) execCmd("fontSize", String(Math.min(idx + 1, 7)));
            }}
            defaultValue="12"
            data-ocid="extract.font_size_select"
          >
            {FONT_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <Separator orientation="vertical" className="h-5 mx-0.5" />

          {/* List */}
          <ToolbarBtn
            onClick={() => execCmd("insertUnorderedList")}
            title="Bullet list"
            ocid="extract.bullet_list_button"
          >
            <ChevronDownIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            onClick={() => execCmd("insertOrderedList")}
            title="Numbered list"
            ocid="extract.numbered_list_button"
          >
            <ChevronUpIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>

          <Separator orientation="vertical" className="h-5 mx-0.5" />

          {/* Search */}
          <ToolbarBtn
            onClick={() => setShowSearch((v) => !v)}
            active={showSearch}
            title="Search & Replace (Ctrl+H)"
            ocid="extract.search_button"
          >
            <SearchIcon className="w-3.5 h-3.5" />
          </ToolbarBtn>
        </div>
      )}

      {/* Search & Replace */}
      <SearchReplaceBar
        visible={showSearch}
        onClose={() => setShowSearch(false)}
        editorRef={editorRef}
        onContentChange={handleInput}
      />

      {/* Autocorrect mode hint */}
      {correctionMode === "auto" && !readOnly && (
        <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/5 border-b border-border text-xs text-primary">
          <WandSparklesIcon className="w-3 h-3 shrink-0" />
          <span>
            Auto-correct mode active — click "Auto-correct" to apply OCR fixes
          </span>
        </div>
      )}

      {/* Editable content */}
      <div
        ref={editorRef}
        contentEditable={!readOnly}
        suppressContentEditableWarning
        className="flex-1 min-h-[300px] max-h-[420px] overflow-y-auto p-4 text-sm font-mono text-foreground focus:outline-none leading-relaxed"
        style={{ fontFamily: '"JetBrains Mono", "Courier New", monospace' }}
        onInput={handleInput}
        data-ocid="extract.editor"
        aria-label="Document text editor"
        aria-multiline="true"
        spellCheck={correctionMode === "auto"}
      />

      {/* Footer: word/char counts */}
      <div
        className="flex items-center justify-between px-4 py-1.5 bg-secondary/30 border-t border-border text-xs text-muted-foreground"
        data-ocid="extract.stats_bar"
      >
        <span>
          <span className="font-medium text-foreground">{wordCount}</span> word
          {wordCount !== 1 ? "s" : ""}
        </span>
        <span>
          <span className="font-medium text-foreground">{charCount}</span>{" "}
          characters
        </span>
        {!readOnly && (
          <span className="hidden sm:inline text-muted-foreground/60">
            Ctrl+Z undo · Ctrl+H search
          </span>
        )}
      </div>
    </div>
  );
}

// ─── File Thumbnail Sidebar ──────────────────────────────────────────────────

function FileSidebar({
  imageUrl,
  filename,
  mimeType,
  confidence,
  isProcessing,
}: {
  imageUrl: string | null;
  filename: string | null;
  mimeType: string | null;
  confidence: number;
  isProcessing: boolean;
}) {
  const isImage = mimeType?.startsWith("image/");

  return (
    <motion.aside
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.05 }}
      className="editor-card p-4 space-y-4"
      data-ocid="extract.file_sidebar"
    >
      <h3 className="font-display font-semibold text-sm text-foreground">
        Source Document
      </h3>

      {/* Thumbnail */}
      <div className="relative aspect-[3/4] bg-muted rounded-md overflow-hidden border border-border flex items-center justify-center">
        {imageUrl && isImage ? (
          <img
            src={imageUrl}
            alt={filename ?? "document"}
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground p-4 text-center">
            <FileTextIcon className="w-10 h-10 opacity-40" />
            <span className="text-xs">
              {mimeType?.includes("pdf")
                ? "PDF Document"
                : mimeType?.includes("word")
                  ? "Word Document"
                  : mimeType?.includes("excel") || mimeType?.includes("sheet")
                    ? "Excel Spreadsheet"
                    : "Document"}
            </span>
          </div>
        )}
        {isProcessing && (
          <div className="absolute inset-0 bg-background/70 flex items-center justify-center">
            <RefreshCwIcon className="w-6 h-6 animate-spin text-primary" />
          </div>
        )}
      </div>

      {/* Meta */}
      {filename && (
        <p
          className="text-xs text-muted-foreground truncate"
          title={filename}
          data-ocid="extract.filename_label"
        >
          {filename}
        </p>
      )}

      <ConfidenceBadge confidence={confidence} />

      {isProcessing && (
        <Badge
          variant="secondary"
          className="text-xs gap-1 w-full justify-center"
          data-ocid="extract.loading_state"
        >
          <RefreshCwIcon className="w-3 h-3 animate-spin" />
          Processing…
        </Badge>
      )}
    </motion.aside>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function ExtractPage() {
  const navigate = useNavigate();
  const {
    currentSessionId,
    correctedText,
    extractedText,
    correctionMode,
    originalImageUrl,
    sessionFilename,
    sessionMimeType,
    setCorrectedText,
    setCorrectionMode,
    setExtractedText,
    setOriginalImageUrl,
    setSessionFilename,
    setSessionMimeType,
  } = useExtractionStore();

  const { data: session, isLoading } = useGetSession(currentSessionId);
  const saveText = useSaveCorrectedText();
  const doExport = useExportFormat();
  const [activeView, setActiveView] = useState<"corrected" | "original">(
    "corrected",
  );

  // Sync session data into store
  useEffect(() => {
    if (!session) return;
    if (session.extractedText && !extractedText) {
      setExtractedText(session.extractedText);
    }
    if (session.correctedText && !correctedText) {
      setCorrectedText(session.correctedText);
    }
    if (session.filename && !sessionFilename) {
      setSessionFilename(session.filename);
    }
    if (session.mimeType && !sessionMimeType) {
      setSessionMimeType(session.mimeType);
    }
    // Build image URL from ExternalBlob if available and is image
    if (
      !originalImageUrl &&
      session.fileBlob &&
      session.mimeType.startsWith("image/")
    ) {
      try {
        const url = session.fileBlob.getDirectURL();
        setOriginalImageUrl(url);
      } catch {
        // not available
      }
    }
  }, [
    session,
    extractedText,
    correctedText,
    sessionFilename,
    sessionMimeType,
    originalImageUrl,
    setExtractedText,
    setCorrectedText,
    setSessionFilename,
    setSessionMimeType,
    setOriginalImageUrl,
  ]);

  const handleAutoCorrect = () => {
    const src = correctedText || extractedText;
    if (!src) return;
    let fixed = src
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    for (const [re, sub] of COMMON_OCR_ERRORS) {
      fixed = fixed.replace(re, sub);
    }
    fixed = fixed.replace(/([.,!?;:])([^\s"')}\]])/g, "$1 $2");
    // Wrap back in basic HTML
    const htmlFixed = fixed
      .split(/\n/)
      .map((line) => `<p>${line}</p>`)
      .join("");
    setCorrectedText(htmlFixed);
    toast.success("Auto-correction applied");
  };

  const handleSave = async () => {
    if (!currentSessionId) {
      toast.error("No active session");
      return;
    }
    try {
      await saveText.mutateAsync({
        id: currentSessionId,
        correctedText,
      });
      toast.success("Saved successfully");
    } catch {
      toast.error("Failed to save");
    }
  };

  const isImage = sessionMimeType?.startsWith("image/");

  const handleNavigateNext = () => {
    if (isImage) {
      navigate({ to: "/image-editor" });
    }
  };

  if (!currentSessionId) {
    return (
      <div
        className="flex-1 flex flex-col items-center justify-center gap-5 py-24"
        data-ocid="extract.empty_state"
      >
        <div className="w-20 h-20 rounded-2xl bg-primary/8 flex items-center justify-center ring-1 ring-primary/20">
          <ImageIcon className="w-9 h-9 text-primary/60" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="font-display font-semibold text-foreground text-lg">
            No document loaded
          </h2>
          <p className="text-sm text-muted-foreground">
            Upload a file to begin OCR extraction
          </p>
        </div>
        <Button
          onClick={() => navigate({ to: "/" })}
          data-ocid="extract.go_upload_button"
        >
          Upload a Document
        </Button>
      </div>
    );
  }

  const isProcessing =
    session?.status === SessionStatus.processing ||
    session?.status === SessionStatus.pending;

  return (
    <div className="flex-1 bg-background">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* ── Header bar ── */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between flex-wrap gap-3"
        >
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate({ to: "/" })}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              data-ocid="extract.back_button"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              New Upload
            </Button>
            <Separator orientation="vertical" className="h-4" />
            <div>
              <h1 className="font-display font-bold text-lg text-foreground leading-tight">
                OCR Extracted Text &amp; Editing
              </h1>
              {session && (
                <div className="flex items-center gap-2 flex-wrap mt-0.5">
                  <Badge variant="outline" className="text-xs font-mono">
                    {session.filename}
                  </Badge>
                  {session.status === SessionStatus.complete && (
                    <Badge
                      variant="default"
                      className="text-xs"
                      data-ocid="extract.success_state"
                    >
                      Complete
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Correction mode toggle */}
            <div
              className="flex items-center rounded-lg border border-border bg-secondary/50 p-0.5"
              data-ocid="extract.correction_mode_toggle"
            >
              {(["auto", "manual"] as CorrectionMode[]).map((mode) => (
                <button
                  type="button"
                  key={mode}
                  onClick={() => setCorrectionMode(mode)}
                  className={[
                    "flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-smooth capitalize",
                    correctionMode === mode
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  ].join(" ")}
                  data-ocid={`extract.correction_${mode}_tab`}
                >
                  {mode === "auto" ? (
                    <WandSparklesIcon className="w-3 h-3" />
                  ) : (
                    <SpellCheckIcon className="w-3 h-3" />
                  )}
                  {mode === "auto" ? "Auto-correct" : "Manual"}
                </button>
              ))}
            </div>

            {correctionMode === "auto" && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleAutoCorrect}
                className="gap-1.5 text-xs"
                data-ocid="extract.autocorrect_button"
              >
                <WandSparklesIcon className="w-3.5 h-3.5" />
                Apply Fix
              </Button>
            )}

            {isImage && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleNavigateNext}
                className="gap-1.5 text-xs"
                data-ocid="extract.image_editor_button"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Image Editor
              </Button>
            )}

            <Button
              size="sm"
              onClick={handleSave}
              disabled={saveText.isPending}
              className="gap-1.5 text-xs"
              data-ocid="extract.save_button"
            >
              {saveText.isPending ? (
                <span className="w-3.5 h-3.5 border border-primary-foreground/60 border-t-transparent rounded-full animate-spin" />
              ) : (
                <SaveIcon className="w-3.5 h-3.5" />
              )}
              Save
            </Button>
          </div>
        </motion.div>

        {/* ── Three-panel layout ── */}
        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr_260px] gap-5">
          {/* ── LEFT: File thumbnail sidebar ── */}
          <div>
            {isLoading ? (
              <div className="editor-card p-4 space-y-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="aspect-[3/4] w-full rounded-md" />
                <Skeleton className="h-5 w-full" />
              </div>
            ) : (
              <FileSidebar
                imageUrl={originalImageUrl}
                filename={sessionFilename}
                mimeType={sessionMimeType}
                confidence={session?.confidence ?? 0}
                isProcessing={isProcessing}
              />
            )}
          </div>

          {/* ── CENTER: Editor ── */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="space-y-3 min-w-0"
          >
            {/* View toggle */}
            <div
              className="flex items-center gap-2"
              data-ocid="extract.view_tabs"
            >
              <div className="flex items-center rounded-lg border border-border bg-secondary/50 p-0.5">
                {(
                  [
                    {
                      key: "corrected",
                      label: "Edit Text",
                      icon: SpellCheckIcon,
                    },
                    {
                      key: "original",
                      label: "Original OCR",
                      icon: FileTextIcon,
                    },
                  ] as const
                ).map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveView(key)}
                    className={[
                      "flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-smooth",
                      activeView === key
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    ].join(" ")}
                    data-ocid={`extract.${key}_tab`}
                  >
                    <Icon className="w-3 h-3" />
                    {label}
                  </button>
                ))}
              </div>

              <span className="text-xs text-muted-foreground ml-auto hidden sm:block">
                {activeView === "original"
                  ? "Read-only original"
                  : correctionMode === "auto"
                    ? "Auto-correct mode"
                    : "Manual editing mode"}
              </span>
            </div>

            {isLoading ? (
              <div className="editor-card p-4 space-y-2.5">
                {[100, 83, 91, 75, 88, 60].map((w) => (
                  <Skeleton
                    key={w}
                    className="h-4"
                    style={{ width: `${w}%` }}
                  />
                ))}
              </div>
            ) : activeView === "corrected" ? (
              <RichTextEditor
                value={correctedText || extractedText}
                onChange={setCorrectedText}
                correctionMode={correctionMode}
              />
            ) : (
              <RichTextEditor
                value={extractedText}
                onChange={setExtractedText}
                readOnly
              />
            )}
          </motion.div>

          {/* ── RIGHT: Export panel ── */}
          <motion.aside
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 }}
            className="space-y-4"
            id="export"
          >
            {/* Show export panel OR image editor CTA depending on source type */}
            {isImage ? (
              <div
                className="editor-card p-5 space-y-4"
                data-ocid="extract.image_cta_panel"
              >
                <div>
                  <h3 className="font-display font-semibold text-foreground">
                    Image Source
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Edit the original image to fix orientation, brightness, or
                    crop before re-extracting.
                  </p>
                </div>
                <Button
                  className="w-full gap-2"
                  onClick={() => navigate({ to: "/image-editor" })}
                  data-ocid="extract.go_image_editor_button"
                >
                  <ImageIcon className="w-4 h-4" />
                  Open Image Editor
                </Button>
                <Separator />
                <ExportPanel />
              </div>
            ) : (
              <ExportPanel />
            )}

            {/* Quick export shortcuts */}
            {!isImage && (
              <div
                className="editor-card p-4 space-y-3"
                data-ocid="extract.quick_export_panel"
              >
                <p className="text-xs font-semibold text-foreground uppercase tracking-wide">
                  Quick Export
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(["docx", "pdf", "xlsx"] as const).map((fmt) => {
                    const label = fmt.toUpperCase();
                    return (
                      <button
                        key={fmt}
                        type="button"
                        className="export-button justify-center text-xs py-2"
                        onClick={async () => {
                          const text = correctedText || extractedText;
                          const fn =
                            sessionFilename?.replace(/\.[^.]+$/, "") ||
                            "extracted";
                          try {
                            await doExport(fmt, text, fn, originalImageUrl);
                            toast.success(`Saved as ${label}`);
                          } catch {
                            toast.error("Export failed");
                          }
                        }}
                        data-ocid={`extract.quick_${fmt}_button`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      </div>
    </div>
  );
}
