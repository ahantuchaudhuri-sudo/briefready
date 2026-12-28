import { useState } from "react";
import { CheckCircle2, CircleDot, MailOpen, PlusCircle, RefreshCw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { applyReply, quoteMatches } from "@/lib/brief/engine";
import type { Brief, ReplyChange } from "@/lib/brief/types";
import HighlightedText from "./HighlightedText";

interface Props {
  brief: Brief;
  onApply: (b: Brief) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const KIND: Record<ReplyChange["kind"], { name: string; cls: string; Icon: typeof CheckCircle2 }> = {
  resolved: { name: "Resolved", cls: "text-[#4ADE80]", Icon: CheckCircle2 },
  changed: { name: "Changed", cls: "text-[#60A5FA]", Icon: RefreshCw },
  new: { name: "New", cls: "text-[#93C5FD]", Icon: PlusCircle },
  updated: { name: "Still unclear", cls: "text-[#FACC15]", Icon: TriangleAlert },
  open: { name: "Open", cls: "text-zinc-400", Icon: CircleDot },
};

export default function ReplyPanel({ brief, onApply, selectedId, onSelect }: Props) {
  const [draft, setDraft] = useState("");
  const replies = brief.replies ?? [];
  const changes = brief.lastReplyChanges ?? [];

  const check = () => {
    if (draft.trim().length < 3) {
      toast.error("Paste the client's reply first.");
      return;
    }
    const next = applyReply(brief, draft);
    const resolved = (next.lastReplyChanges ?? []).filter((c) => c.kind === "resolved" || c.kind === "changed").length;
    onApply(next);
    setDraft("");
    toast.success(`Reply checked: ${resolved} point${resolved === 1 ? "" : "s"} resolved or changed`);
  };

  return (
    <section id="sec-reply" data-testid="client-reply-panel" className="scroll-mt-24 rounded-xl border border-[#60A5FA]/25 bg-[#0D1117]/70 p-4">
      <h3 className="flex items-center gap-2 font-heading text-lg font-semibold text-zinc-100">
        <MailOpen className="size-5 text-[#60A5FA]" /> Client replied? Update the brief
      </h3>
      <p className="mt-1 text-xs text-zinc-400">
        Paste the client's answer. The same rules check it, mark which Unclear or Missing points are now resolved
        (quoting the reply), and tick off answered questions.
      </p>

      {replies.map((r, i) => {
        const pts = brief.points.filter((p) => p.sourceId === r.id && quoteMatches(r.text, p));
        return (
          <div key={r.id} data-testid="client-reply-item" className="mt-3 rounded-lg border border-border bg-[#0B0F14] p-3">
            <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Reply {i + 1} · {new Date(r.at).toLocaleString()}
            </p>
            <p className="whitespace-pre-wrap font-mono text-sm leading-7 text-zinc-300">
              <HighlightedText text={r.text} points={pts} selectedId={selectedId} onSelect={onSelect} />
            </p>
          </div>
        );
      })}

      {changes.length > 0 && (
        <ul data-testid="reply-changes-list" className="mt-3 flex flex-col gap-1 rounded-lg border border-border bg-[#0B0F14] p-3">
          <li className="mb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">What changed in the last reply</li>
          {changes.map((c, i) => {
            const k = KIND[c.kind];
            return (
              <li key={i} data-testid={`reply-change-${c.kind}`} className="flex items-start gap-2 text-sm text-zinc-300">
                <k.Icon className={cn("mt-0.5 size-4 shrink-0", k.cls)} />
                <span>
                  <span className={cn("font-mono text-xs", k.cls)}>{k.name}</span> · {c.text}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <Textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        data-testid="client-reply-input"
        placeholder={'e.g. "We need 5 pages by 10 January. Budget is $2,000. We\'ll provide the copy."'}
        className="mt-3 min-h-[90px] bg-[#0B0F14] font-mono text-sm"
      />
      <Button onClick={check} data-testid="client-reply-check-button" className="mt-2 bg-[#60A5FA] text-[#06101F] hover:bg-[#93C5FD]">
        <RefreshCw className="size-4" /> Check reply &amp; update brief
      </Button>
    </section>
  );
}
