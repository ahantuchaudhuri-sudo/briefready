export const SECTION_IDS = [
  "sec-confirmed",
  "sec-unclear",
  "sec-missing",
  "sec-excluded",
  "sec-checklist",
  "sec-questions",
  "sec-reply",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

export const SECTION_LABELS: Record<SectionId, string> = {
  "sec-confirmed": "Confirmed requirements",
  "sec-unclear": "Unclear wording",
  "sec-missing": "Missing decisions",
  "sec-excluded": "Out of scope",
  "sec-checklist": "Deliverables checklist",
  "sec-questions": "Client questions",
  "sec-reply": "Client reply",
};

export const SECTION_SHORT_LABELS: Record<SectionId, string> = {
  "sec-confirmed": "Confirmed",
  "sec-unclear": "Unclear",
  "sec-missing": "Missing",
  "sec-excluded": "Excluded",
  "sec-checklist": "Checklist",
  "sec-questions": "Questions",
  "sec-reply": "Reply",
};
