import { useMemo } from "react";
import { cn } from "@/lib/utils";
import type { BriefPoint, Label } from "@/lib/brief/types";
import { LABEL_META } from "./labels";

const RANK: Record<Label, number> = { unclear: 3, excluded: 2, confirmed: 1, missing: 0 };

interface Segment {
  start: number;
  end: number;
  points: BriefPoint[];
  vague: boolean;
}

function buildSegments(text: string, points: BriefPoint[], vague: { start: number; end: number }[]): Segment[] {
  const bounds = new Set<number>([0, text.length]);
  for (const r of [...points, ...vague]) {
    bounds.add(r.start);
    bounds.add(r.end);
  }
  const sorted = [...bounds].filter((n) => n >= 0 && n <= text.length).sort((a, b) => a - b);
  const segs: Segment[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (a === b) continue;
    segs.push({
      start: a,
      end: b,
      points: points.filter((p) => p.start <= a && p.end >= b),
      vague: vague.some((v) => v.start <= a && v.end >= b),
    });
  }
  return segs;
}

interface Props {
  text: string;
  /** Points whose quote is verified against `text`. */
  points: BriefPoint[];
  vague?: { start: number; end: number }[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** Renders source text with clickable highlights; each point's first segment carries id `src-<pointId>`. */
export default function HighlightedText({ text, points, vague = [], selectedId, onSelect }: Props) {
  const segments = useMemo(() => buildSegments(text, points, vague), [text, points, vague]);
  const firstSegOf = useMemo(() => {
    const m = new Map<string, number>();
    segments.forEach((s, i) => s.points.forEach((p) => !m.has(p.id) && m.set(p.id, i)));
    return m;
  }, [segments]);

  return (
    <>
      {segments.map((seg, i) => {
        const txt = text.slice(seg.start, seg.end);
        if (!seg.points.length) {
          return (
            <span key={i} className={cn(seg.vague && "underline decoration-warn decoration-dotted underline-offset-4")}>
              {txt}
            </span>
          );
        }
        const top = [...seg.points].sort((a, b) => RANK[b.label] - RANK[a.label])[0];
        const target = [...seg.points].sort((a, b) => a.end - a.start - (b.end - b.start))[0];
        const isSel = seg.points.some((p) => p.id === selectedId);
        const anchor = seg.points.find((p) => firstSegOf.get(p.id) === i);
        return (
          <mark
            key={i}
            id={anchor ? `src-${anchor.id}` : undefined}
            data-testid="source-highlight-span"
            data-selected={isSel || undefined}
            title={seg.points.map((p) => `${LABEL_META[p.label].name}: ${p.value}`).join("\n")}
            onClick={() => onSelect(target.id)}
            className={cn(
              "cursor-pointer rounded-[4px] px-0.5 transition-[box-shadow,background-color,filter] duration-200 hover:brightness-95 dark:hover:brightness-125",
              LABEL_META[top.label].mark,
              isSel && "flash-in brightness-105 ring-2 ring-primary",
            )}
          >
            {txt}
          </mark>
        );
      })}
    </>
  );
}
