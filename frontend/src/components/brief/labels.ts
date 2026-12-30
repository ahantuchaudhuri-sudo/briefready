import type { Label, Priority } from "@/lib/brief/types";

export const LABEL_ORDER: Label[] = ["confirmed", "unclear", "missing", "excluded"];

/**
 * Label presentation is token-driven (see `.label-*` helpers in index.css),
 * so every chip, dot, card and source highlight adapts to light and dark themes.
 */
export const LABEL_META: Record<
  Label,
  { name: string; section: string; chip: string; card: string; mark: string; dot: string; text: string }
> = {
  confirmed: {
    name: "Confirmed",
    section: "Confirmed requirements",
    chip: "label-chip--confirmed",
    card: "label-card--confirmed",
    mark: "label-mark--confirmed",
    dot: "label-dot--confirmed",
    text: "label-text--confirmed",
  },
  unclear: {
    name: "Unclear",
    section: "Unclear wording",
    chip: "label-chip--unclear",
    card: "label-card--unclear",
    mark: "label-mark--unclear",
    dot: "label-dot--unclear",
    text: "label-text--unclear",
  },
  missing: {
    name: "Missing",
    section: "Missing decisions",
    chip: "label-chip--missing",
    card: "label-card--missing",
    mark: "label-mark--missing",
    dot: "label-dot--missing",
    text: "label-text--missing",
  },
  excluded: {
    name: "Excluded",
    section: "Out of scope (client excluded)",
    chip: "label-chip--excluded",
    card: "label-card--excluded",
    mark: "label-mark--excluded",
    dot: "label-dot--excluded",
    text: "label-text--excluded",
  },
};

export const PRIORITY_META: Record<Priority, { name: string; cls: string }> = {
  high: { name: "High", cls: "priority-pill--high" },
  medium: { name: "Medium", cls: "priority-pill--medium" },
  low: { name: "Low", cls: "priority-pill--low" },
};
