import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useNavigate } from "@tanstack/react-router";
import { Canvas, FabricImage, FabricText, PencilBrush, Rect } from "fabric";
import type { TPointerEventInfo } from "fabric";
import {
  ArrowLeft,
  Bold,
  Crop,
  Download,
  Eraser,
  FileScan,
  FlipHorizontal,
  FlipVertical,
  Italic,
  Minus,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Sun,
  TextCursorInput,
  Underline,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useExtractionStore } from "../hooks/useExtractionStore";

// ─── Types ────────────────────────────────────────────────────────────────────

type ActiveTool = "select" | "draw" | "erase" | "crop" | "text";

interface AdjustState {
  brightness: number;
  contrast: number;
  saturation: number;
}

interface TextOptions {
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string;
}

const FONT_FAMILIES = [
  "Space Grotesk",
  "Satoshi",
  "JetBrains Mono",
  "Arial",
  "Times New Roman",
  "Georgia",
  "Courier New",
];

const DEFAULT_ADJUST: AdjustState = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
};

// Canvas text default: near-black matching the design's foreground at oklch(0.18 0.015 230)
const CANVAS_TEXT_DEFAULT_COLOR = "#1e1e2e";

const DEFAULT_TEXT_OPTIONS: TextOptions = {
  fontFamily: "Space Grotesk",
  fontSize: 24,
  bold: false,
  italic: false,
  underline: false,
  color: CANVAS_TEXT_DEFAULT_COLOR,
};

// ─── SliderControl ─────────────────────────────────────────────────────────────

function SliderControl({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  ocid,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  ocid?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
        <span className="text-xs font-mono text-foreground bg-muted px-1.5 py-0.5 rounded">
          {value > 0 ? "+" : ""}
          {value}
          {unit}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
        data-ocid={ocid}
      />
    </div>
  );
}

// ─── ToolBtn ───────────────────────────────────────────────────────────────────

