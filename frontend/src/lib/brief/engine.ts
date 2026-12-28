/**
 * BriefReady deterministic rules engine.
 * Same input -> same output. Every Confirmed / Unclear / Excluded point carries the exact
 * client wording (quote) and its character position in the original request. Nothing is
 * invented: anything not mentioned becomes a Missing point valued "To be confirmed".
 */
import type {
  Brief,
  BriefPoint,
  ChecklistItem,
  ClientQuestion,
  ClientReply,
  ReplyChange,
  Label,
  Priority,
  TopicId,
  VagueHit,
} from "./types";

let seq = 0;
export const uid = (p = "id") => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export const TBC = "To be confirmed";

export const TOPIC_NAMES: Record<TopicId, string> = {
  deliverable: "Deliverable",
  pages: "Pages & screens",
  features: "Features",
  content: "Content & copy",
  deadline: "Deadline",
  budget: "Budget",
  design: "Style & design",
  platform: "Platform & tech",
  integrations: "Integrations",
  done: "Definition of done",
  other: "Unrecognised wording",
};

/** Topics that must be settled before quoting; absent ones become Missing. */
export const CORE_TOPICS: TopicId[] = [
  "deliverable",
  "pages",
  "features",
  "content",
  "deadline",
  "budget",
  "design",
  "platform",
  "done",
];

const MONTHS =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DAYS = "monday|tuesday|wednesday|thursday|friday|saturday|sunday";
const NUM_WORDS =
  "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|a|an";

interface TopicDef {
  id: TopicId;
  /** Words that mean the topic is mentioned. */
  keywords: RegExp;
  /** Concrete detail that lets a mention be Confirmed. Undefined = keyword itself is concrete. */
  specific?: RegExp;
  /** Whether "don't need X" makes the point Excluded. */
  negatable: boolean;
  /** Note shown when keyword is present but specific detail is not. */
  needsDetail?: string;
  /** Negation means "client lacks it" (Unclear), not "out of scope". */
  lacking?: boolean;
}

