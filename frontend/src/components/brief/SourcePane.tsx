import { useMemo } from "react";
import { Pencil, ScanSearch, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { quoteMatches } from "@/lib/brief/engine";
import { SAMPLES } from "@/lib/brief/samples";
import type { Brief, Label } from "@/lib/brief/types";
import { LABEL_META } from "./labels";
import HighlightedText from "./HighlightedText";

interface Props {
  request: string;
  onRequestChange: (v: string) => void;
  mode: "edit" | "review";
  brief: Brief | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAnalyse: () => void;
  onEdit: () => void;
}

export default function SourcePane(props: Props) {
  const { request, mode, brief, selectedId } = props;

  const located = useMemo(
    () => (brief ? brief.points.filter((p) => !p.sourceId && p.quote !== null && quoteMatches(brief.request, p)) : []),
    [brief],
  );

  return (
    <section
      data-testid="source-pane"
      className="flex flex-col gap-4 rounded-xl border border-border bg-card/90 p-5 shadow-2xl shadow-black/40 backdrop-blur lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)]"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            Step 1 · Client request
          </p>
          <h2 className="font-heading text-xl font-semibold tracking-tight text-zinc-100">
            {mode === "edit" ? "Paste the client's message" : "Original request (verbatim)"}
          </h2>
        </div>
        {mode === "review" && (
          <Button variant="outline" size="sm" onClick={props.onEdit} data-testid="edit-request-button">
            <Pencil className="size-3.5" /> Edit request
          </Button>
        )}
      </div>

      {mode === "edit" ? (
        <>
          <Textarea
            data-testid="request-input-textarea"
            value={request}
            onChange={(e) => props.onRequestChange(e.target.value)}
            placeholder={'e.g. "Build a modern website quickly."\n\nPaste one chat message or email, exactly as the client sent it.'}
            className="min-h-[260px] flex-1 resize-y border-input bg-[#0D1117] font-mono text-sm leading-relaxed text-zinc-200 placeholder:text-zinc-500 focus-visible:ring-primary/60"
          />
          <div>
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              No message handy? Try a sample
            </p>
            <div className="flex flex-wrap gap-2">
              {SAMPLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`sample-request-${s.id}`}
                  onClick={() => props.onRequestChange(s.text)}
                  className="rounded-full border border-border bg-secondary/60 px-3 py-1 font-mono text-xs text-zinc-300 transition-colors duration-150 hover:border-primary/60 hover:bg-accent hover:text-accent-foreground"
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
          <Button
            data-testid="analyze-request-button"
            size="lg"
            onClick={props.onAnalyse}
            disabled={request.trim().length < 3}
            className="h-12 w-full gap-2 text-base font-semibold shadow-[0_0_24px_rgba(34,197,94,0.35)] transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_36px_rgba(34,197,94,0.55)]"
          >
            <ScanSearch className="size-5" /> Analyse &amp; draft brief
          </Button>
          <p className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <Sparkles className="size-3 text-primary" /> Rules run in your browser. Your text is never sent anywhere
            unless you click AI assist.
          </p>
        </>
      ) : (
        brief && (
          <>
            <div
              data-testid="source-highlight-view"
              className="flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-[#0D1117] p-4 font-mono text-sm leading-7 text-zinc-300"
            >
              <HighlightedText
                text={brief.request}
                points={located}
                vague={brief.vagueHits}
                selectedId={selectedId}
                onSelect={props.onSelect}
              />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-muted-foreground">
              {(["confirmed", "unclear", "excluded"] as Label[]).map((l) => (
                <span key={l} className="flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", LABEL_META[l].dot)} /> {LABEL_META[l].name}
                </span>
              ))}
              <span className="underline decoration-[#EAB308] decoration-dotted underline-offset-4">vague term</span>
              <span>· Click any highlight to jump to its point</span>
            </div>
          </>
        )
      )}
    </section>
  );
}
