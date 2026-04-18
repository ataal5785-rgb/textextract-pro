import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from "@tanstack/react-router";
import {
  CheckCircleIcon,
  ClockIcon,
  FileScanIcon,
  LoaderIcon,
  Trash2Icon,
} from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { useExtractionStore } from "../hooks/useExtractionStore";
import { useDeleteSession, useListSessions } from "../hooks/useQueries";
import { SessionStatus } from "../types";
import type { ExtractionSession } from "../types";

function statusBadge(status: SessionStatus) {
  switch (status) {
    case SessionStatus.complete:
      return (
        <Badge variant="default" className="text-xs gap-1">
          <CheckCircleIcon className="w-2.5 h-2.5" />
          Complete
        </Badge>
      );
    case SessionStatus.processing:
    case SessionStatus.pending:
      return (
        <Badge variant="secondary" className="text-xs gap-1">
          <LoaderIcon className="w-2.5 h-2.5 animate-spin" />
          Processing
        </Badge>
      );
    case SessionStatus.failed:
      return (
        <Badge variant="destructive" className="text-xs">
          Failed
        </Badge>
      );
    default:
      return null;
  }
}

function SessionRow({
  session,
  index,
  onOpen,
  onDelete,
}: {
  session: ExtractionSession;
  index: number;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const createdAt = new Date(Number(session.createdAt) / 1_000_000);
  const wordCount = (session.correctedText || session.extractedText)
    .split(" ")
    .filter(Boolean).length;

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="editor-card p-4 flex items-center gap-4 group cursor-pointer hover:border-primary/30 hover:shadow-sm transition-smooth w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-1"
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      data-ocid={`sessions.item.${index + 1}`}
    >
      <div className="w-9 h-9 rounded-md bg-secondary flex items-center justify-center shrink-0">
        <FileScanIcon className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">
          {session.filename}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <ClockIcon className="w-3 h-3" />
            {createdAt.toLocaleDateString()}
          </span>
          {wordCount > 0 && (
            <span className="text-xs text-muted-foreground">
              {wordCount} words
            </span>
          )}
          <Badge variant="outline" className="text-[10px] font-mono">
            {session.mimeType.split("/")[1]?.toUpperCase() ?? session.mimeType}
          </Badge>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {statusBadge(session.status)}
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-smooth"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          aria-label="Delete session"
          data-ocid={`sessions.delete_button.${index + 1}`}
        >
          <Trash2Icon className="w-3.5 h-3.5" />
        </Button>
      </div>
    </motion.button>
  );
}

export default function SessionsPage() {
  const navigate = useNavigate();
  const { data: sessions, isLoading } = useListSessions(50);
  const deleteSession = useDeleteSession();
  const {
    setCurrentSessionId,
    setExtractedText,
    setCorrectedText,
    setSessionFilename,
    setSessionMimeType,
  } = useExtractionStore();

  const handleOpen = (session: ExtractionSession) => {
    setCurrentSessionId(session.id);
    setExtractedText(session.extractedText);
    setCorrectedText(session.correctedText);
    setSessionFilename(session.filename);
    setSessionMimeType(session.mimeType);
    navigate({ to: "/extract" });
  };

  const handleDelete = async (session: ExtractionSession) => {
    try {
      await deleteSession.mutateAsync(session.id);
      toast.success(`Deleted "${session.filename}"`);
    } catch {
      toast.error("Failed to delete session");
    }
  };

  return (
    <div className="flex-1 bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div>
            <h1 className="font-display font-bold text-xl text-foreground">
              Extraction History
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              All your previously extracted documents
            </p>
          </div>
          <Button
            onClick={() => navigate({ to: "/" })}
            size="sm"
            className="gap-1.5"
            data-ocid="sessions.new_extraction_button"
          >
            <FileScanIcon className="w-3.5 h-3.5" />
            New Extraction
          </Button>
        </motion.div>

        <div className="space-y-2" data-ocid="sessions.list">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton
              <div key={i} className="editor-card p-4 flex items-center gap-4">
                <Skeleton className="w-9 h-9 rounded-md" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            ))
          ) : sessions && sessions.length > 0 ? (
            sessions.map((session, i) => (
              <SessionRow
                key={session.id.toString()}
                session={session}
                index={i}
                onOpen={() => handleOpen(session)}
                onDelete={() => handleDelete(session)}
              />
            ))
          ) : (
            <div
              className="editor-card p-12 flex flex-col items-center gap-3 text-center"
              data-ocid="sessions.empty_state"
            >
              <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center">
                <FileScanIcon className="w-6 h-6 text-muted-foreground" />
              </div>
              <div className="space-y-1">
                <p className="font-display font-semibold text-foreground">
                  No extractions yet
                </p>
                <p className="text-sm text-muted-foreground">
                  Upload a document to get started
                </p>
              </div>
              <Button
                onClick={() => navigate({ to: "/" })}
                size="sm"
                data-ocid="sessions.start_button"
              >
                Upload a Document
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
