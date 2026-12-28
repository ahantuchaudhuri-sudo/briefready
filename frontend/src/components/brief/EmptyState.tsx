import { ArrowRight, ClipboardCopy, FileSearch, ScanSearch, SplitSquareHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { LABEL_META } from "./labels";

const STEPS = [
  { icon: ClipboardCopy, title: "Paste request", body: "One chat message or email, nothing else to fill in." },
  { icon: ScanSearch, title: "Analyse & cite", body: "Rules extract facts and flag vague words, each with its exact source." },
  { icon: SplitSquareHorizontal, title: "Side-by-side review", body: "Click any point to see the client's words highlighted." },
  { icon: FileSearch, title: "Edit & copy", body: "Fix any label, then copy the brief and questions in one click." },
];

const EXAMPLE = [
  { label: "confirmed" as const, text: "Deliverable: website" },
  { label: "unclear" as const, text: "Style: “modern”" },
  { label: "unclear" as const, text: "Deadline: “quickly”" },
  { label: "missing" as const, text: "Content and copy: not stated" },
];

export default function EmptyState({ onTryExample }: { onTryExample: () => void }) {
  return (
    <div data-testid="brief-empty-state" className="flex flex-col gap-8 p-2 sm:p-4">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">Step 2 · Draft brief</p>
        <h2 className="mt-2 max-w-xl font-heading text-3xl font-bold leading-tight tracking-tight text-zinc-100 sm:text-4xl">
          Vague requests in. <span className="neon-text text-primary">Checked briefs</span> out.
        </h2>
        <p className="mt-3 max-w-lg text-sm leading-relaxed text-zinc-400">
          BriefReady sorts every line into <b className="text-[#4ADE80]">Confirmed</b>,{" "}
          <b className="text-[#FACC15]">Unclear</b> or <b className="text-[#FB7185]">Missing</b>. Nothing is invented:
          anything the client didn't say stays “To be confirmed”.
        </p>
      </div>

      <button
        type="button"
        onClick={onTryExample}
        data-testid="try-example-button"
        className="group max-w-md rounded-xl border border-border bg-[#0D1117] p-4 text-left transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/60"
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Example input</p>
        <p className="mt-1 font-heading text-lg text-zinc-100">“Build a modern website quickly.”</p>
        <ul className="mt-3 flex flex-col gap-1.5">
          {EXAMPLE.map((e) => (
            <li key={e.text} className="flex items-center gap-2 text-sm text-zinc-300">
              <span className={cn("w-[84px] rounded border px-1.5 py-0.5 text-center font-mono text-[10px] uppercase", LABEL_META[e.label].chip)}>
                {LABEL_META[e.label].name}
              </span>
              {e.text}
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-center gap-1 font-mono text-xs text-primary">
          Run this example <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-1" />
        </p>
      </button>

      <ol className="grid gap-3 sm:grid-cols-2">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded-lg border border-border/70 bg-secondary/30 p-3.5">
            <div className="flex items-center gap-2">
              <s.icon className="size-4 text-primary" />
              <span className="font-mono text-[10px] text-muted-foreground">STEP {i + 1}</span>
            </div>
            <p className="mt-1.5 font-heading font-semibold text-zinc-100">{s.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{s.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
