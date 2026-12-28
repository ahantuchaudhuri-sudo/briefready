import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { BellRing, Bot, Copy, Loader2, MessageCircleQuestion, Plus, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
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
      onChange([
        ...items,
        ...res.questions.map((q) => ({
          id: uid("q"),
          text: q.text,
          topic: q.topic as TopicId,
          priority: q.priority,
          source: "ai" as const,
          createdAt: new Date().toISOString(),
        })),
      ]);
      toast.success(`AI suggested ${res.questions.length} extra question${res.questions.length > 1 ? "s" : ""}. Review before sending.`);
    },
    onError: (err) => {
      const detail = err instanceof ApiError ? (err.body as { detail?: string } | null)?.detail : null;
      toast.error(typeof detail === "string" ? detail : "AI assist is unavailable right now. The rules-based brief still works.");
    },
  });

  return (
    <section id="sec-questions" data-testid="client-questions" className="scroll-mt-24">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h3 className="flex items-center gap-2 font-heading text-lg font-semibold text-zinc-100">
          <MessageCircleQuestion className="size-5 text-primary" /> Questions for the client
          <span className="font-mono text-xs font-normal text-muted-foreground" data-testid="questions-open-count">
            ({items.filter((q) => !q.answered).length} open / {items.length})
          </span>
        </h3>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            data-testid="ai-assist-button"
            disabled={ai.isPending}
            onClick={() => ai.mutate()}
            className="border-primary/40 text-accent-foreground hover:bg-accent"
          >
            {ai.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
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
      <p className="mb-3 font-mono text-[11px] text-muted-foreground">
        AI assist only suggests questions. It never adds facts to the brief, and it sends the request text to the AI model.
      </p>

      {overdue.length > 0 && (
        <div
          data-testid="followup-banner"
          className="mb-3 flex items-center gap-2 rounded-lg border border-[#E11D48]/60 bg-[#E11D48]/15 px-3 py-2 text-sm text-[#FFE4E6]"
        >
          <BellRing className="size-4 shrink-0 text-[#FB7185]" />
          Follow up: {overdue.length} high-priority question{overdue.length === 1 ? " has" : "s have"} waited{" "}
          {FOLLOW_UP_DAYS}+ days for the client.
        </div>
      )}
      <ol className="flex flex-col gap-2">
        {items.map((q, i) => (
          <li
            key={q.id}
            data-testid="question-list-item"
            className="group flex items-start gap-2.5 rounded-lg border border-border bg-[#0D1117]/70 p-2.5 transition-colors duration-150 hover:border-primary/40"
          >
            <span className="mt-2 w-5 shrink-0 text-right font-mono text-xs text-primary">{i + 1}.</span>
            <div className="flex-1">
              <Textarea
                value={q.text}
                onChange={(e) => update(q.id, { text: e.target.value })}
                data-testid="question-text-input"
                rows={1}
                className={cn(
                  "min-h-9 resize-none border-transparent bg-transparent px-1.5 py-1.5 text-sm text-zinc-200 [field-sizing:content] hover:border-border",
                  q.answered && "text-zinc-500 line-through",
                )}
              />
              <div className="mt-1 flex items-center gap-2 pl-1.5">
                <Select value={q.priority} onValueChange={(v: string) => update(q.id, { priority: v as Priority })}>
                  <SelectTrigger
                    size="sm"
                    data-testid="question-priority-select"
                    className={cn("h-6 min-w-[92px] border font-mono text-[11px]", PRIORITY_META[q.priority].cls)}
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
                <label className="flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-zinc-400">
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
                    className="flex items-center gap-1 rounded bg-[#E11D48] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                  >
                    <BellRing className="size-3" /> Waiting {waitingDays(q, brief)}d
                  </span>
                )}
                {q.source === "ai" && (
                  <span className="flex items-center gap-1 rounded border border-[#60A5FA]/40 bg-[#60A5FA]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#93C5FD]" data-testid="question-ai-badge">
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
              className="mt-1 text-zinc-500 opacity-50 hover:text-[#FB7185] group-hover:opacity-100"
            >
              <X className="size-3.5" />
            </Button>
          </li>
        ))}
      </ol>
      <div className="mt-2 flex gap-2">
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
          className="min-h-9 resize-none bg-[#0D1117] text-sm"
        />
        <Button variant="outline" onClick={add} data-testid="add-question-button" className="h-9">
          <Plus className="size-4" /> Add
        </Button>
      </div>
    </section>
  );
}
