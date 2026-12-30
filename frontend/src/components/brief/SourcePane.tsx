import { useMemo } from "react";
import { motion } from "motion/react";
import { Pencil, ScanSearch, ShieldCheck, Sparkles } from "lucide-react";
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

const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

export default function SourcePane(props: Props) {
  const { request, mode, brief, selectedId } = props;

  const located = useMemo(
    () => (brief ? brief.points.filter((p) => !p.sourceId && p.quote !== null && quoteMatches(brief.request, p)) : []),
    [brief],
  );

  const canAnalyse = request.trim().length >= 3;

  return (
    <section
      data-testid="source-pane"
      className="glass-panel relative flex flex-col overflow-hidden rounded-2xl p-4 sm:p-5 lg:min-h-0 lg:flex-1"
    >
      <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-line/25 to-transparent" />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <span className="inline-flex size-5 items-center justify-center rounded-md border border-primary/25 bg-primary/10 text-[10px] font-bold tracking-normal text-primary">
              1
            </span>
            Client request
          </p>
          <h2 className="mt-2.5 font-heading text-xl font-semibold tracking-tight text-ink">
            {mode === "edit" ? "Paste the client's message" : "Original request (verbatim)"}
          </h2>
        </div>
        {mode === "review" && (
          <Button variant="outline" size="sm" onClick={props.onEdit} data-testid="edit-request-button" className="shrink-0">
            <Pencil className="size-3.5" /> Edit request
          </Button>
        )}
      </div>

      {mode === "edit" ? (
        <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3.5">
          <div className="relative flex min-h-[230px] flex-1 flex-col lg:min-h-[180px]">
            <Textarea
              data-testid="request-input-textarea"
              value={request}
              onChange={(e) => props.onRequestChange(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  if (canAnalyse) props.onAnalyse();
                }
              }}
              placeholder={'e.g. "Build a modern website quickly."\n\nPaste one chat message or email, exactly as the client sent it.'}
              className="glass-textarea min-h-[230px] flex-1 resize-y p-4 pb-10 font-mono text-[13px] leading-6 text-ink placeholder:text-ink-faint [field-sizing:fixed] lg:min-h-[180px] lg:resize-none"
            />
            <span className="pointer-events-none absolute right-3 bottom-2.5 font-mono text-[10px] text-ink-faint">
              {request.length > 0 ? `${request.length.toLocaleString()} chars` : `${IS_MAC ? "⌘" : "Ctrl"} + Enter to analyse`}
            </span>
          </div>

          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
              No message handy? Try a sample
            </p>
            <div className="flex flex-wrap gap-2">
              {SAMPLES.map((s) => (
                <motion.button
                  key={s.id}
                  type="button"
                  data-testid={`sample-request-${s.id}`}
                  onClick={() => props.onRequestChange(s.text)}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  className={cn(
                    "rounded-full border px-3 py-1.5 font-mono text-[11px] transition-colors duration-200",
                    request === s.text
                      ? "border-primary/50 bg-primary/[0.13] text-accent-foreground"
                      : "border-line/[0.09] bg-surface/[0.035] text-ink-soft hover:border-primary/40 hover:bg-primary/[0.08] hover:text-ink",
                  )}
                >
                  {s.name}
                </motion.button>
              ))}
            </div>
          </div>

          <Button
            data-testid="analyze-request-button"
            size="lg"
            onClick={props.onAnalyse}
            disabled={!canAnalyse}
            className="analyze-cta btn-glow h-12 w-full gap-2.5 rounded-xl px-4 text-[15px] font-semibold text-[#031208]"
          >
            <ScanSearch className="size-5" />
            <span>Analyse &amp; draft brief</span>
            <kbd className="pointer-events-none ml-auto hidden items-center rounded-md border border-black/15 bg-black/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-950/80 sm:inline-flex">
              {IS_MAC ? "⌘↵" : "Ctrl↵"}
            </kbd>
          </Button>

          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-ink-muted">
            <ShieldCheck className="mt-px size-3.5 shrink-0 text-primary/80" />
            <span>
              Rules run in your browser. Your text is never sent anywhere unless you click AI assist.
            </span>
          </p>
        </div>
      ) : (
        brief && (
          <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3">
            <div
              data-testid="source-highlight-view"
              className="glass-inset scroll-slim min-h-[230px] flex-1 overflow-y-auto rounded-xl p-4 font-mono text-[13px] leading-7 whitespace-pre-wrap text-ink-soft lg:min-h-[160px]"
            >
              <HighlightedText
                text={brief.request}
                points={located}
                vague={brief.vagueHits}
                selectedId={selectedId}
                onSelect={props.onSelect}
              />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[10px] text-ink-muted">
              {(["confirmed", "unclear", "excluded"] as Label[]).map((l) => (
                <span key={l} className="flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", LABEL_META[l].dot)} /> {LABEL_META[l].name}
                </span>
              ))}
              <span className="underline decoration-warn decoration-dotted underline-offset-4">vague term</span>
              <span className="flex items-center gap-1">
                <Sparkles className="size-2.5 text-primary/70" /> Click any highlight to jump to its point
              </span>
            </div>
          </div>
        )
      )}
    </section>
  );
}
