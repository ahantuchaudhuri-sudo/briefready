import { TOPIC_NAMES } from "./engine";
import type { Brief, BriefPoint, ExportBriefPayload, Label } from "./types";

const SECTIONS: { label: Label; title: string }[] = [
  { label: "confirmed", title: "Confirmed requirements" },
  { label: "unclear", title: "Unclear wording (client must define)" },
  { label: "missing", title: "Missing decisions" },
  { label: "excluded", title: "Out of scope (client excluded)" },
];

const PRIORITY = { high: "High", medium: "Medium", low: "Low" } as const;

function pointLine(p: BriefPoint, md: boolean): string {
  const topic = md ? `**${TOPIC_NAMES[p.topic]}:**` : `${TOPIC_NAMES[p.topic]}:`;
  const quote = p.quote ? ` (client ${p.sourceId ? "replied" : "wrote"}: "${p.quote}")` : "";
  const note = p.label === "unclear" && p.note ? ` - ${p.note}` : "";
  return `- ${topic} ${p.value}${quote}${note}`;
}

export function toMarkdown(b: Brief): string {
  const out: string[] = [];
  out.push(`# ${b.title}`, "");
  out.push(`_Draft brief prepared with BriefReady. Confirmed points quote the client's exact words; nothing has been assumed._`, "");
  out.push("## Original request", "", ...b.request.split("\n").map((l) => `> ${l}`), "");
  for (const s of SECTIONS) {
    const pts = b.points.filter((p) => p.label === s.label);
    if (!pts.length) continue;
    out.push(`## ${s.title}`, "", ...pts.map((p) => pointLine(p, true)), "");
  }
  if (b.checklist.length) {
    out.push("## Deliverables checklist", "", ...b.checklist.map((c) => `- [${c.done ? "x" : " "}] ${c.text}${c.source === "template" ? " _(standard item)_" : ""}`), "");
  }
  if (b.questions.length) {
    out.push("## Questions for the client", "", ...b.questions.map((q, i) => `${i + 1}. ${q.answered ? "~~" + q.text + "~~ (answered)" : `${q.text} _(${PRIORITY[q.priority]})_`}`), "");
  }
  for (const [i, r] of (b.replies ?? []).entries()) {
    out.push(`## Client reply ${i + 1}`, "", ...r.text.split("\n").map((l) => `> ${l}`), "");
  }
  return out.join("\n");
}

export function toPlainText(b: Brief): string {
  const out: string[] = [];
  out.push(b.title.toUpperCase(), "");
  out.push("ORIGINAL REQUEST", ...b.request.split("\n").map((l) => `  "${l}"`), "");
  for (const s of SECTIONS) {
    const pts = b.points.filter((p) => p.label === s.label);
    if (!pts.length) continue;
    out.push(s.title.toUpperCase(), ...pts.map((p) => pointLine(p, false)), "");
  }
  if (b.checklist.length) {
    out.push("DELIVERABLES CHECKLIST", ...b.checklist.map((c) => `[${c.done ? "x" : " "}] ${c.text}${c.source === "template" ? " (standard item)" : ""}`), "");
  }
  if (b.questions.length) out.push(questionsText(b), "");
  for (const [i, r] of (b.replies ?? []).entries()) {
    out.push(`CLIENT REPLY ${i + 1}`, ...r.text.split("\n").map((l) => `  "${l}"`), "");
  }
  return out.join("\n");
}

export function questionsText(b: Brief): string {
  const open = b.questions.filter((q) => !q.answered);
  return ["QUESTIONS FOR THE CLIENT", ...open.map((q, i) => `${i + 1}. ${q.text}`)].join("\n");
}

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Fallback for iframes / non-secure contexts
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (!ok) throw new Error("Clipboard blocked");
  }
}

export function downloadFile(name: string, content: string, type = "text/markdown") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Shape sent to the backend for PDF and Notion export (mirrors backend/models/export.py). */
export function toExportPayload(b: Brief): ExportBriefPayload {
  return {
    title: b.title || "Draft brief",
    request: b.request,
    points: b.points.map((p) => ({ topic: TOPIC_NAMES[p.topic], label: p.label, value: p.value, quote: p.quote, note: p.note })),
    checklist: b.checklist.map((c) => ({ text: c.source === "template" ? `${c.text} (standard item)` : c.text, done: c.done })),
    questions: b.questions.map((q) => ({ text: q.text, priority: q.priority, answered: !!q.answered })),
    replies: (b.replies ?? []).map((r) => r.text),
  };
}

export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Ready-to-send email body: greeting, open questions (high first), the quoted request. */
export function questionsEmail(b: Brief): { subject: string; body: string } {
  const order = { high: 0, medium: 1, low: 2 } as const;
  const open = b.questions.filter((q) => !q.answered).sort((x, y) => order[x.priority] - order[y.priority]);
  const project = b.title.replace(/^Draft brief:\s*/i, "") || "your project";
  const body = [
    "Hi,",
    "",
    `Thanks for your message about ${project}. Before I can send an accurate quote, could you help me with a few details?`,
    "",
    ...open.map((q, i) => `${i + 1}. ${q.text}`),
    "",
    "For reference, here is your original request:",
    ...b.request.split("\n").map((l) => `> ${l}`),
    "",
    "Thanks,",
  ].join("\n");
  return { subject: `A few questions about ${project}`, body };
}