function ToolBtn({
  active,
  onClick,
  title,
  ocid,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  title: string;
  ocid?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      data-ocid={ocid}
      className={[
        "tool-button flex items-center gap-1 text-xs transition-smooth",
        active
          ? "bg-primary/15 text-primary border border-primary/30 shadow-inner"
          : "hover:bg-secondary/80",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function ImageEditorPage() {
  const navigate = useNavigate();
  const { originalImageUrl, sessionFilename, extractedText } =
    useExtractionStore();

  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const baseImageRef = useRef<FabricImage | null>(null);
  const cropRectRef = useRef<Rect | null>(null);

  // Undo/redo stacks (JSON snapshots)
  const undoStack = useRef<string[]>([]);
  const redoStack = useRef<string[]>([]);

  const [activeTool, setActiveTool] = useState<ActiveTool>("select");
  const [zoom, setZoom] = useState(100);
  const [isFlippedH, setIsFlippedH] = useState(false);
  const [isFlippedV, setIsFlippedV] = useState(false);
  const [showTextOverlay, setShowTextOverlay] = useState(false);
  const [cropLocked, setCropLocked] = useState(false);
  const [drawColor, setDrawColor] = useState("#2563eb");
  const [drawWidth, setDrawWidth] = useState(4);
  const [adjust, setAdjust] = useState<AdjustState>(DEFAULT_ADJUST);
  const [textOpts, setTextOpts] = useState<TextOptions>(DEFAULT_TEXT_OPTIONS);
  const [undoLen, setUndoLen] = useState(0);
  const [redoLen, setRedoLen] = useState(0);
  const [canvasReady, setCanvasReady] = useState(false);

  // ── Snapshot helpers ──────────────────────────────────────────────────────

  const saveSnapshot = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    const json = JSON.stringify(fc.toJSON());
    undoStack.current.push(json);
    if (undoStack.current.length > 50) undoStack.current.shift();
    redoStack.current = [];
    setUndoLen(undoStack.current.length);
    setRedoLen(0);
  }, []);

  const undo = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc || undoStack.current.length === 0) return;
    const currentJson = JSON.stringify(fc.toJSON());
    redoStack.current.push(currentJson);
    const prev = undoStack.current.pop()!;
    fc.loadFromJSON(JSON.parse(prev)).then(() => {
      fc.renderAll();
      setUndoLen(undoStack.current.length);
      setRedoLen(redoStack.current.length);
    });
  }, []);

  const redo = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc || redoStack.current.length === 0) return;
    const currentJson = JSON.stringify(fc.toJSON());
    undoStack.current.push(currentJson);
    const next = redoStack.current.pop()!;
    fc.loadFromJSON(JSON.parse(next)).then(() => {
      fc.renderAll();
      setUndoLen(undoStack.current.length);
      setRedoLen(redoStack.current.length);
    });
  }, []);

  // ── Init Fabric canvas ────────────────────────────────────────────────────

  useEffect(() => {
    const el = canvasElRef.current;
    if (!el || fabricRef.current) return;
    const fc = new Canvas(el, {
      selection: true,
      backgroundColor: "transparent",
    });
    fabricRef.current = fc;

    const handleModified = () => saveSnapshot();
    fc.on("object:modified", handleModified);
    fc.on("object:added", handleModified);

    return () => {
      fc.off("object:modified", handleModified);
      fc.off("object:added", handleModified);
      fc.dispose();
      fabricRef.current = null;
    };
  }, [saveSnapshot]);

  // ── Load base image ────────────────────────────────────────────────────────

  useEffect(() => {
    if (!originalImageUrl || !fabricRef.current) return;
    const fc = fabricRef.current;

    FabricImage.fromURL(originalImageUrl, { crossOrigin: "anonymous" }).then(
      (img) => {
        // Scale to fit max 800px wide
        const maxW = 800;
        const scale = img.width && img.width > maxW ? maxW / img.width : 1;
        img.set({
          left: 0,
          top: 0,
          scaleX: scale,
          scaleY: scale,
          selectable: false,
          evented: false,
          hasBorders: false,
          hasControls: false,
        });
        const w = (img.width ?? maxW) * scale;
        const h = (img.height ?? 600) * scale;
        fc.setDimensions({ width: w, height: h });
        fc.add(img);
        fc.sendObjectToBack(img);
        fc.renderAll();
        baseImageRef.current = img;
        undoStack.current = [];
        redoStack.current = [];
        setUndoLen(0);
        setRedoLen(0);
        setCanvasReady(true);
      },
    );
  }, [originalImageUrl]);

  // ── Apply image adjustments via CSS filter ─────────────────────────────────

  useEffect(() => {
    const el = canvasElRef.current;
    if (!el) return;
    const b = 1 + adjust.brightness / 100;
    const c = 1 + adjust.contrast / 100;
    const s = 1 + adjust.saturation / 100;
    el.style.filter = `brightness(${b}) contrast(${c}) saturate(${s})`;
  }, [adjust]);

  // ── Zoom ───────────────────────────────────────────────────────────────────

  useEffect(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    fc.setZoom(zoom / 100);
    const img = baseImageRef.current;
    if (img) {
      const w = (img.width ?? 800) * (img.scaleX ?? 1) * (zoom / 100);
      const h = (img.height ?? 600) * (img.scaleY ?? 1) * (zoom / 100);
      fc.setDimensions({ width: w, height: h });
    }
    fc.renderAll();
  }, [zoom]);

  // ── Flip image ─────────────────────────────────────────────────────────────

  useEffect(() => {
    const img = baseImageRef.current;
    if (!img) return;
    img.set({ flipX: isFlippedH, flipY: isFlippedV });
    fabricRef.current?.renderAll();
  }, [isFlippedH, isFlippedV]);

  // ── Active tool → Fabric mode ──────────────────────────────────────────────

  useEffect(() => {
    const fc = fabricRef.current;
    if (!fc) return;

    // Remove existing crop rect if switching away
    if (activeTool !== "crop" && cropRectRef.current) {
      fc.remove(cropRectRef.current);
      cropRectRef.current = null;
      fc.renderAll();
    }

    if (activeTool === "draw") {
      fc.isDrawingMode = true;
      fc.freeDrawingBrush = new PencilBrush(fc);
      fc.freeDrawingBrush.color = drawColor;
      fc.freeDrawingBrush.width = drawWidth;
    } else if (activeTool === "erase") {
      fc.isDrawingMode = true;
      fc.freeDrawingBrush = new PencilBrush(fc);
      // White eraser approximation
      fc.freeDrawingBrush.color = "rgba(255,255,255,1)";
      fc.freeDrawingBrush.width = drawWidth * 3;
    } else {
      fc.isDrawingMode = false;
    }
  }, [activeTool, drawColor, drawWidth]);

  // ── Keep draw brush color/width in sync while in draw mode ────────────────

  useEffect(() => {
    const fc = fabricRef.current;
    if (!fc || activeTool !== "draw" || !fc.freeDrawingBrush) return;
    fc.freeDrawingBrush.color = drawColor;
    fc.freeDrawingBrush.width = drawWidth;
  }, [drawColor, drawWidth, activeTool]);

  // ── Click to add text ──────────────────────────────────────────────────────

  useEffect(() => {
    const fc = fabricRef.current;
    if (!fc) return;

    const handleMouseDown = (e: TPointerEventInfo) => {
      if (activeTool !== "text") return;
      const p = e.scenePoint;
      const t = new FabricText("Double-click to edit", {
        left: p.x,
        top: p.y,
        fontFamily: textOpts.fontFamily,
        fontSize: textOpts.fontSize,
        fontWeight: textOpts.bold ? "bold" : "normal",
        fontStyle: textOpts.italic ? "italic" : "normal",
        underline: textOpts.underline,
        fill: textOpts.color,
        editable: true,
      });
      fc.add(t);
      fc.setActiveObject(t);
      fc.renderAll();
      setActiveTool("select");
    };

    fc.on("mouse:down", handleMouseDown);
    return () => {
      fc.off("mouse:down", handleMouseDown);
    };
  }, [activeTool, textOpts]);

  // ── Text overlay toggle ────────────────────────────────────────────────────

  const textOverlayRef = useRef<FabricText | null>(null);

  useEffect(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    if (showTextOverlay && extractedText) {
      if (textOverlayRef.current) fc.remove(textOverlayRef.current);
      const t = new FabricText(extractedText.slice(0, 500), {
        left: 10,
        top: 10,
        fontSize: 13,
        fontFamily: "JetBrains Mono",
        fill: "rgba(0,80,180,0.85)",
        backgroundColor: "rgba(220,235,255,0.7)",
        selectable: true,
        editable: false,
        opacity: 0.9,
      });
      fc.add(t);
      textOverlayRef.current = t;
    } else {
      if (textOverlayRef.current) {
        fc.remove(textOverlayRef.current);
        textOverlayRef.current = null;
      }
    }
    fc.renderAll();
  }, [showTextOverlay, extractedText]);

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        undo();
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === "y" || (e.shiftKey && e.key === "z"))
      ) {
        e.preventDefault();
        redo();
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        const fc = fabricRef.current;
        if (!fc) return;
        const obj = fc.getActiveObject();
        if (obj && obj !== baseImageRef.current) {
          saveSnapshot();
          fc.remove(obj);
          fc.renderAll();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [undo, redo, saveSnapshot]);

  // ── Rotate ─────────────────────────────────────────────────────────────────

  const rotateImage = useCallback(
    (dir: "cw" | "ccw") => {
      const fc = fabricRef.current;
      const img = baseImageRef.current;
      if (!fc || !img) return;
      saveSnapshot();
      const current = img.angle ?? 0;
      img.set({ angle: (current + (dir === "cw" ? 90 : -90) + 360) % 360 });
      fc.renderAll();
    },
    [saveSnapshot],
  );

  // ── Crop apply ─────────────────────────────────────────────────────────────

  const startCrop = useCallback(() => {
    const fc = fabricRef.current;
    const img = baseImageRef.current;
    if (!fc || !img) return;
    if (cropRectRef.current) {
      fc.remove(cropRectRef.current);
      cropRectRef.current = null;
    }
    const w = (img.width ?? 400) * (img.scaleX ?? 1) * 0.6;
    const h = (img.height ?? 300) * (img.scaleY ?? 1) * 0.6;
    const rect = new Rect({
      left: 40,
      top: 40,
      width: w,
      height: h,
      fill: "rgba(0,120,220,0.08)",
      stroke: "rgba(0,120,220,0.85)",
      strokeWidth: 2,
      strokeDashArray: [6, 4],
      selectable: true,
      hasControls: true,
      lockRotation: true,
      cornerStyle: "circle",
      cornerColor: "#2563eb",
      transparentCorners: false,
    });
    if (cropLocked) {
      rect.set({ lockScalingFlip: true });
    }
    fc.add(rect);
    fc.setActiveObject(rect);
    cropRectRef.current = rect;
    fc.renderAll();
    setActiveTool("crop");
    toast.info(
      "Drag the blue rectangle to select crop area, then click Apply Crop",
    );
  }, [cropLocked]);

  const applyCrop = useCallback(() => {
    const fc = fabricRef.current;
    const cr = cropRectRef.current;
    const img = baseImageRef.current;
    if (!fc || !cr || !img) {
      toast.error("No crop selection active");
      return;
    }
    saveSnapshot();
    const crBounds = cr.getBoundingRect();
    // Create offscreen canvas to rasterize crop region
    const offscreen = document.createElement("canvas");
    offscreen.width = crBounds.width;
    offscreen.height = crBounds.height;
    const ctx = offscreen.getContext("2d");
    if (!ctx) return;
    // Draw current fabric canvas clipped
    const mainEl = canvasElRef.current;
    if (mainEl) {
      ctx.drawImage(
        mainEl,
        crBounds.left,
        crBounds.top,
        crBounds.width,
        crBounds.height,
        0,
        0,
        crBounds.width,
        crBounds.height,
      );
    }
    const croppedUrl = offscreen.toDataURL();
    // Replace base image
    FabricImage.fromURL(croppedUrl).then((newImg) => {
      fc.remove(img);
      fc.remove(cr);
      cropRectRef.current = null;
      const scale = 1;
      newImg.set({
        left: 0,
        top: 0,
        scaleX: scale,
        scaleY: scale,
        selectable: false,
        evented: false,
        hasBorders: false,
        hasControls: false,
      });
      fc.setDimensions({
        width: crBounds.width,
        height: crBounds.height,
      });
      fc.add(newImg);
      fc.sendObjectToBack(newImg);
      baseImageRef.current = newImg;
      fc.renderAll();
      setActiveTool("select");
      toast.success("Crop applied");
    });
  }, [saveSnapshot]);

  // ── Reset ──────────────────────────────────────────────────────────────────

  const resetCanvas = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    const objects = fc.getObjects();
    for (const obj of objects) {
      if (obj !== baseImageRef.current) fc.remove(obj);
    }
    if (baseImageRef.current) {
      baseImageRef.current.set({ angle: 0, flipX: false, flipY: false });
    }
    setAdjust(DEFAULT_ADJUST);
    setIsFlippedH(false);
    setIsFlippedV(false);
    setZoom(100);
    setActiveTool("select");
    cropRectRef.current = null;
    undoStack.current = [];
    redoStack.current = [];
    setUndoLen(0);
    setRedoLen(0);
    fc.renderAll();
    toast.success("Canvas reset to original");
  }, []);

  // ── Download ───────────────────────────────────────────────────────────────

  const handleDownload = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    const dataUrl = fc.toDataURL({ format: "png", multiplier: 1 });
    const name = sessionFilename?.replace(/\.[^.]+$/, "") ?? "edited-image";
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${name}-edited.png`;
    a.click();
    toast.success("Image downloaded as PNG");
  }, [sessionFilename]);

  // ── Delete selected ────────────────────────────────────────────────────────

  const deleteSelected = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    const obj = fc.getActiveObject();
    if (obj && obj !== baseImageRef.current) {
      saveSnapshot();
      fc.remove(obj);
      fc.renderAll();
    }
  }, [saveSnapshot]);

  // ─── Empty state ───────────────────────────────────────────────────────────

  if (!originalImageUrl) {
    return (
      <div
        className="flex-1 flex flex-col items-center justify-center gap-4 py-20"
        data-ocid="image_editor.empty_state"
      >
        <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center">
          <FileScan className="w-8 h-8 text-muted-foreground" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="font-display font-semibold text-foreground">
            No image loaded
          </h2>
          <p className="text-sm text-muted-foreground">
            Upload an image file to open the editor
          </p>
        </div>
        <Button
          onClick={() => navigate({ to: "/" })}
          data-ocid="image_editor.go_upload_button"
        >
          Upload an Image
        </Button>
      </div>
    );
  }

  // ─── Main UI ───────────────────────────────────────────────────────────────

  return (
    <div className="flex-1 bg-background min-h-screen">
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 py-4 space-y-4">
        {/* ── Page header ── */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between flex-wrap gap-3"
        >
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate({ to: "/" })}
              className="h-8 w-8"
              aria-label="Go back"
              data-ocid="image_editor.back_button"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="font-display font-bold text-lg text-foreground">
                Image Editor
              </h1>
              <p className="text-xs text-muted-foreground">
                Edit, annotate, and enhance your image
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={undo}
              disabled={undoLen === 0}
              data-ocid="image_editor.undo_button"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Undo
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={redo}
              disabled={redoLen === 0}
              data-ocid="image_editor.redo_button"
            >
              <Redo2 className="w-3.5 h-3.5" />
              Redo
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={resetCanvas}
              className="gap-1.5 text-xs"
              data-ocid="image_editor.reset_button"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownload}
              className="gap-1.5 text-xs"
              data-ocid="image_editor.download_button"
            >
              <Download className="w-3.5 h-3.5" />
              Download PNG
            </Button>
            <Button
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => navigate({ to: "/extract" })}
              data-ocid="image_editor.extract_button"
            >
              <FileScan className="w-3.5 h-3.5" />
              View Extracted Text
            </Button>
          </div>
        </motion.div>

        {/* ── Main layout ── */}
        <div className="grid xl:grid-cols-[1fr_300px] gap-4">
          {/* ── Canvas panel ── */}
          <div className="editor-card overflow-hidden flex flex-col">
            {/* Toolbar strip */}
            <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 bg-secondary/40 border-b border-border">
              {/* Transform group */}
              <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide px-1">
                Transform
              </span>
              <ToolBtn
                title="Rotate left 90°"
                ocid="image_editor.rotate_ccw_button"
                onClick={() => rotateImage("ccw")}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">CCW</span>
              </ToolBtn>
              <ToolBtn
                title="Rotate right 90°"
                ocid="image_editor.rotate_cw_button"
                onClick={() => rotateImage("cw")}
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">CW</span>
              </ToolBtn>
              <ToolBtn
                title="Flip horizontal"
                ocid="image_editor.flip_h_button"
                onClick={() => {
                  saveSnapshot();
                  setIsFlippedH((f) => !f);
                }}
                active={isFlippedH}
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Flip H</span>
              </ToolBtn>
              <ToolBtn
                title="Flip vertical"
                ocid="image_editor.flip_v_button"
                onClick={() => {
                  saveSnapshot();
                  setIsFlippedV((f) => !f);
                }}
                active={isFlippedV}
              >
                <FlipVertical className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Flip V</span>
              </ToolBtn>

              <Separator orientation="vertical" className="h-5 mx-1" />

              {/* Crop */}
              <ToolBtn
                title="Start crop selection"
                ocid="image_editor.crop_button"
                active={activeTool === "crop"}
                onClick={startCrop}
              >
                <Crop className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Crop</span>
              </ToolBtn>
              {activeTool === "crop" && (
                <Button
                  size="sm"
                  className="h-7 text-xs gap-1"
                  onClick={applyCrop}
                  data-ocid="image_editor.apply_crop_button"
                >
                  Apply Crop
                </Button>
              )}
              <div className="flex items-center gap-1 text-xs">
                <Switch
                  checked={cropLocked}
                  onCheckedChange={setCropLocked}
                  id="crop-lock"
                  data-ocid="image_editor.crop_lock_toggle"
                  className="scale-75"
                />
                <Label
                  htmlFor="crop-lock"
                  className="text-[10px] text-muted-foreground cursor-pointer"
                >
                  Lock ratio
                </Label>
              </div>

              <Separator orientation="vertical" className="h-5 mx-1" />

              {/* Drawing */}
              <ToolBtn
                title="Freehand draw"
                ocid="image_editor.draw_toggle"
                active={activeTool === "draw"}
                onClick={() =>
                  setActiveTool(activeTool === "draw" ? "select" : "draw")
                }
              >
                <Pencil className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Draw</span>
              </ToolBtn>
              <ToolBtn
                title="Eraser"
                ocid="image_editor.eraser_toggle"
                active={activeTool === "erase"}
                onClick={() =>
                  setActiveTool(activeTool === "erase" ? "select" : "erase")
                }
              >
                <Eraser className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Erase</span>
              </ToolBtn>

              {/* Text */}
              <ToolBtn
                title="Add text overlay (click on canvas)"
                ocid="image_editor.add_text_button"
                active={activeTool === "text"}
                onClick={() =>
                  setActiveTool(activeTool === "text" ? "select" : "text")
                }
              >
                <TextCursorInput className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Text</span>
              </ToolBtn>

              {/* Delete selected */}
              <ToolBtn
                title="Delete selected object (Delete key)"
                ocid="image_editor.delete_selected_button"
                onClick={deleteSelected}
              >
                <Minus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Del</span>
              </ToolBtn>

              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  className="tool-button p-1.5"
                  title="Zoom out"
                  onClick={() => setZoom((z) => Math.max(25, z - 10))}
                  data-ocid="image_editor.zoom_out_button"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono text-muted-foreground w-12 text-center">
                  {zoom}%
                </span>
                <button
                  type="button"
                  className="tool-button p-1.5"
                  title="Zoom in"
                  onClick={() => setZoom((z) => Math.min(200, z + 10))}
                  data-ocid="image_editor.zoom_in_button"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  className="tool-button p-1.5 text-xs"
                  title="Reset zoom"
                  onClick={() => setZoom(100)}
                  data-ocid="image_editor.zoom_reset_button"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Status badges */}
            {(activeTool !== "select" || !canvasReady) && (
              <div className="flex gap-2 px-3 py-1.5 bg-primary/5 border-b border-border/60">
                {activeTool === "draw" && (
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    <Pencil className="w-2.5 h-2.5" />
                    Drawing mode — click and drag to draw
                  </Badge>
                )}
                {activeTool === "erase" && (
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    <Eraser className="w-2.5 h-2.5" />
                    Eraser mode — drag over areas to erase
                  </Badge>
                )}
                {activeTool === "crop" && (
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    <Crop className="w-2.5 h-2.5" />
                    Crop mode — resize the selection, then Apply Crop
                  </Badge>
                )}
                {activeTool === "text" && (
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    <TextCursorInput className="w-2.5 h-2.5" />
                    Text mode — click on canvas to place text
                  </Badge>
                )}
                {!canvasReady && (
                  <Badge variant="outline" className="text-[10px]">
                    Loading image…
                  </Badge>
                )}
              </div>
            )}

            {/* Canvas scroll area */}
            <div
              className="overflow-auto bg-[repeating-conic-gradient(#e2e6f0_0%_25%,#f5f7fb_0%_50%)] bg-[length:24px_24px] flex-1 min-h-[400px] flex items-start justify-start p-4"
              data-ocid="image_editor.canvas_target"
            >
              <canvas
                ref={canvasElRef}
                className="rounded shadow-md block"
                style={{ imageRendering: "pixelated" }}
              />
            </div>

            {/* OCR text overlay toggle */}
            <div className="flex items-center gap-3 px-3 py-2 border-t border-border bg-muted/20">
              <Switch
                checked={showTextOverlay}
                onCheckedChange={setShowTextOverlay}
                id="text-overlay"
                data-ocid="image_editor.text_overlay_toggle"
              />
              <Label htmlFor="text-overlay" className="text-xs cursor-pointer">
                Show extracted text overlay on canvas
              </Label>
              {showTextOverlay && !extractedText && (
                <span className="text-xs text-muted-foreground ml-auto">
                  (no extracted text yet — run extraction first)
                </span>
              )}
            </div>
          </div>

          {/* ── Right panel: tool options ── */}
          <motion.div
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="flex flex-col gap-4"
          >
            <Tabs defaultValue="adjust" data-ocid="image_editor.tools_tabs">
              <TabsList className="w-full grid grid-cols-3 h-8">
                <TabsTrigger
                  value="adjust"
                  className="text-[11px]"
                  data-ocid="image_editor.adjust_tab"
                >
                  <Sun className="w-3 h-3 mr-1" /> Adjust
                </TabsTrigger>
                <TabsTrigger
                  value="draw"
                  className="text-[11px]"
                  data-ocid="image_editor.draw_tab"
                >
                  <Pencil className="w-3 h-3 mr-1" /> Draw
                </TabsTrigger>
                <TabsTrigger
                  value="text"
                  className="text-[11px]"
                  data-ocid="image_editor.text_tab"
                >
                  <TextCursorInput className="w-3 h-3 mr-1" /> Text
                </TabsTrigger>
              </TabsList>

              {/* ── Adjust tab ── */}
              <TabsContent
                value="adjust"
                className="editor-card p-4 space-y-5 mt-2"
              >
                <SliderControl
                  label="Brightness"
                  value={adjust.brightness}
                  min={-100}
                  max={100}
                  onChange={(v) => setAdjust((a) => ({ ...a, brightness: v }))}
                  ocid="image_editor.brightness_slider"
                />
                <SliderControl
                  label="Contrast"
                  value={adjust.contrast}
                  min={-100}
                  max={100}
                  onChange={(v) => setAdjust((a) => ({ ...a, contrast: v }))}
                  ocid="image_editor.contrast_slider"
                />
                <SliderControl
                  label="Saturation"
                  value={adjust.saturation}
                  min={-100}
                  max={100}
                  onChange={(v) => setAdjust((a) => ({ ...a, saturation: v }))}
                  ocid="image_editor.saturation_slider"
                />
                <Separator />
                <p className="text-xs font-medium text-muted-foreground">
                  Quick Presets
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      label: "Auto Enhance",
                      adj: { brightness: 10, contrast: 15, saturation: 5 },
                    },
                    {
                      label: "High Contrast",
                      adj: { brightness: 0, contrast: 60, saturation: -20 },
                    },
                    {
                      label: "Grayscale",
                      adj: { brightness: 0, contrast: 10, saturation: -100 },
                    },
                    {
                      label: "Sharpen Text",
                      adj: { brightness: 5, contrast: 40, saturation: -10 },
                    },
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.label}
                      onClick={() => setAdjust(p.adj)}
                      className="tool-button text-[11px] flex-col items-center py-2 gap-1 h-auto"
                      data-ocid={`image_editor.preset_${p.label.toLowerCase().replace(/\s/g, "_")}_button`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs"
                  onClick={() => setAdjust(DEFAULT_ADJUST)}
                  data-ocid="image_editor.reset_adjustments_button"
                >
                  Reset Adjustments
                </Button>
              </TabsContent>

              {/* ── Draw tab ── */}
              <TabsContent
                value="draw"
                className="editor-card p-4 space-y-5 mt-2"
              >
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant={activeTool === "draw" ? "default" : "outline"}
                    className="flex-1 text-xs gap-1"
                    onClick={() =>
                      setActiveTool(activeTool === "draw" ? "select" : "draw")
                    }
                    data-ocid="image_editor.draw_mode_button"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    {activeTool === "draw" ? "Stop Drawing" : "Start Drawing"}
                  </Button>
                  <Button
                    size="sm"
                    variant={activeTool === "erase" ? "default" : "outline"}
                    className="flex-1 text-xs gap-1"
                    onClick={() =>
                      setActiveTool(activeTool === "erase" ? "select" : "erase")
                    }
                    data-ocid="image_editor.eraser_mode_button"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    {activeTool === "erase" ? "Stop Erasing" : "Eraser"}
                  </Button>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Palette className="w-3 h-3" />
                      Draw Color
                    </Label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-muted-foreground">
                        {drawColor}
                      </span>
                      <input
                        type="color"
                        value={drawColor}
                        onChange={(e) => setDrawColor(e.target.value)}
                        className="w-7 h-7 rounded cursor-pointer border border-border"
                        data-ocid="image_editor.draw_color_picker"
                      />
                    </div>
                  </div>
                  <div className="flex gap-1 flex-wrap">
                    {[
                      "#2563eb",
                      "#dc2626",
                      "#16a34a",
                      "#f59e0b",
                      "#7c3aed",
                      "#000000",
                      "#ffffff",
                    ].map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`w-6 h-6 rounded-full border-2 transition-smooth ${drawColor === c ? "border-primary scale-110" : "border-transparent"}`}
                        style={{ backgroundColor: c }}
                        onClick={() => setDrawColor(c)}
                        title={c}
                        data-ocid="image_editor.color_preset_button"
                      />
                    ))}
                  </div>
                </div>
                <SliderControl
                  label="Brush Width"
                  value={drawWidth}
                  min={1}
                  max={40}
                  unit="px"
                  onChange={setDrawWidth}
                  ocid="image_editor.draw_width_slider"
                />
                <div className="pt-1 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Quick Colors
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: "Blue", c: "#2563eb" },
                      { label: "Red", c: "#dc2626" },
                      { label: "Green", c: "#16a34a" },
                      { label: "Black", c: "#111111" },
                    ].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => setDrawColor(item.c)}
                        className="tool-button text-[10px] flex-col items-center py-1.5 h-auto gap-0.5"
                        data-ocid={`image_editor.quick_color_${item.label.toLowerCase()}_button`}
                      >
                        <div
                          className="w-4 h-4 rounded-full border border-border/60"
                          style={{ backgroundColor: item.c }}
                        />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </TabsContent>

              {/* ── Text tab ── */}
              <TabsContent
                value="text"
                className="editor-card p-4 space-y-4 mt-2"
              >
                <Button
                  size="sm"
                  variant={activeTool === "text" ? "default" : "outline"}
                  className="w-full text-xs gap-1.5"
                  onClick={() =>
                    setActiveTool(activeTool === "text" ? "select" : "text")
                  }
                  data-ocid="image_editor.add_text_mode_button"
                >
                  <TextCursorInput className="w-3.5 h-3.5" />
                  {activeTool === "text"
                    ? "Cancel (click to place)"
                    : "Add Text Box"}
                </Button>

                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">
                    Font Family
                  </Label>
                  <Select
                    value={textOpts.fontFamily}
                    onValueChange={(v) =>
                      setTextOpts((o) => ({ ...o, fontFamily: v }))
                    }
                    data-ocid="image_editor.font_family_select"
                  >
                    <SelectTrigger
                      className="h-8 text-xs"
                      data-ocid="image_editor.font_family_select"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FONT_FAMILIES.map((f) => (
                        <SelectItem
                          key={f}
                          value={f}
                          className="text-xs"
                          style={{ fontFamily: f }}
                        >
                          {f}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <SliderControl
                  label="Font Size"
                  value={textOpts.fontSize}
                  min={8}
                  max={120}
                  unit="px"
                  onChange={(v) => setTextOpts((o) => ({ ...o, fontSize: v }))}
                  ocid="image_editor.font_size_slider"
                />

                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Style</Label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setTextOpts((o) => ({ ...o, bold: !o.bold }))
                      }
                      className={`tool-button flex-1 justify-center font-bold ${textOpts.bold ? "bg-primary/15 text-primary border border-primary/30" : ""}`}
                      data-ocid="image_editor.bold_toggle"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTextOpts((o) => ({ ...o, italic: !o.italic }))
                      }
                      className={`tool-button flex-1 justify-center italic ${textOpts.italic ? "bg-primary/15 text-primary border border-primary/30" : ""}`}
                      data-ocid="image_editor.italic_toggle"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTextOpts((o) => ({ ...o, underline: !o.underline }))
                      }
                      className={`tool-button flex-1 justify-center underline ${textOpts.underline ? "bg-primary/15 text-primary border border-primary/30" : ""}`}
                      data-ocid="image_editor.underline_toggle"
                    >
                      <Underline className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Palette className="w-3 h-3" />
                      Text Color
                    </Label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-muted-foreground">
                        {textOpts.color}
                      </span>
                      <input
                        type="color"
                        value={textOpts.color}
                        onChange={(e) =>
                          setTextOpts((o) => ({ ...o, color: e.target.value }))
                        }
                        className="w-7 h-7 rounded cursor-pointer border border-border"
                        data-ocid="image_editor.text_color_picker"
                      />
                    </div>
                  </div>
                </div>

                <Separator />
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Click{" "}
                  <span className="font-medium text-foreground">
                    Add Text Box
                  </span>
                  , then click anywhere on the image. Double-click placed text
                  to edit it. Use{" "}
                  <kbd className="text-[10px] bg-muted px-1 rounded">
                    Delete
                  </kbd>{" "}
                  to remove selected.
                </p>
              </TabsContent>
            </Tabs>

            {/* Zoom panel */}
            <div className="editor-card p-4 space-y-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Zoom & View
              </p>
              <SliderControl
                label="Zoom"
                value={zoom}
                min={25}
                max={200}
                unit="%"
                onChange={setZoom}
                ocid="image_editor.zoom_slider"
              />
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 text-xs"
                  onClick={() => setZoom(100)}
                  data-ocid="image_editor.zoom_100_button"
                >
                  100%
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 text-xs"
                  onClick={() => setZoom(50)}
                  data-ocid="image_editor.zoom_50_button"
                >
                  50%
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 text-xs"
                  onClick={() => setZoom(150)}
                  data-ocid="image_editor.zoom_150_button"
                >
                  150%
                </Button>
              </div>
            </div>

            {/* Info card */}
            <div className="editor-card p-4 space-y-2 bg-primary/5">
              <p className="text-xs font-semibold text-foreground">
                Keyboard shortcuts
              </p>
              <dl className="space-y-1">
                {[
                  ["Ctrl+Z", "Undo"],
                  ["Ctrl+Y", "Redo"],
                  ["Delete", "Remove selected"],
                  ["Ctrl+Shift+Z", "Redo (alt)"],
                ].map(([key, desc]) => (
                  <div key={key} className="flex justify-between items-center">
                    <kbd className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono">
                      {key}
                    </kbd>
                    <span className="text-[10px] text-muted-foreground">
                      {desc}
                    </span>
                  </div>
                ))}
              </dl>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
