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
  resolved: { name: "Resolved", cls: "text-good", Icon: CheckCircle2 },
  changed: { name: "Changed", cls: "text-info", Icon: RefreshCw },
  new: { name: "New", cls: "text-info-ink", Icon: PlusCircle },
  updated: { name: "Still unclear", cls: "text-warn-ink", Icon: TriangleAlert },
  open: { name: "Open", cls: "text-ink-muted", Icon: CircleDot },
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
    <section
      id="sec-reply"
      data-testid="client-reply-panel"
      className="scroll-mt-24 rounded-2xl border border-info/20 bg-info/[0.045] p-4 shadow-[inset_0_1px_0_var(--pill-highlight)] lg:p-5"
    >
      <h3 className="flex items-center gap-2.5 font-heading text-lg font-semibold tracking-tight text-ink">
        <span className="flex size-7 items-center justify-center rounded-lg border border-info/25 bg-info/10 text-info-ink">
          <MailOpen className="size-4" />
        </span>
        Client replied? Update the brief
      </h3>
      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
        Paste the client's answer. The same rules check it, mark which Unclear or Missing points are now resolved
        (quoting the reply), and tick off answered questions.
      </p>

      {replies.map((r, i) => {
        const pts = brief.points.filter((p) => p.sourceId === r.id && quoteMatches(r.text, p));
        return (
          <div key={r.id} data-testid="client-reply-item" className="glass-inset mt-3 rounded-xl p-3">
            <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
              Reply {i + 1} · {new Date(r.at).toLocaleString()}
            </p>
            <p className="font-mono text-[13px] leading-7 whitespace-pre-wrap text-ink-soft">
              <HighlightedText text={r.text} points={pts} selectedId={selectedId} onSelect={onSelect} />
            </p>
          </div>
        );
      })}

      {changes.length > 0 && (
        <ul data-testid="reply-changes-list" className="glass-inset mt-3 flex flex-col gap-1.5 rounded-xl p-3">
          <li className="mb-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
            What changed in the last reply
          </li>
          {changes.map((c, i) => {
            const k = KIND[c.kind];
            return (
              <li key={i} data-testid={`reply-change-${c.kind}`} className="flex items-start gap-2 text-[13px] text-ink-soft">
                <k.Icon className={cn("mt-0.5 size-4 shrink-0", k.cls)} />
                <span>
                  <span className={cn("font-mono text-[11px] font-medium", k.cls)}>{k.name}</span> · {c.text}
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
        className="glass-textarea mt-3 min-h-[94px] font-mono text-[13px] leading-relaxed"
      />
      <Button onClick={check} data-testid="client-reply-check-button" className="btn-info mt-2.5">
        <RefreshCw className="size-4" /> Check reply &amp; update brief
      </Button>
    </section>
  );
}
