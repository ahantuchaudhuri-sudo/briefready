import { useState } from "react";
import { LayoutTemplate, ListChecks, Plus, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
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

  return (
    <section id="sec-checklist" data-testid="deliverables-checklist" className="scroll-mt-24">
      <div className="mb-3 flex items-end justify-between">
        <h3 className="flex items-center gap-2 font-heading text-lg font-semibold text-zinc-100">
          <ListChecks className="size-5 text-primary" /> Deliverables checklist
        </h3>
        <span className="font-mono text-xs text-muted-foreground" data-testid="checklist-progress">
          {done}/{items.length} ticked
        </span>
      </div>
      <div data-testid="checklist-templates" className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border p-2.5">
        <LayoutTemplate className="size-4 text-primary" />
        {suggested.length > 0 ? (
          <>
            <span className="font-mono text-[11px] text-muted-foreground">Suggested for this brief:</span>
            {suggested.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => applyTemplate(t)}
                data-testid={`template-suggest-${t.id}`}
                className="flex items-center gap-1 rounded-full border border-primary/50 bg-accent px-2.5 py-0.5 font-mono text-xs text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-primary/25"
              >
                <Wand2 className="size-3" /> {t.name} (+{t.items.length})
              </button>
            ))}
          </>
        ) : (
          <span className="font-mono text-[11px] text-muted-foreground">Add common deliverables from a template:</span>
        )}
        <Select
          value={picked}
          onValueChange={(v: string) => {
            const t = TEMPLATES.find((x) => x.id === v);
            if (t) applyTemplate(t);
            setPicked("");
          }}
        >
          <SelectTrigger size="sm" data-testid="template-select" className="ml-auto h-7 min-w-[170px] font-mono text-xs">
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
        <p className="w-full font-mono text-[10px] text-zinc-500">
          Template items are standard work packages, not client requirements. They're tagged so nobody mistakes them for confirmed scope.
        </p>
      </div>
      {items.length === 0 && (
        <p className="mb-2 rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">
          No deliverables were stated. Add them once the client answers.
        </p>
      )}
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li
            key={item.id}
            data-testid="deliverable-item"
            className="group flex items-center gap-2.5 rounded-md border border-border bg-[#0D1117]/70 px-2.5 py-1.5 transition-colors duration-150 hover:border-primary/40"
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
              className={cn(
                "h-8 border-transparent bg-transparent px-1 text-sm text-zinc-200 hover:border-border",
                item.done && "text-zinc-500 line-through",
              )}
            />
            {item.source === "template" && (
              <span data-testid="deliverable-template-badge" className="shrink-0 rounded border border-zinc-600 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-400">
                Template
              </span>
            )}
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Remove deliverable"
              onClick={() => onChange(items.filter((i) => i.id !== item.id))}
              data-testid="deliverable-delete-button"
              className="text-zinc-500 opacity-50 hover:text-[#FB7185] group-hover:opacity-100"
            >
              <X className="size-3.5" />
            </Button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Add a deliverable…"
          data-testid="deliverable-add-input"
          className="h-9 bg-[#0D1117] text-sm"
        />
        <Button variant="outline" onClick={add} data-testid="deliverable-add-button" className="h-9">
          <Plus className="size-4" /> Add
        </Button>
      </div>
    </section>
  );
}
