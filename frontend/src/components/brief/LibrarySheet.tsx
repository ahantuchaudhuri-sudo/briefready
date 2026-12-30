import { BellRing, FolderOpen, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { FOLLOW_UP_DAYS, overdueQuestions } from "@/lib/brief/followups";
import type { Brief } from "@/lib/brief/types";

interface Props {
  library: Brief[];
  currentId: string | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onOpenBrief: (b: Brief) => void;
  onDelete: (id: string) => void;
}

export default function LibrarySheet({ library, currentId, open, onOpenChange, onOpenBrief, onDelete }: Props) {
  const overdueBriefs = library.filter((b) => overdueQuestions(b).length > 0).length;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            data-testid="library-open-button"
            className="relative rounded-full border border-line/[0.08] bg-surface/[0.03] px-2.5 text-ink hover:border-line/[0.14] hover:bg-surface/[0.07] sm:px-3"
          >
            <FolderOpen className="size-4 text-ink-muted" /> <span className="hidden sm:inline">Briefs</span>
            <span className="flex min-w-5 items-center justify-center rounded-full bg-surface/[0.06] px-1.5 font-mono text-[10px] text-ink-muted">{library.length}</span>
            {overdueBriefs > 0 && (
              <span
                data-testid="library-followup-badge"
                title={`${overdueBriefs} brief(s) need a follow-up`}
                className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-bad font-mono text-[10px] font-bold text-bad-contrast shadow-[0_0_12px_-2px_var(--bad)]"
              >
                {overdueBriefs}
              </span>
            )}
          </Button>
        }
      />
      <SheetContent side="right" data-testid="library-sheet" className="w-full sm:max-w-md">
        <SheetHeader className="p-5 pb-3">
          <SheetTitle className="font-heading text-xl">Saved briefs</SheetTitle>
          <SheetDescription className="leading-relaxed">
            Saved in this browser. A red badge means high-priority questions have waited {FOLLOW_UP_DAYS}+ days for the
            client.
          </SheetDescription>
        </SheetHeader>
        <ul className="scroll-slim flex flex-col gap-2 overflow-y-auto px-5 pb-6">
          {library.length === 0 && <li className="text-sm text-muted-foreground">No saved briefs yet.</li>}
          {library.map((b) => {
            const overdue = overdueQuestions(b);
            const open = b.questions.filter((q) => !q.answered).length;
            return (
              <li
                key={b.id}
                data-testid="library-item"
                className={cn(
                  "glass-card group rounded-xl border bg-surface/[0.035] p-3.5 hover:bg-surface/[0.05]",
                  overdue.length ? "border-bad/50" : "border-line/[0.08] hover:border-primary/40",
                  b.id === currentId && "border-primary/40 bg-primary/[0.06] ring-1 ring-primary/45",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenBrief(b)}
                    data-testid="library-item-open"
                    className="min-w-0 flex-1 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  >
                    <p className="font-heading font-semibold text-ink">{b.title}</p>
                    <p className="mt-0.5 line-clamp-1 font-mono text-[11px] text-ink-muted">“{b.request}”</p>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Delete brief"
                    onClick={() => onDelete(b.id!)}
                    data-testid="library-item-delete"
                    className="text-ink-muted opacity-50 hover:text-bad-ink group-hover:opacity-100"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-muted">
                  <span>{open} open question{open === 1 ? "" : "s"}</span>
                  <span>· {new Date(b.updatedAt ?? b.analysedAt).toLocaleDateString()}</span>
                  {overdue.length > 0 && (
                    <span
                      data-testid="library-item-followup-badge"
                      className="flex items-center gap-1 rounded bg-bad px-1.5 py-0.5 font-bold text-bad-contrast"
                    >
                      <BellRing className="size-3" /> Follow up: {overdue.length} waiting {FOLLOW_UP_DAYS}+ days
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
