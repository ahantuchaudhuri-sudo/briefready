import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { BellRing, Bot, Copy, Loader2, MessageCircleQuestion, Plus, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { EASE_OUT } from "@/lib/motion";
import { apiPost, ApiError } from "@/lib/api";
import { uid } from "@/lib/brief/engine";
import { copyText, questionsText } from "@/lib/brief/exportBrief";
import { FOLLOW_UP_DAYS, overdueQuestions, waitingDays } from "@/lib/brief/followups";
import type { AiSuggestRequest, AiSuggestResponse, Brief, ClientQuestion, Priority, TopicId } from "@/lib/brief/types";
import { PRIORITY_META } from "./labels";
import GmailDraftDialog from "./GmailDraftDialog";

interface Props {
  brief: Brief;
  onChange: (questions: ClientQuestion[]) => void;
}

const PRIORITIES: Priority[] = ["high", "medium", "low"];

export default function QuestionsPanel({ brief, onChange }: Props) {
  const items = brief.questions;
  const [draft, setDraft] = useState("");
  // AI-suggested questions get an entrance stagger + a fresh highlight that fades.
  const [fresh, setFresh] = useState<Record<string, number>>({});
  const freshTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (freshTimer.current) window.clearTimeout(freshTimer.current);
    },
    [],
  );

  const update = (id: string, patch: Partial<ClientQuestion>) =>
    onChange(items.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  const add = () => {
    if (!draft.trim()) return;
    onChange([...items, { id: uid("q"), text: draft.trim(), topic: "other", priority: "medium", source: "user", createdAt: new Date().toISOString() }]);
    setDraft("");
  };

  const overdue = overdueQuestions(brief);
  const overdueIds = new Set(overdue.map((q) => q.id));

  const ai = useMutation({
    mutationFn: () =>
      apiPost<AiSuggestResponse>("/ai/suggest-questions", {
        request_text: brief.request,
        points: brief.points.map((p) => ({ topic: p.topic, label: p.label, value: p.value })),
        existing_questions: items.map((q) => q.text),
      } satisfies AiSuggestRequest),
    onSuccess: (res) => {
      if (!res.questions.length) {
        toast.info("AI found no extra questions to add.");
        return;
      }
      const added: ClientQuestion[] = res.questions.map((q) => ({
        id: uid("q"),
        text: q.text,
        topic: q.topic as TopicId,
        priority: q.priority,
        source: "ai",
        createdAt: new Date().toISOString(),
      }));
      onChange([...items, ...added]);
      const map: Record<string, number> = {};
      added.forEach((q, index) => {
        map[q.id] = index;
      });
      setFresh(map);
      if (freshTimer.current) window.clearTimeout(freshTimer.current);
      freshTimer.current = window.setTimeout(() => setFresh({}), 2800);
      toast.success(`AI suggested ${res.questions.length} extra question${res.questions.length > 1 ? "s" : ""}. Review before sending.`);
    },
    onError: (err) => {
      const detail = err instanceof ApiError ? (err.body as { detail?: string } | null)?.detail : null;
      toast.error(typeof detail === "string" ? detail : "AI assist is unavailable right now. The rules-based brief still works.");
    },
  });

  return (
    <section
      id="sec-questions"
      data-testid="client-questions"
      className="scroll-mt-24 rounded-2xl border border-line/[0.07] bg-surface/[0.025] p-4 shadow-[inset_0_1px_0_var(--pill-highlight)] lg:p-5"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 font-heading text-lg font-semibold tracking-tight text-ink">
          <span className="flex size-7 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
            <MessageCircleQuestion className="size-4" />
          </span>
          Questions for the client
          <span
            className="rounded-full border border-line/[0.08] bg-surface/[0.035] px-2 py-0.5 font-mono text-[10.5px] font-normal text-ink-muted"
            data-testid="questions-open-count"
          >
            {items.filter((q) => !q.answered).length} open / {items.length}
          </span>
        </h3>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            data-testid="ai-assist-button"
            disabled={ai.isPending}
            onClick={() => ai.mutate()}
            className="border-primary/35 bg-primary/[0.06] text-accent-foreground hover:border-primary/55 hover:bg-primary/[0.12]"
          >
            {ai.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5 text-primary" />}
            {ai.isPending ? "Thinking…" : "AI: suggest more"}
          </Button>
          <GmailDraftDialog brief={brief} />
          <Button
            size="sm"
            data-testid="copy-questions-button"
            onClick={() =>
              copyText(questionsText(brief))
                .then(() => toast.success("Client questions copied"))
                .catch(() => toast.error("Copy blocked by the browser"))
            }
          >
            <Copy className="size-3.5" /> Copy questions
          </Button>
        </div>
      </div>
      <p className="mb-3.5 font-mono text-[10.5px] leading-relaxed text-ink-muted">
        AI assist only suggests questions. It never adds facts to the brief, and it sends the request text to the AI model.
      </p>

      {ai.isPending && (
        <div className="ai-shimmer mb-3" data-testid="ai-loading" aria-hidden="true">
          <span className="ai-shimmer-line w-6" />
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="ai-shimmer-line w-[78%]" />
            <span className="ai-shimmer-line w-[46%]" />
          </span>
        </div>
      )}

      {overdue.length > 0 && (
        <div
          data-testid="followup-banner"
          className="mb-3 flex items-center gap-2 rounded-xl border border-bad/50 bg-bad/10 px-3 py-2.5 text-sm text-bad-ink"
        >
          <BellRing className="size-4 shrink-0 text-bad" />
          Follow up: {overdue.length} high-priority question{overdue.length === 1 ? " has" : "s have"} waited{" "}
          {FOLLOW_UP_DAYS}+ days for the client.
        </div>
      )}

      <ol className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {items.map((q, i) => {
            const freshIndex = fresh[q.id];
            const isFresh = freshIndex !== undefined;
            return (
              <motion.li
                key={q.id}
                layout
                data-testid="question-list-item"
                data-fresh={isFresh || undefined}
                initial={{ opacity: 0, y: -6, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: -10, transition: { duration: 0.14 } }}
                transition={{
                  layout: { duration: 0.36, ease: EASE_OUT },
                  duration: 0.3,
                  ease: EASE_OUT,
                  delay: isFresh ? Math.min(freshIndex, 5) * 0.065 : 0,
                }}
                className={cn(
                  "group flex items-start gap-2.5 rounded-xl border border-line/[0.07] bg-field-inset p-2.5 transition-[border-color,background-color,box-shadow] duration-300 hover:border-primary/35 hover:bg-surface/[0.05]",
                  isFresh && "ai-question-fresh",
                )}
              >
                <span className="mt-1.5 flex size-6 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/[0.07] font-mono text-[10px] text-primary">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <Textarea
                    value={q.text}
                    onChange={(e) => update(q.id, { text: e.target.value })}
                    data-testid="question-text-input"
                    aria-label="Question for the client"
                    rows={1}
                    className={cn(
                      "min-h-9 resize-none border-transparent bg-transparent px-1.5 py-1.5 text-[13px] leading-relaxed text-ink shadow-none [field-sizing:content] hover:border-line/[0.1] hover:bg-surface/[0.03] focus-visible:border-primary/50 focus-visible:bg-field-bg",
                      q.answered && "text-ink-muted line-through decoration-ink-faint",
                    )}
                  />
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-1.5">
                    <Select value={q.priority} onValueChange={(v: string) => update(q.id, { priority: v as Priority })}>
                      <SelectTrigger
                        size="sm"
                        data-testid="question-priority-select"
                        className={cn("h-6 min-w-[92px] rounded-md py-0 font-mono text-[10.5px]", PRIORITY_META[q.priority].cls)}
                      >
                        <SelectValue>{(v) => PRIORITY_META[v as Priority]?.name}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {PRIORITIES.map((p) => (
                          <SelectItem key={p} value={p}>
                            {PRIORITY_META[p].name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <label className="flex cursor-pointer items-center gap-1.5 font-mono text-[10.5px] text-ink-muted">
                      <Checkbox
                        checked={!!q.answered}
                        onCheckedChange={(v) => update(q.id, { answered: v === true })}
                        data-testid="question-answered-checkbox"
                      />
                      Answered
                    </label>
                    {overdueIds.has(q.id) && (
                      <span
                        data-testid="question-followup-badge"
                        className="flex items-center gap-1 rounded-md bg-bad px-1.5 py-0.5 font-mono text-[10px] font-bold text-bad-contrast shadow-[0_0_16px_-4px_var(--bad)]"
                      >
                        <BellRing className="size-3" /> Waiting {waitingDays(q, brief)}d
                      </span>
                    )}
                    {q.source === "ai" && (
                      <span
                        className="flex items-center gap-1 rounded-md border border-info/35 bg-info/10 px-1.5 py-0.5 font-mono text-[10px] text-info-ink"
                        data-testid="question-ai-badge"
                      >
                        <Bot className="size-3" /> AI suggested
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Remove question"
                  onClick={() => onChange(items.filter((x) => x.id !== q.id))}
                  data-testid="question-delete-button"
                  className="mt-1 text-ink-muted opacity-50 hover:bg-bad/10 hover:text-bad-ink group-hover:opacity-100"
                >
                  <X className="size-3.5" />
                </Button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>

      <div className="mt-2.5 flex gap-2">
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              add();
            }
          }}
          rows={1}
          placeholder="Add your own question…"
          data-testid="question-add-input"
          className="min-h-9 resize-none text-[13px] [field-sizing:fixed]"
        />
        <Button variant="outline" onClick={add} data-testid="add-question-button" className="h-9">
          <Plus className="size-4" /> Add
        </Button>
      </div>
    </section>
  );
}
