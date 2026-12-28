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
          <Button variant="ghost" size="sm" data-testid="library-open-button" className="relative">
            <FolderOpen className="size-4" /> <span className="hidden sm:inline">Briefs</span>
            <span className="font-mono text-xs text-muted-foreground">{library.length}</span>
            {overdueBriefs > 0 && (
              <span
                data-testid="library-followup-badge"
                title={`${overdueBriefs} brief(s) need a follow-up`}
                className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-[#E11D48] font-mono text-[10px] font-bold text-white shadow-[0_0_12px_rgba(225,29,72,0.7)]"
              >
                {overdueBriefs}
              </span>
            )}
          </Button>
        }
      />
      <SheetContent side="right" data-testid="library-sheet" className="w-full border-border bg-[#0D1117] sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-heading text-xl">Saved briefs</SheetTitle>
          <SheetDescription>
            Saved in this browser. A red badge means high-priority questions have waited {FOLLOW_UP_DAYS}+ days for the
            client.
          </SheetDescription>
        </SheetHeader>
        <ul className="flex flex-col gap-2 overflow-y-auto px-4 pb-6">
          {library.length === 0 && <li className="text-sm text-muted-foreground">No saved briefs yet.</li>}
          {library.map((b) => {
            const overdue = overdueQuestions(b);
            const open = b.questions.filter((q) => !q.answered).length;
            return (
              <li
                key={b.id}
                data-testid="library-item"
                className={cn(
                  "group rounded-lg border bg-[#121824] p-3 transition-[border-color,transform] duration-150 hover:-translate-y-0.5",
                  overdue.length ? "border-[#E11D48]/60" : "border-border hover:border-primary/50",
                  b.id === currentId && "ring-1 ring-primary/60",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenBrief(b)}
                    data-testid="library-item-open"
                    className="flex-1 text-left"
                  >
                    <p className="font-heading font-semibold text-zinc-100">{b.title}</p>
                    <p className="mt-0.5 line-clamp-1 font-mono text-[11px] text-zinc-500">“{b.request}”</p>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Delete brief"
                    onClick={() => onDelete(b.id!)}
                    data-testid="library-item-delete"
                    className="text-zinc-500 opacity-50 hover:text-[#FB7185] group-hover:opacity-100"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400">
                  <span>{open} open question{open === 1 ? "" : "s"}</span>
                  <span>· {new Date(b.updatedAt ?? b.analysedAt).toLocaleDateString()}</span>
                  {overdue.length > 0 && (
                    <span
                      data-testid="library-item-followup-badge"
                      className="flex items-center gap-1 rounded bg-[#E11D48] px-1.5 py-0.5 font-bold text-white"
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
