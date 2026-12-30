import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink, FileText, Loader2, Send, Table2 } from "lucide-react";
import { toast } from "sonner";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toExportPayload } from "@/lib/brief/exportBrief";
import type {
  Brief,
  NotionBoardSaveRequest,
  NotionBoardSaveResponse,
  NotionExportRequest,
  NotionExportResponse,
  NotionParentsResponse,
} from "@/lib/brief/types";

const errText = (err: unknown, fallback: string) => {
  const d = err instanceof ApiError ? (err.body as { detail?: unknown } | null)?.detail : null;
  return typeof d === "string" ? d : fallback;
};

interface Props {
  brief: Brief;
  /** Called after a board save so the brief remembers its Notion row (re-saves update it). */
  onBoardSaved: (rowId: string, url: string) => void;
}

type Mode = "board" | "page";
interface Result {
  url: string;
  label: string;
  boardUrl?: string;
}

export default function NotionExportDialog({ brief, onBoardSaved }: Props) {
  const [open, setOpen] = useState(false);
  const [parentId, setParentId] = useState("");
  const [mode, setMode] = useState<Mode>("board");
  const [result, setResult] = useState<Result | null>(null);

  const parents = useQuery({
    queryKey: ["notion-parents"],
    queryFn: () => apiGet<NotionParentsResponse>("/notion/parents"),
    enabled: open,
    staleTime: 60_000,
  });
  const list = parents.data?.parents ?? [];
  const chosen = parentId || list[0]?.id || "";

  const send = useMutation({
    mutationFn: async (): Promise<Result> => {
      if (mode === "board") {
        const res = await apiPost<NotionBoardSaveResponse>("/notion/board/save", {
          parent_id: chosen,
          row_id: brief.notionRowId ?? null,
          brief: toExportPayload(brief),
        } satisfies NotionBoardSaveRequest);
        onBoardSaved(res.row_id, res.url);
        return { url: res.url, label: res.created ? "Added to Projects board" : "Board row updated", boardUrl: res.database_url };
      }
      const res = await apiPost<NotionExportResponse>("/notion/export", {
        parent_id: chosen,
        brief: toExportPayload(brief),
      } satisfies NotionExportRequest);
      return { url: res.url, label: "Page created" };
    },
    onSuccess: (res) => {
      setResult(res);
      toast.success(`Notion: ${res.label}`);
    },
    onError: (err) => toast.error(errText(err, "Could not send to Notion.")),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setResult(null);
      }}
    >
      <DialogTrigger
        render={
          <Button size="sm" variant="secondary" data-testid="notion-export-open-button" className="h-9 px-3">
            <Send className="size-3.5" /> Notion
          </Button>
        }
      />
      <DialogContent data-testid="notion-export-dialog" className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading">Send brief to Notion</DialogTitle>
          <DialogDescription>
            Each brief carries the quoted request, labelled requirements, checklist and client questions as to-dos.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="flex flex-col gap-2">
            <a
              href={result.url}
              target="_blank"
              rel="noreferrer"
              data-testid="notion-export-result-link"
              className="flex items-center gap-2 rounded-lg border border-primary/50 bg-accent p-3 text-sm text-accent-foreground transition-colors duration-150 hover:bg-primary/20"
            >
              <ExternalLink className="size-4" /> {result.label}: open “{brief.title}”
            </a>
            {result.boardUrl && (
              <a
                href={result.boardUrl}
                target="_blank"
                rel="noreferrer"
                data-testid="notion-board-link"
                className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm text-ink-soft transition-colors duration-150 hover:border-primary/50"
              >
                <Table2 className="size-4 text-primary" /> Open the BriefReady Projects board
              </a>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2" role="radiogroup">
              {([
                ["board", Table2, "Projects board", brief.notionRowId ? "Updates this brief's row" : "One row per brief: deadline, budget, open questions"],
                ["page", FileText, "Single page", "A standalone page under the chosen page"],
              ] as const).map(([m, Icon, name, hint]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  data-testid={`notion-mode-${m}`}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-[border-color,background-color,box-shadow] duration-200",
                    mode === m
                      ? "border-primary/50 bg-primary/[0.1] shadow-[inset_0_1px_0_var(--pill-highlight),0_0_24px_-12px_var(--primary)]"
                      : "border-line/[0.08] bg-surface/[0.025] hover:border-primary/35 hover:bg-surface/[0.045]",
                  )}
                >
                  <span className="flex items-center gap-1.5 font-heading text-sm font-semibold text-ink">
                    <Icon className="size-4 text-primary" /> {name}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-ink-muted">{hint}</span>
                </button>
              ))}
            </div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              {mode === "board" ? "Keep the board under" : "Create it under"}
            </p>
            {parents.isLoading ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading your shared Notion pages…
              </p>
            ) : parents.isError ? (
              <p data-testid="notion-parents-error" className="text-sm text-bad-ink">
                {errText(parents.error, "Notion is unavailable right now.")}
              </p>
            ) : list.length === 0 ? (
              <p data-testid="notion-parents-empty" className="text-sm text-warn-ink">
                No shared Notion pages found. Reconnect Notion in the chat and select a page to share.
              </p>
            ) : (
              <Select value={chosen} onValueChange={(v: string) => setParentId(v)}>
                <SelectTrigger data-testid="notion-parent-select" className="w-full">
                  <SelectValue>{(v) => list.find((p) => p.id === v)?.title ?? "Choose a page"}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {list.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )}

        <DialogFooter>
          {!result && (
            <Button
              onClick={() => send.mutate()}
              disabled={!chosen || send.isPending}
              data-testid="notion-export-send-button"
            >
              {send.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}{" "}
              {mode === "board" ? (brief.notionRowId ? "Update board row" : "Save to board") : "Send to Notion"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