const TOPICS: TopicDef[] = [
  {
    id: "deliverable",
    keywords:
      /\b(website|web ?site|web ?app(?:lication)?|mobile app|ios app|android app|app|landing page|online (?:store|shop)|e-?commerce(?: site| store| website| platform)?|webshop|portal|saas|marketplace|chatbot|plugin|browser extension|crm system|booking system|intranet)\b/gi,
    negatable: true,
  },
  {
    id: "pages",
    keywords:
      /\b(pages?|screens?|sections?|home ?page|about(?:[- ]us)? page|about us|contact(?: us)? page|pricing page|faq(?:s| page)?|services page|portfolio page|gallery page|team page|careers page|product pages?)\b/gi,
    specific: new RegExp(
      `\\b(\\d+|${NUM_WORDS})\\s+(?:[a-z-]+\\s+)?(?:pages?|screens?|sections?)\\b|\\b(home ?page|about(?:[- ]us)? page|about us|contact(?: us)? page|pricing page|faqs?(?: page)?|services page|portfolio page|gallery page|team page|careers page|product pages?|landing page)\\b`,
      "gi",
    ),
    negatable: true,
    needsDetail: "Pages mentioned, but no count or page names given.",
  },
  {
    id: "features",
    keywords:
      /\b(log ?in|sign[- ]?up|sign[- ]?in|registration|user accounts?|authentication|online payments?|payments?|checkout|shopping cart|cart|bookings?|appointments?|reservations?|contact forms?|enquiry forms?|search|filters?|live chat|chat|messaging|notifications?|admin (?:panel|area|dashboard)|cms|blog|newsletter|image gallery|gallery|maps?|reviews?|ratings?|comments?|multi-?lingual|multi-?language|translations?|analytics|reports?|dark mode|subscriptions?|membership|user profiles?|profiles?|file uploads?|uploads?|calendar|dashboard|wishlist|invoic(?:e|es|ing)|inventory)\b/gi,
    negatable: true,
  },
  {
    id: "content",
    keywords:
      /\b(content|copy|copywriting|texts?|images?|photos?|photography|pictures?|videos?|media|logo|illustrations?|icons?|product (?:descriptions|data|photos|list)|stock photos?)\b/gi,
    specific:
      /\b(we(?:'ll| will| can)? (?:provide|supply|send|write|give|share|have)|(?:you|your team) (?:will |should |can )?(?:write|provide|create|source|supply|shoot)|our (?:team|marketing|designer|copywriter)|provided by|supplied by|already have|existing (?:content|copy|images|photos|logo)|we have (?:the |our )?)/gi,
    negatable: true,
    needsDetail: "Content mentioned, but not who writes or supplies it.",
    lacking: true,
  },
  {
    id: "deadline",
    keywords: new RegExp(
      `\\b(deadline|launch(?:ed|ing)?|go[- ]live|live by|due|timeline|ready by|delivered by|deliver(?:y)? by|finish(?:ed)? by|complete(?:d)? by|turnaround|by (?:${DAYS})|(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})|(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?)|(?:within|in)\\s+(?:\\d+|${NUM_WORDS})\\s+(?:days?|weeks?|months?)|end of (?:the )?(?:month|week|year|q[1-4]|${MONTHS}))\\b`,
      "gi",
    ),
    specific: new RegExp(
      `\\b(\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTHS})(?:\\s+\\d{4})?|(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.]\\d{1,2}[/.]\\d{2,4}|(?:within|in)\\s+(?:\\d+|${NUM_WORDS})\\s+(?:days?|weeks?|months?)|(?:by|before|on|until)\\s+(?:next\\s+)?(?:${DAYS})|end of (?:the )?(?:month|week|year|q[1-4]|${MONTHS})|q[1-4]\\s+\\d{4})\\b`,
      "gi",
    ),
    negatable: false,
    needsDetail: "Deadline mentioned, but no date or duration given.",
  },
  {
    id: "budget",
    keywords:
      /([$€£₹]\s?\d[\d,.]*\s?[km]?\b|\b\d[\d,.]*\s?k?\s?(?:usd|eur|gbp|inr|dollars|euros|pounds|rupees)\b|\b(?:budget|cost|costs|price|quote|fee|fees|spend|afford)\b)/gi,
    specific:
      /([$€£₹]\s?\d[\d,.]*\s?[km]?\b(?:\s?(?:-|–|to)\s?[$€£₹]?\s?\d[\d,.]*\s?[km]?\b)?|\b\d[\d,.]*\s?k?\s?(?:usd|eur|gbp|inr|dollars|euros|pounds|rupees)\b)/gi,
    negatable: false,
    needsDetail: "Budget mentioned, but no amount or range given.",
  },
  {
    id: "design",
    keywords:
      /\b(design|style|look and feel|look|feel|theme|colou?rs?|fonts?|typography|branding|brand guidelines?|style guide|figma|mock-?ups?|wireframes?|ui|ux|layout)\b/gi,
    specific:
      /(#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|\bfigma\b|\bbrand guidelines?\b|\bstyle guide\b|\bmock-?ups?\b|\bwireframes?\b|\bexisting brand(?:ing)?\b|\bour (?:logo|brand) colou?rs?\b)/gi,
    negatable: false,
    needsDetail: "Design mentioned, but no guidelines, references or colours given.",
  },
  {
    id: "platform",
    keywords:
      /\b(wordpress|shopify|wix|squarespace|webflow|woocommerce|react native|react|next\.?js|vue|angular|django|laravel|node(?:\.js)?|flutter|ios|android|iphone|mobile[- ]friendly|responsive|hosting|domain|aws|vercel|netlify|firebase|supabase|postgres(?:ql)?|mongodb)\b/gi,
    negatable: true,
  },
  {
    id: "integrations",
    keywords:
      /\b(stripe|paypal|razorpay|square|mailchimp|google analytics|ga4|hubspot|salesforce|zoho|zapier|slack|whatsapp|instagram|facebook|google maps|calendly|quickbooks|xero|crm|erp|third[- ]party|integrat\w*|api)\b/gi,
    specific:
      /\b(stripe|paypal|razorpay|square|mailchimp|google analytics|ga4|hubspot|salesforce|zoho|zapier|slack|whatsapp|instagram|facebook|google maps|calendly|quickbooks|xero)\b/gi,
    negatable: true,
    needsDetail: "Integration mentioned, but no named service.",
  },
  {
    id: "done",
    keywords:
      /\b(done when|definition of done|acceptance|accepted when|sign[- ]?off|approv(?:e|al|ed)|success|kpis?|tested|testing|qa|seo|performance|page speed|lighthouse|accessib\w+|wcag|handover|hand over|training|support|maintenance|revisions?)\b/gi,
    specific:
      /(\b\d+\s*(?:%|rounds?|revisions?|months?|weeks?|days?|seconds?|s\b|ms\b)|\bwcag\s?[\d.]*\s?a{0,3}\b|\blighthouse\b|\bsigned off by\b|\bapproved by\b|\bsign[- ]?off (?:by|from)\b)/gi,
    negatable: false,
    needsDetail: "Quality or completion mentioned, but no measurable standard.",
  },
];

/** Vague terms: each belongs to the topic it leaves undefined. */
const VAGUE: { re: RegExp; topic: TopicId }[] = [
  {
    re: /\b(quickly|quick|asap|a\.s\.a\.p|as soon as possible|soon|fast|urgent(?:ly)?|shortly|right away|immediately|in a hurry|no rush|whenever|flexible timeline|yesterday)\b/gi,
    topic: "deadline",
  },
  {
    re: /\b(modern|sleek|clean|beautiful|nice|cool|stunning|professional|minimal(?:ist)?|attractive|eye-catching|fresh|trendy|elegant|premium|unique|creative|pop|wow|catchy|fancy|polished|(?:like|similar to) (?:apple|airbnb|uber|amazon|stripe|netflix|google|facebook|spotify|nike|tesla|instagram)(?:'s)?)\b/gi,
    topic: "design",
  },
  {
    re: /\b(cheap|affordable|low[- ]?budget|low[- ]?cost|reasonable(?: price)?|tight budget|not (?:too )?expensive|inexpensive|budget-friendly|competitive price)\b/gi,
    topic: "budget",
  },
  {
    re: /\b(?:a few|few|some|several|many|multiple|a couple of|a bunch of|various|a handful of)\s+(?:[a-z-]+\s+)?(?:pages?|screens?|sections?)\b/gi,
    topic: "pages",
  },
  {
    re: /\b(etc\.?|and so on|and stuff|and things|all the usual|the usual|standard features|basic features|everything needed|all features|whatever is needed)\b/gi,
    topic: "features",
  },
  {
    re: /\b(user[- ]friendly|easy to use|intuitive|seamless|robust|scalable|secure|high[- ]quality|top[- ]quality|perfect|best|great|good seo|fast[- ]loading|world[- ]class|state of the art|cutting[- ]edge)\b/gi,
    topic: "done",
  },
];

const HEDGE =
  /\b(maybe|perhaps|possibly|probably|might|not sure|unsure|i think|we think|ideally|if possible|nice to have|optional(?:ly)?|could be|or something|kind of|sort of|tbd|undecided)\b|\?/i;

const NEGATION =
  /\b(don'?t|do not|doesn'?t|does not|didn'?t|no need for|not need(?:ed)?|without|won'?t|will not|no|not|exclud(?:e|ing)|skip|except|never|leave out)\b/i;

const FILLER =
  /^(hi|hello|hey|dear|thanks|thank you|cheers|regards|best|kind regards|many thanks|greetings)\b[\s\w,!.]*$/i;

interface Clause {
  text: string;
  start: number;
  end: number;
}

/** Split into clauses at sentence ends, semicolons, line breaks and contrast words. */
export function splitClauses(text: string): Clause[] {
  const bounds: number[] = [0];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n" || c === "!" || c === "?" || c === ";") bounds.push(i + 1);
    else if (c === "." && (i + 1 >= text.length || /\s/.test(text[i + 1]))) bounds.push(i + 1);
  }
  const contrast = /\s(?=(?:but|however|except|although|though|whereas)\b)/gi;
  for (const m of text.matchAll(contrast)) bounds.push((m.index ?? 0) + 1);
  bounds.push(text.length);
  const sorted = [...new Set(bounds)].sort((a, b) => a - b);
  const out: Clause[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const raw = text.slice(sorted[i], sorted[i + 1]);
    const lead = raw.length - raw.trimStart().length;
    const t = raw.trim();
    if (!t || !/[a-z0-9$€£₹]/i.test(t)) continue;
    const start = sorted[i] + lead;
    out.push({ text: t, start, end: start + t.length });
  }
  return out;
}

interface Hit {
  start: number; // relative to clause
  end: number;
  text: string;
}

function hits(re: RegExp, s: string): Hit[] {
  const out: Hit[] = [];
  re.lastIndex = 0;
  for (const m of s.matchAll(re)) {
    const t = m[0];
    if (!t.trim()) continue;
    out.push({ start: m.index ?? 0, end: (m.index ?? 0) + t.length, text: t });
  }
  return out;
}

/** A keyword is negated if a negation word sits before it in the same list segment. */
function isNegated(clause: string, at: number): boolean {
  const before = clause.slice(0, at);
  const parts = before.split(/,|\band\b|\bwith\b|\bplus\b|\balso\b|\bbut\b/i);
  const seg = parts[parts.length - 1] ?? "";
  // "no blog or shop" carries over "or" because "or" is not a segment break.
  if (/\bno (?:later|more|less) than\b/i.test(seg)) return false;
  return NEGATION.test(seg);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

function uniqueLower(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of list) {
    const k = x.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(x);
    }
  }
  return out;
}

function makePoint(
  text: string,
  clause: Clause,
  topic: TopicId,
  label: Label,
  spanHits: Hit[],
  value: string,
  note: string,
  vagueTerms: string[],
): BriefPoint {
  const s = Math.min(...spanHits.map((h) => h.start));
  const e = Math.max(...spanHits.map((h) => h.end));
  const start = clause.start + s;
  const end = clause.start + e;
  const quote = text.slice(start, end);
  return { id: uid("pt"), topic, label, value, quote, start, end, vagueTerms, note };
}

/** Safety check: a point whose quote doesn't match the text at its position can't be Confirmed. */
export function quoteMatches(text: string, p: BriefPoint): boolean {
  return p.quote !== null && text.slice(p.start, p.end) === p.quote;
}

function analyseClause(text: string, clause: Clause, vagueOut: VagueHit[]): BriefPoint[] {
  const s = clause.text;
  const points: BriefPoint[] = [];
  const hedged = HEDGE.test(s);
  const hedgeWord = s.match(HEDGE)?.[0];

  // Vague terms in this clause, grouped by topic
  const vagueByTopic = new Map<TopicId, Hit[]>();
  for (const v of VAGUE) {
    for (const h of hits(v.re, s)) {
      const list = vagueByTopic.get(v.topic) ?? [];
      list.push(h);
      vagueByTopic.set(v.topic, list);
      vagueOut.push({
        term: h.text,
        topic: v.topic,
        start: clause.start + h.start,
        end: clause.start + h.end,
      });
    }
  }

  const matchedTopics = new Set<TopicId>();

  for (const def of TOPICS) {
    let kw = hits(def.keywords, s);
    // "pricing page" belongs to pages, not budget; "fast" is handled as vague deadline
    if (def.id === "budget") kw = kw.filter((h) => !/^price$/i.test(h.text) || !/page/i.test(s.slice(h.end, h.end + 6)));
    const vague = vagueByTopic.get(def.id) ?? [];
    if (!kw.length && !vague.length) continue;
    matchedTopics.add(def.id);

    const negated = def.negatable ? kw.filter((h) => isNegated(s, h.start)) : [];
    const positive = kw.filter((h) => !negated.includes(h));

    if (negated.length && def.lacking) {
      const names = uniqueLower(negated.map((h) => norm(h.text)));
      points.push(
        makePoint(
          text,
          clause,
          def.id,
          "unclear",
          negated,
          `Not available from client: ${names.join(", ")}`,
          "Client says they don't have this. Someone must create or source it.",
          [],
        ),
      );
    } else if (negated.length) {
      const names = uniqueLower(negated.map((h) => norm(h.text)));
      points.push(
        makePoint(
          text,
          clause,
          def.id,
          "excluded",
          negated,
          `Not wanted: ${names.join(", ")}`,
          "Client explicitly excluded this. Recorded as out of scope, never as a deliverable.",
          [],
        ),
      );
    }

    if (!positive.length && !vague.length) continue;

    const spec = def.specific ? hits(def.specific, s) : [];

    // Several different dates / amounts / page counts in one sentence: one point each, so the clash check sees them.
    const clashable = def.id === "deadline" || def.id === "budget" || def.id === "pages";
    const numericSpec = def.id === "pages" ? spec.filter((h) => /^\S+\s/.test(norm(h.text)) && /pages?|screens?|sections?$/i.test(h.text)) : spec;
    if (clashable && !vague.length && !hedged && uniqueLower(numericSpec.map((h) => norm(h.text))).length > 1) {
      for (const h of numericSpec) {
        points.push(makePoint(text, clause, def.id, "confirmed", [h], cap(norm(h.text)), "Clear match in the client's own words.", []));
      }
      continue;
    }

    const vagueTerms = uniqueLower(vague.map((h) => norm(h.text)));
    const span = [...positive, ...spec, ...vague];

    let label: Label = "confirmed";
    let note = "Clear match in the client's own words.";
    let value: string;

    if (def.id === "content" && spec.length && positive.length) {
      value = `${uniqueLower(positive.map((h) => norm(h.text))).join(", ")}: "${norm(spec[0].text)}"`;
    } else if (def.specific && spec.length) {
      value = uniqueLower(spec.map((h) => norm(h.text))).join(", ");
    } else if (positive.length) {
      value = uniqueLower(positive.map((h) => norm(h.text))).join(", ");
    } else {
      value = TBC;
    }

    if (vague.length) {
      label = "unclear";
      note = `Vague wording: ${vagueTerms.map((t) => `"${t}"`).join(", ")}. Not defined by the client.`;
      if (!spec.length) value = `${vagueTerms.map((t) => `"${t}"`).join(", ")} (${TBC.toLowerCase()})`;
    } else if (def.specific && !spec.length && def.needsDetail) {
      label = "unclear";
      note = def.needsDetail;
      value = `${value} (${TBC.toLowerCase()})`;
    }
    if (hedged && label === "confirmed") {
      label = "unclear";
      const hh = hits(new RegExp(HEDGE.source, "gi"), s).filter((h) => h.text !== "?");
      span.push(...hh);
      note = `Hedged wording ("${hedgeWord}"). Client has not committed to this.`;
    }
    value = cap(value);
    points.push(makePoint(text, clause, def.id, label, span, value, note, vagueTerms));
  }

  if (!matchedTopics.size && !FILLER.test(s) && s.split(/\s+/).length >= 3) {
    points.push(
      makePoint(
        text,
        clause,
        "other",
        "unclear",
        [{ start: 0, end: s.length, text: s }],
        TBC,
        "No topic word recognised by the rules. Check this wording yourself.",
        [],
      ),
    );
  }
  return points;
}

const clashKey = (p: BriefPoint) => p.value.toLowerCase().replace(/[^a-z0-9$€£₹]/g, "");

/** Clash check: conflicting page counts, deadlines or budgets in the same request. */
function clashCheck(points: BriefPoint[]): Map<TopicId, string[]> {
  const clashes = new Map<TopicId, string[]>();
  for (const topic of ["pages", "deadline", "budget"] as TopicId[]) {
    const confirmed = points.filter((p) => p.topic === topic && p.label === "confirmed");
    const distinct = uniqueLower(confirmed.map((p) => p.value));
    if (topic === "pages") {
      // only numeric counts can clash; named pages can co-exist
      const counts = confirmed.filter((p) => /\d|one|two|three|four|five|six|seven|eight|nine|ten/i.test(p.value));
      if (new Set(counts.map(clashKey)).size < 2) continue;
      counts.forEach((p) => markClash(p));
      clashes.set(topic, uniqueLower(counts.map((p) => p.value)));
      continue;
    }
    if (distinct.length < 2) continue;
    confirmed.forEach((p) => markClash(p));
    clashes.set(topic, distinct);
  }
  return clashes;
}

function markClash(p: BriefPoint) {
  p.label = "unclear";
  p.note = "Clash: the request gives conflicting values for this topic.";
}

const MISSING_Q: Record<TopicId, string> = {
  deliverable: "What exactly should we deliver (e.g. website, web app, mobile app, online store)?",
  pages: "How many pages or screens do you need, and what is each one called?",
  features: "Which features must work at launch (e.g. contact form, login, payments, booking)?",
  content: "Who will write the copy and supply images, logo and other media, and by when?",
  deadline: "What is the exact launch date, and is it fixed or flexible?",
  budget: "What budget or price range have you set for this project?",
  design: "Do you have brand guidelines, colours, or 2–3 reference sites whose style you like?",
  platform:
    "Do you have a preferred platform or technology (e.g. WordPress, Shopify, custom code), and who handles hosting and the domain?",
  integrations: "Does this need to connect to any other tools or services (payments, email, CRM)?",
  done: "How will we know the project is finished: who signs it off, and what must be true at handover?",
  other: "Could you clarify this part of your request?",
};

function vagueQuestion(topic: TopicId, terms: string[]): string {
  const t = terms.map((x) => `"${x}"`).join(" and ");
  switch (topic) {
    case "deadline":
      return `You wrote ${t}. What exact date do you need this live, and is it a hard deadline?`;
    case "design":
      return `You wrote ${t}. Can you share 2–3 sites whose style you like, plus any brand colours or fonts?`;
    case "budget":
      return `You wrote ${t}. What budget range in numbers works for you?`;
    case "pages":
      return `You wrote ${t}. Exactly how many pages do you need, and what are they called?`;
    case "features":
      return `You wrote ${t}. Can you list every feature you expect, so nothing is assumed?`;
    case "done":
      return `You wrote ${t}. How should we measure this (e.g. load time, accessibility level, sign-off person)?`;
    default:
      return `You wrote ${t}. What exactly do you mean?`;
  }
}

export function questionFor(p: BriefPoint): { text: string; priority: Priority } | null {
  const high: TopicId[] = ["deliverable", "deadline", "budget", "pages"];
  if (p.label === "missing")
    return { text: MISSING_Q[p.topic], priority: high.includes(p.topic) ? "high" : "medium" };
  if (p.label !== "unclear") return null;
  const priority: Priority = p.topic === "other" ? "low" : high.includes(p.topic) ? "high" : "medium";
  if (p.note.startsWith("Clash")) return null; // handled by clash questions
  if (p.vagueTerms.length) return { text: vagueQuestion(p.topic, p.vagueTerms), priority };
  if (p.note.startsWith("Hedged"))
    return { text: `You wrote "${p.quote}". Is ${p.value.toLowerCase()} required at launch, or optional?`, priority };
  if (p.topic === "other") return { text: `Could you clarify what you mean by "${p.quote}"?`, priority };
  if (p.topic === "content")
    return {
      text: `Who will write or supply the ${p.value
        .replace(/ \(to be confirmed\)$/i, "")
        .replace(/^Not available from client: /, "")
        .replace(/:.*$/, "")
        .toLowerCase()}, and by when?`,
      priority,
    };
  return { text: MISSING_Q[p.topic], priority };
}

const CHECKLIST_TOPICS: TopicId[] = ["deliverable", "pages", "features", "integrations", "content", "platform"];

export function buildChecklist(points: BriefPoint[]): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  for (const p of points) {
    if (!CHECKLIST_TOPICS.includes(p.topic)) continue;
    if (p.label !== "confirmed" && p.label !== "unclear") continue;
    const tbc = p.label === "unclear" ? " (to be confirmed)" : "";
    const lacking = p.value.startsWith("Not available from client: ");
    const base = p.value.replace(/ \(to be confirmed\)$/i, "").replace(/^Not available from client: /, "");
    const parts = p.topic === "features" || p.topic === "integrations" ? base.split(", ") : [base];
    for (const part of parts) {
      items.push({
        id: uid("ck"),
        text: `${TOPIC_NAMES[p.topic]}: ${cap(part)}${lacking ? " (client doesn't have it yet)" : tbc}`,
        done: false,
        pointId: p.id,
      });
    }
  }
  return items;
}

export function analyse(request: string): Brief {
  const text = request;
  const vagueHits: VagueHit[] = [];
  let points: BriefPoint[] = [];
  for (const c of splitClauses(text)) points.push(...analyseClause(text, c, vagueHits));

  // Safety: no Confirmed point without a verbatim quote at its recorded position.
  points = points.map((p) =>
    p.label === "confirmed" && !quoteMatches(text, p)
      ? { ...p, label: "unclear", note: "Quote could not be verified at its position." }
      : p,
  );

  const clashes = clashCheck(points);

  for (const topic of CORE_TOPICS) {
    if (!points.some((p) => p.topic === topic && p.label !== "excluded")) {
      points.push({
        id: uid("pt"),
        topic,
        label: "missing",
        value: TBC,
        quote: null,
        start: -1,
        end: -1,
        vagueTerms: [],
        note: "Not mentioned anywhere in the request.",
      });
    }
  }

  const questions: ClientQuestion[] = [];
  const seen = new Set<string>();
  const pushQ = (text: string, topic: TopicId, priority: Priority) => {
    if (seen.has(text)) return;
    seen.add(text);
    questions.push({ id: uid("q"), text, topic, priority, source: "rules", createdAt: new Date().toISOString() });
  };
  for (const [topic, vals] of clashes) {
    pushQ(
      `Your request mentions ${vals.map((v) => `"${v}"`).join(" and ")} for ${TOPIC_NAMES[topic].toLowerCase()}. Which one is correct?`,
      topic,
      "high",
    );
  }
  for (const p of points) {
    const q = questionFor(p);
    if (q) pushQ(q.text, p.topic, q.priority);
  }
  const order: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
  questions.sort((a, b) => order[a.priority] - order[b.priority]);

  const deliverable = points.find((p) => p.topic === "deliverable" && p.label !== "missing" && p.label !== "excluded");
  const title = deliverable ? `Draft brief: ${deliverable.value.replace(/ \(to be confirmed\)$/i, "")}` : "Draft brief: project";

  return {
    id: uid("brief"),
    title,
    request: text,
    points,
    checklist: buildChecklist(points),
    questions,
    vagueHits,
    analysedAt: new Date().toISOString(),
  };
}

/** Text a point's quote must match: the original request or the client reply it came from. */
export function sourceTextFor(b: Brief, p: BriefPoint): string {
  if (!p.sourceId) return b.request;
  return b.replies?.find((r) => r.id === p.sourceId)?.text ?? "";
}

const OPEN = (l: Label) => l === "unclear" || l === "missing";
const stripTbc = (v: string) => v.replace(/ \(to be confirmed\)$/i, "");

/**
 * Client reply update: re-run the same rules on the client's answer and merge it into the brief.
 * Open points (Unclear / Missing) whose topic is now answered clearly become Confirmed, quoting the reply.
 */
export function applyReply(b: Brief, replyText: string): Brief {
  const reply: ClientReply = { id: uid("reply"), text: replyText, at: new Date().toISOString() };
  const ra = analyse(replyText);
  const incoming = ra.points.filter((p) => p.label !== "missing" && p.topic !== "other");
  let points = [...b.points];
  const changes: ReplyChange[] = [];
  const resolvedTopics = new Set<TopicId>();
  const touched: BriefPoint[] = [];

  const fromReply = (rp: BriefPoint, patch: Partial<BriefPoint>): Partial<BriefPoint> => ({
    value: rp.value,
    quote: rp.quote,
    start: rp.start,
    end: rp.end,
    vagueTerms: rp.vagueTerms,
    sourceId: reply.id,
    ...patch,
  });

  // Process topic by topic so several reply points on one topic are handled together.
  const topics = [...new Set(incoming.map((p) => p.topic))];
  for (const topic of topics) {
    const rps = incoming.filter((p) => p.topic === topic);
    for (const rp of rps) {
      const open = points.filter((p) => p.topic === topic && OPEN(p.label) && !touched.some((t) => t.id === p.id));
      const name = TOPIC_NAMES[topic];
      if (rp.label === "excluded") {
        // An exclusion never answers an open question; it is recorded as new out-of-scope wording.
        if (points.some((p) => p.label === "excluded" && p.value.toLowerCase() === rp.value.toLowerCase())) continue;
        const np: BriefPoint = { ...rp, id: uid("pt"), sourceId: reply.id, change: "new", note: "Excluded in client reply." };
        points.push(np);
        touched.push(np);
        changes.push({ kind: "new", topic, text: `${name}: ${rp.value.toLowerCase()} (out of scope)` });
      } else if (open.length && rp.label === "confirmed") {
        const [first, ...rest] = open;
        const was = first.label === "missing" ? "missing" : `unclear (${first.value})`;
        const upd = { ...first, ...fromReply(rp, { label: "confirmed" as const, change: "resolved" as const, note: `Resolved by client reply. Was ${was}.` }) };
        points = points.filter((p) => !rest.includes(p)).map((p) => (p.id === first.id ? upd : p));
        touched.push(upd);
        resolvedTopics.add(topic);
        changes.push({ kind: "resolved", topic, text: `${name}: now confirmed as "${rp.value}"` });
      } else if (open.length && rp.label === "unclear") {
        const first = open[0];
        const upd = { ...first, ...fromReply(rp, { label: "unclear" as const, change: "updated" as const, note: `Client replied, but it is still not clear. ${rp.note}` }) };
        points = points.map((p) => (p.id === first.id ? upd : p));
        touched.push(upd);
        changes.push({ kind: "updated", topic, text: `${name}: reply still unclear ("${rp.quote}")` });
      } else {
        const sameTopic = points.filter((p) => p.topic === topic && p.label === rp.label);
        if (sameTopic.some((p) => stripTbc(p.value).toLowerCase() === stripTbc(rp.value).toLowerCase())) continue;
        const single = topic === "deadline" || topic === "budget" || topic === "deliverable";
        const existing = points.find((p) => p.topic === topic && p.label === "confirmed");
        if (single && existing && rp.label === "confirmed") {
          const upd = { ...existing, ...fromReply(rp, { change: "changed" as const, note: `Changed by client reply. Was "${existing.value}".` }) };
          points = points.map((p) => (p.id === existing.id ? upd : p));
          touched.push(upd);
          changes.push({ kind: "changed", topic, text: `${name}: changed from "${existing.value}" to "${rp.value}"` });
        } else {
          const np: BriefPoint = { ...rp, id: uid("pt"), sourceId: reply.id, change: "new", note: `New in client reply. ${rp.note}` };
          points.push(np);
          touched.push(np);
          changes.push({ kind: "new", topic, text: `${name}: added "${rp.value}" (${rp.label})` });
        }
      }
    }
  }

  // Questions on resolved topics are answered; new unclear points get a question.
  const questions = b.questions.map((q) => (resolvedTopics.has(q.topic) && !q.answered ? { ...q, answered: true } : q));
  const known = new Set(questions.map((q) => q.text));
  for (const p of touched) {
    if (p.label !== "unclear") continue;
    const q = questionFor(p);
    if (q && !known.has(q.text)) {
      known.add(q.text);
      questions.push({ id: uid("q"), text: q.text, topic: p.topic, priority: q.priority, source: "rules", createdAt: reply.at });
    }
  }

  // Checklist: rebuild items linked to touched points, keep everything else (template / manual items).
  const touchedIds = new Set(touched.map((p) => p.id));
  const checklist = [
    ...b.checklist.filter((c) => !c.pointId || !touchedIds.has(c.pointId)),
    ...buildChecklist(touched),
  ];

  for (const p of points.filter((x) => OPEN(x.label))) {
    changes.push({ kind: "open", topic: p.topic, text: `${TOPIC_NAMES[p.topic]}: still ${p.label}` });
  }
  if (!incoming.length) changes.unshift({ kind: "open", topic: "other", text: "The rules found no clear answers in this reply." });

  return {
    ...b,
    points,
    questions,
    checklist,
    replies: [...(b.replies ?? []), reply],
    lastReplyChanges: changes,
  };
}
