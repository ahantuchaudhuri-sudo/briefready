import { motion } from "motion/react";
import { Crosshair, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { EASE_OUT } from "@/lib/motion";
import { TOPIC_NAMES, quoteMatches } from "@/lib/brief/engine";
import type { BriefPoint, Label } from "@/lib/brief/types";
import { LABEL_META, LABEL_ORDER } from "./labels";

const CHANGE_NAMES: Record<NonNullable<BriefPoint["change"]>, string> = {
  resolved: "Resolved by reply",
  updated: "Updated by reply",
  changed: "Changed by reply",
  new: "New in reply",
};

interface Props {
  point: BriefPoint;
  /** Text the quote must match: the request, or the client reply it came from. */
  sourceText: string;
  selected: boolean;
  onLocate: () => void;
  onChange: (patch: Partial<BriefPoint>) => void;
  onDelete: () => void;
}

export default function PointCard({ point, sourceText, selected, onLocate, onChange, onDelete }: Props) {
  const meta = LABEL_META[point.label];
  const verified = point.quote !== null && quoteMatches(sourceText, point);
  const unsourcedConfirm = point.label === "confirmed" && !verified;

  return (
    <motion.article
      id={`card-${point.id}`}
      data-testid="requirement-item-card"
      data-label={point.label}
      data-selected={selected || undefined}
      // Shared element: when a point's label changes it flies to its new section.
      layout
      layoutId={`point-${point.id}`}
      initial={{ opacity: 0, y: 8, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ layout: { duration: 0.42, ease: EASE_OUT }, duration: 0.3, ease: EASE_OUT }}
      className={cn(
        "glass-card group relative rounded-xl border border-line/[0.08] border-l-4 p-3.5",
        meta.card,
        selected && "flash-in ring-2 ring-primary",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-2">
        <span className="flex min-h-7 flex-wrap items-center gap-2">
          <span
            className="font-mono text-[10.5px] font-medium uppercase tracking-[0.16em] text-ink-muted"
            data-testid="requirement-topic"
          >
            {TOPIC_NAMES[point.topic]}
          </span>
          {point.change && (
            <span
              data-testid="requirement-change-badge"
              className="rounded-md border border-info/35 bg-info/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-info-ink"
            >
              {CHANGE_NAMES[point.change]}
            </span>
          )}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <Select value={point.label} onValueChange={(v: string) => onChange({ label: v as Label })}>
            <SelectTrigger
              size="sm"
              data-testid="requirement-status-select"
              className={cn(
                "h-7 min-w-[118px] rounded-lg py-0 font-mono text-[11px] font-medium shadow-[inset_0_1px_0_var(--pill-highlight)]",
                meta.chip,
              )}
            >
              <SelectValue>{(v) => LABEL_META[v as Label]?.name}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {LABEL_ORDER.map((l) => (
                <SelectItem key={l} value={l} data-testid={`status-option-${l}`}>
                  <span className={cn("mr-1 inline-block size-2 rounded-full", LABEL_META[l].dot)} />
                  {LABEL_META[l].name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onDelete}
            aria-label="Delete point"
            data-testid="requirement-delete-button"
            className="text-ink-muted opacity-60 transition-opacity duration-200 hover:bg-bad/10 hover:text-bad-ink group-hover:opacity-100"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      <Input
        value={point.value}
        onChange={(e) => onChange({ value: e.target.value })}
        data-testid="requirement-value-input"
        aria-label="Requirement summary"
        className="mt-2.5 h-9 border-transparent bg-field-inset px-2.5 font-heading text-[14.5px] font-medium text-ink shadow-none hover:border-line/[0.1] hover:bg-surface/[0.05] focus-visible:border-primary/50 focus-visible:bg-surface/[0.06]"
      />

      {point.quote !== null ? (
        <button
          type="button"
          onClick={onLocate}
          data-testid="requirement-source-quote"
          className="mt-2.5 flex w-full items-start gap-2 rounded-lg border-l-2 border-primary/65 bg-primary/[0.08] px-2.5 py-2 text-left font-mono text-[11.5px] leading-relaxed text-ink-soft transition-[background-color,box-shadow] duration-200 hover:bg-primary/[0.14] hover:shadow-[0_0_20px_-8px_var(--primary)]"
        >
          <Crosshair className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>
            <span className="text-ink-muted">{point.sourceId ? "client replied " : "client wrote "}</span>“{point.quote}”
            {!verified && <span className="ml-1 text-bad-ink">(no longer matches the source)</span>}
          </span>
        </button>
      ) : (
        <p className="mt-2.5 font-mono text-[11px] text-ink-muted" data-testid="requirement-no-quote">
          Not mentioned anywhere in the request.
        </p>
      )}

      <p className="mt-2 text-[11.5px] leading-relaxed text-ink-muted" data-testid="requirement-note">
        {point.note}
      </p>
      {unsourcedConfirm && (
        <p className="mt-1.5 flex items-center gap-1 font-mono text-[10.5px] text-warn-ink" data-testid="requirement-manual-flag">
          <ShieldAlert className="size-3" /> Confirmed by you, not by a client quote
        </p>
      )}
    </motion.article>
  );
}
