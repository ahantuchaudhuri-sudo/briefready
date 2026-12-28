import { Crosshair, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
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
    <article
      id={`card-${point.id}`}
      data-testid="requirement-item-card"
      data-label={point.label}
      className={cn(
        "group rounded-lg border border-border border-l-4 p-3.5 transition-[box-shadow,transform] duration-200",
        meta.card,
        selected && "flash-in ring-2 ring-[#4ADE80] shadow-[0_0_22px_rgba(34,197,94,0.18)]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-400" data-testid="requirement-topic">
            {TOPIC_NAMES[point.topic]}
          </span>
          {point.change && (
            <span
              data-testid="requirement-change-badge"
              className="rounded border border-[#60A5FA]/40 bg-[#60A5FA]/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#93C5FD]"
            >
              {CHANGE_NAMES[point.change]}
            </span>
          )}
        </span>
        <div className="flex items-center gap-1.5">
          <Select value={point.label} onValueChange={(v: string) => onChange({ label: v as Label })}>
            <SelectTrigger
              size="sm"
              data-testid="requirement-status-select"
              className={cn("h-7 min-w-[118px] border font-mono text-xs", meta.chip)}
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
            size="icon-sm"
            onClick={onDelete}
            aria-label="Delete point"
            data-testid="requirement-delete-button"
            className="text-zinc-500 opacity-60 transition-opacity duration-150 hover:text-[#FB7185] group-hover:opacity-100"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      <Input
        value={point.value}
        onChange={(e) => onChange({ value: e.target.value })}
        data-testid="requirement-value-input"
        className="mt-2 h-9 border-transparent bg-black/20 font-heading text-[15px] font-medium text-zinc-100 transition-colors duration-150 hover:border-border focus-visible:border-primary/60"
      />

      {point.quote !== null ? (
        <button
          type="button"
          onClick={onLocate}
          data-testid="requirement-source-quote"
          className="mt-2 flex w-full items-start gap-2 rounded-md border-l-2 border-[#22C55E]/60 bg-[#1E3A2F]/40 px-2.5 py-1.5 text-left font-mono text-xs text-zinc-300 transition-colors duration-150 hover:bg-[#1E3A2F]/80"
        >
          <Crosshair className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>
            <span className="text-zinc-500">{point.sourceId ? "client replied " : "client wrote "}</span>“{point.quote}”
            {!verified && <span className="ml-1 text-[#FB7185]">(no longer matches the source)</span>}
          </span>
        </button>
      ) : (
        <p className="mt-2 font-mono text-xs text-zinc-500" data-testid="requirement-no-quote">
          Not mentioned anywhere in the request.
        </p>
      )}

      <p className="mt-1.5 text-xs text-zinc-400" data-testid="requirement-note">
        {point.note}
      </p>
      {unsourcedConfirm && (
        <p className="mt-1 flex items-center gap-1 font-mono text-[11px] text-[#FACC15]" data-testid="requirement-manual-flag">
          <ShieldAlert className="size-3" /> Confirmed by you, not by a client quote
        </p>
      )}
    </article>
  );
}
