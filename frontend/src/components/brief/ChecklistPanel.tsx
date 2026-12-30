import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LayoutTemplate, ListChecks, Plus, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { EASE_OUT } from "@/lib/motion";
import { uid } from "@/lib/brief/engine";
import { TEMPLATES, suggestTemplates, type BriefTemplate } from "@/lib/brief/templates";
import type { BriefPoint, ChecklistItem } from "@/lib/brief/types";

interface Props {
  items: ChecklistItem[];
  points: BriefPoint[];
  onChange: (items: ChecklistItem[]) => void;
}

export default function ChecklistPanel({ items, points, onChange }: Props) {
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState("");
  const suggested = suggestTemplates(points);
  const applyTemplate = (t: BriefTemplate) => {
    const have = new Set(items.map((i) => i.text.toLowerCase()));
    const fresh = t.items.filter((x) => !have.has(x.toLowerCase()));
    if (!fresh.length) {
      toast.info(`All "${t.name}" items are already in the checklist.`);
      return;
    }
    onChange([...items, ...fresh.map((text) => ({ id: uid("ck"), text, done: false, pointId: null, source: "template" as const }))]);
    toast.success(`Added ${fresh.length} items from the "${t.name}" template`);
  };
  const update = (id: string, patch: Partial<ChecklistItem>) =>
    onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const add = () => {
    if (!draft.trim()) return;
    onChange([...items, { id: uid("ck"), text: draft.trim(), done: false, pointId: null, source: "user" }]);
    setDraft("");
  };
  const done = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;

  return (
    <section
      id="sec-checklist"
      data-testid="deliverables-checklist"
      className="scroll-mt-24 rounded-2xl border border-line/[0.07] bg-surface/[0.025] p-4 shadow-[inset_0_1px_0_var(--pill-highlight)] lg:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2.5 font-heading text-lg font-semibold tracking-tight text-ink">
          <span className="flex size-7 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
            <ListChecks className="size-4" />
          </span>
          Deliverables checklist
        </h3>
        <span
          className="rounded-full border border-line/[0.08] bg-surface/[0.035] px-2.5 py-1 font-mono text-[11px] text-ink-muted"
          data-testid="checklist-progress"
        >
          {done}/{items.length} ticked
        </span>
      </div>

      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-line/[0.08] ring-1 ring-line/[0.05] ring-inset"
        role="progressbar"
        aria-label="Checklist progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className="checklist-progress-fill h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div
        data-testid="checklist-templates"
        className="mt-3 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line/[0.1] bg-field-inset p-3"
      >
        <LayoutTemplate className="size-4 text-primary" />
        {suggested.length > 0 ? (
          <>
            <span className="font-mono text-[10.5px] text-ink-muted">Suggested for this brief:</span>
            {suggested.map((t) => (
              <motion.button
                key={t.id}
                type="button"
                onClick={() => applyTemplate(t)}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                data-testid={`template-suggest-${t.id}`}
                className="flex items-center gap-1 rounded-full border border-primary/40 bg-primary/[0.1] px-2.5 py-1 font-mono text-[11px] text-accent-foreground transition-colors duration-200 hover:border-primary/60 hover:bg-primary/20"
              >
                <Wand2 className="size-3" /> {t.name} (+{t.items.length})
              </motion.button>
            ))}
          </>
        ) : (
          <span className="font-mono text-[10.5px] text-ink-muted">Add common deliverables from a template:</span>
        )}
        <Select
          value={picked}
          onValueChange={(v: string) => {
            const t = TEMPLATES.find((x) => x.id === v);
            if (t) applyTemplate(t);
            setPicked("");
          }}
        >
          <SelectTrigger size="sm" data-testid="template-select" className="ml-auto h-7 min-w-[170px] py-0 font-mono text-[11px]">
            <SelectValue placeholder="All templates…">{(v) => TEMPLATES.find((t) => t.id === v)?.name ?? "All templates…"}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {TEMPLATES.map((t) => (
              <SelectItem key={t.id} value={t.id} data-testid={`template-option-${t.id}`}>
                {t.name} · {t.kind}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="w-full font-mono text-[10px] leading-relaxed text-ink-muted">
          Template items are standard work packages, not client requirements. They're tagged so nobody mistakes them for confirmed scope.
        </p>
      </div>

      {items.length === 0 && (
        <p className="mb-2 rounded-xl border border-dashed border-line/[0.1] p-3.5 text-sm text-ink-muted">
          No deliverables were stated. Add them once the client answers.
        </p>
      )}

      <ul className="flex flex-col gap-1.5">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.li
              key={item.id}
              layout
              data-testid="deliverable-item"
              initial={{ opacity: 0, y: -6, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: -10, transition: { duration: 0.14 } }}
              transition={{ layout: { duration: 0.34, ease: EASE_OUT }, duration: 0.26, ease: EASE_OUT }}
              className="group flex items-center gap-2.5 rounded-xl border border-line/[0.07] bg-field-inset px-2.5 py-1.5 transition-colors duration-200 hover:border-primary/35 hover:bg-surface/[0.05]"
            >
              <Checkbox
                checked={item.done}
                onCheckedChange={(v) => update(item.id, { done: v === true })}
                data-testid="deliverable-checkbox"
                aria-label="Mark deliverable done"
              />
              <Input
                value={item.text}
                onChange={(e) => update(item.id, { text: e.target.value })}
                data-testid="deliverable-text-input"
                aria-label="Deliverable name"
                className={cn(
                  "h-8 border-transparent bg-transparent px-1.5 text-[13px] text-ink shadow-none transition-[color,background-color,border-color] duration-200 hover:border-line/[0.1] hover:bg-surface/[0.03] focus-visible:border-primary/50 focus-visible:bg-field-bg",
                  item.done && "text-ink-muted line-through decoration-ink-faint",
                )}
              />
              {item.source === "template" && (
                <span
                  data-testid="deliverable-template-badge"
                  className="shrink-0 rounded-md border border-line/[0.12] bg-surface/[0.04] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-ink-muted"
                >
                  Template
                </span>
              )}
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Remove deliverable"
                onClick={() => onChange(items.filter((i) => i.id !== item.id))}
                data-testid="deliverable-delete-button"
                className="text-ink-muted opacity-50 hover:bg-bad/10 hover:text-bad-ink group-hover:opacity-100"
              >
                <X className="size-3.5" />
              </Button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <div className="mt-2.5 flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Add a deliverable…"
          data-testid="deliverable-add-input"
          className="h-9 text-[13px]"
        />
        <Button variant="outline" onClick={add} data-testid="deliverable-add-button" className="h-9">
          <Plus className="size-4" /> Add
        </Button>
      </div>
    </section>
  );
}
