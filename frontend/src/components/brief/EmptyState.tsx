import {
  ArrowRight,
  CheckCircle2,
  ClipboardCopy,
  Crosshair,
  FileSearch,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  SplitSquareHorizontal,
} from "lucide-react";
import { motion, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { cn } from "@/lib/utils";
import { LABEL_META } from "./labels";

const STEPS = [
  { icon: ClipboardCopy, title: "Paste request", body: "One chat message or email, nothing else to fill in." },
  { icon: ScanSearch, title: "Analyse & cite", body: "Rules extract facts and flag vague words, each with its exact source." },
  { icon: SplitSquareHorizontal, title: "Review side-by-side", body: "Click any point to see the client's words highlighted." },
  { icon: FileSearch, title: "Edit & send", body: "Fix any label, then copy the brief and questions in one click." },
];

const PREVIEW_ROWS = [
  { label: "confirmed" as const, text: "5-page marketing site" },
  { label: "unclear" as const, text: "“Make it feel modern”" },
  { label: "missing" as const, text: "Budget and launch date" },
  { label: "excluded" as const, text: "Online store checkout" },
];

function PreviewStack({ progress }: { progress: MotionValue<number> }) {
  const reduce = useReducedMotion();
  const backY = useTransform(progress, [0, 1], reduce ? [0, 0] : [8, -20]);
  const midY = useTransform(progress, [0, 1], reduce ? [0, 0] : [4, -9]);
  const frontY = useTransform(progress, [0, 1], reduce ? [0, 0] : [0, 6]);

  return (
    <div className="relative mx-auto h-[292px] w-full max-w-[344px] select-none" aria-hidden="true">
      <div className="preview-glow" />

      {/* Back layer: the raw client request */}
      <motion.div style={{ y: backY }} className="absolute top-0 right-0 w-[72%] rotate-[3deg]">
        <div className="preview-sheet preview-sheet--back px-4 py-3.5 opacity-80">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-ink-muted">Client request</p>
          <div className="mt-3 space-y-2">
            <div className="preview-skeleton w-[88%]" />
            <div className="preview-skeleton w-[72%]" />
            <div className="preview-skeleton w-[81%]" />
          </div>
        </div>
      </motion.div>

      {/* Mid layer: deliverables checklist */}
      <motion.div style={{ y: midY }} className="absolute top-[56px] left-[-2%] w-[60%] -rotate-[4deg]">
        <div className="preview-float preview-float--mid">
          <div className="preview-sheet preview-sheet--mid px-3.5 py-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-muted">
                <Sparkles className="size-3 text-primary" /> Deliverables
              </span>
              <span className="font-mono text-[9px] text-ink-muted">2/4</span>
            </div>
            <div className="mt-2 space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] text-ink-soft">
                <span className="flex size-3.5 items-center justify-center rounded-[4px] bg-primary text-primary-foreground">
                  <CheckCircle2 className="size-2.5" />
                </span>
                Sitemap
              </div>
              <div className="flex items-center gap-2 text-[11px] text-ink-soft">
                <span className="flex size-3.5 items-center justify-center rounded-[4px] bg-primary text-primary-foreground">
                  <CheckCircle2 className="size-2.5" />
                </span>
                Homepage design
              </div>
              <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                <span className="size-3.5 rounded-[4px] border border-line/20" />
                Copywriting
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Front layer: the sorted brief */}
      <motion.div style={{ y: frontY }} className="absolute right-0 bottom-0 w-[86%] rotate-[1.5deg]">
        <div className="preview-float preview-float--front">
          <div className="preview-sheet px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-primary/90">Draft brief</p>
                <p className="mt-0.5 font-heading text-[13px] font-semibold text-ink">Website redesign</p>
              </div>
              <span className="rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider text-accent-foreground">
                4 points
              </span>
            </div>
            <div className="mt-3 space-y-1.5">
              {PREVIEW_ROWS.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center gap-2 rounded-lg border border-line/[0.06] bg-field-inset px-2 py-1.5"
                >
                  <span className={cn("size-1.5 shrink-0 rounded-full", LABEL_META[row.label].dot)} />
                  <span
                    className={cn(
                      "w-[56px] shrink-0 font-mono text-[8px] uppercase tracking-wider",
                      LABEL_META[row.label].text,
                    )}
                  >
                    {LABEL_META[row.label].name}
                  </span>
                  <span className="truncate text-[10.5px] text-ink-soft">{row.text}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-1.5 border-t border-line/[0.07] pt-2.5 font-mono text-[9px] text-ink-muted">
              <Crosshair className="size-3 text-primary/80" /> Every point links back to the exact quote
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function EmptyState({
  onTryExample,
  progress,
}: {
  onTryExample: () => void;
  progress: MotionValue<number>;
}) {
  return (
    <div data-testid="brief-empty-state" className="empty-root flex min-h-full flex-1 flex-col justify-center gap-5 p-5 sm:p-6 lg:gap-5 lg:p-6 xl:p-8">
      <div className="empty-hero">
        <div className="reveal-section">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-primary">Draft brief</p>
          <h2 className="empty-title mt-2.5 max-w-xl font-heading font-bold tracking-tight text-ink">
            Vague requests in.
            <br />
            <span className="neon-text text-primary">Checked briefs</span> out.
          </h2>
          <p className="mt-3 max-w-lg text-[13px] leading-relaxed text-ink-muted xl:text-[13.5px]">
            BriefReady sorts every line into <b className={cn("font-semibold", LABEL_META.confirmed.text)}>Confirmed</b>,{" "}
            <b className={cn("font-semibold", LABEL_META.unclear.text)}>Unclear</b>,{" "}
            <b className={cn("font-semibold", LABEL_META.missing.text)}>Missing</b> or Excluded. Nothing is invented: anything the
            client didn't say stays “To be confirmed”.
          </p>

          <motion.button
            type="button"
            onClick={onTryExample}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.985 }}
            data-testid="try-example-button"
            className="group mt-4 flex w-full max-w-md items-center gap-3 rounded-2xl border border-primary/25 bg-primary/[0.075] p-3 text-left shadow-[inset_0_1px_0_var(--pill-highlight),0_18px_42px_-24px_var(--primary)] transition-colors duration-200 hover:border-primary/50 hover:bg-primary/[0.11]"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/15 text-primary shadow-[inset_0_1px_0_var(--pill-highlight)] xl:size-11">
              <ScanSearch className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-primary/85">Example input</span>
              <span className="mt-0.5 block font-heading text-[14px] leading-snug font-semibold text-ink xl:text-[15px]">
                “Build a modern website quickly.”
              </span>
              <span className="mt-0.5 hidden text-[11px] text-ink-muted sm:block">
                See confirmed, unclear and missing points in one click.
              </span>
            </span>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/15 text-primary transition-transform duration-200 group-hover:translate-x-0.5 xl:size-8">
              <ArrowRight className="size-4" />
            </span>
          </motion.button>

          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[10px] text-ink-muted">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary/80" /> Runs in your browser
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-primary/80" /> No sign-up needed
            </span>
          </p>
        </div>

        <div className="reveal-section" style={{ animationDelay: "90ms" }}>
          <PreviewStack progress={progress} />
        </div>
      </div>

      <ol className="empty-steps">
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            className="reveal-section group rounded-xl border border-line/[0.07] bg-surface/[0.025] p-2.5 transition-colors duration-200 hover:border-line/[0.12] hover:bg-surface/[0.045] xl:p-3"
            style={{ animationDelay: `${160 + i * 55}ms` }}
          >
            <div className="flex items-center justify-between">
              <span className="flex size-7 items-center justify-center rounded-lg border border-line/[0.08] bg-surface/[0.04] text-primary">
                <s.icon className="size-3.5" />
              </span>
              <span className="font-mono text-[10px] text-ink-faint">0{i + 1}</span>
            </div>
            <p className="mt-2.5 font-heading text-[13px] font-semibold text-ink">{s.title}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">{s.body}</p>
          </li>
        ))}
      </ol>

      <p
        className="reveal-section mt-auto font-mono text-[10px] leading-relaxed text-ink-muted"
        style={{ animationDelay: "400ms" }}
      >
        Every point cites the client's exact words. Missing decisions stay marked until you confirm them.
      </p>
    </div>
  );
}
