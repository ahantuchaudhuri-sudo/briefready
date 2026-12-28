import type { Label, Priority } from "@/lib/brief/types";

export const LABEL_ORDER: Label[] = ["confirmed", "unclear", "missing", "excluded"];

export const LABEL_META: Record<
  Label,
  { name: string; section: string; chip: string; card: string; mark: string; dot: string; text: string }
> = {
  confirmed: {
    name: "Confirmed",
    section: "Confirmed requirements",
    chip: "bg-[#166534] text-[#DCFCE7] border-[#22C55E]/50",
    card: "bg-[#0D2218] border-l-[#22C55E]",
    mark: "bg-[#22C55E]/20 border-b-2 border-[#22C55E] text-[#ECFDF5]",
    dot: "bg-[#22C55E]",
    text: "text-[#4ADE80]",
  },
  unclear: {
    name: "Unclear",
    section: "Unclear wording",
    chip: "bg-[#854D0E] text-[#FEF08A] border-[#EAB308]/50",
    card: "bg-[#2A1D0B] border-l-[#EAB308]",
    mark: "bg-[#EAB308]/20 border-b-2 border-[#EAB308] text-[#FEF3C7]",
    dot: "bg-[#EAB308]",
    text: "text-[#FACC15]",
  },
  missing: {
    name: "Missing",
    section: "Missing decisions",
    chip: "bg-[#9F1239] text-[#FFE4E6] border-[#F43F5E]/50",
    card: "bg-[#281216] border-l-[#F43F5E]",
    mark: "",
    dot: "bg-[#F43F5E]",
    text: "text-[#FB7185]",
  },
  excluded: {
    name: "Excluded",
    section: "Out of scope (client excluded)",
    chip: "bg-[#3F3F46] text-[#F4F4F5] border-[#71717A]/50",
    card: "bg-[#18181B] border-l-[#71717A]",
    mark: "bg-zinc-500/20 border-b-2 border-dashed border-zinc-400 text-zinc-200 line-through decoration-zinc-500",
    dot: "bg-zinc-400",
    text: "text-zinc-300",
  },
};

export const PRIORITY_META: Record<Priority, { name: string; cls: string }> = {
  high: { name: "High", cls: "text-[#FB7185] border-[#F43F5E]/40 bg-[#F43F5E]/10" },
  medium: { name: "Medium", cls: "text-[#FACC15] border-[#EAB308]/40 bg-[#EAB308]/10" },
  low: { name: "Low", cls: "text-zinc-300 border-zinc-500/40 bg-zinc-500/10" },
};
