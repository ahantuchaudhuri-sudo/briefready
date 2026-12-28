export type Label = "confirmed" | "unclear" | "missing" | "excluded";

export type TopicId =
  | "deliverable"
  | "pages"
  | "features"
  | "content"
  | "deadline"
  | "budget"
  | "design"
  | "platform"
  | "integrations"
  | "done"
  | "other";

export type Priority = "high" | "medium" | "low";

export interface BriefPoint {
  id: string;
  topic: TopicId;
  label: Label;
  value: string;
  /** Exact client wording; null for Missing points. */
  quote: string | null;
  start: number;
  end: number;
  vagueTerms: string[];
  note: string;
  /** Where the quote comes from: undefined = original request, otherwise a ClientReply id. */
  sourceId?: string;
  /** Set when a client reply changed this point. */
  change?: "resolved" | "updated" | "changed" | "new";
}

export interface ClientReply {
  id: string;
  text: string;
  at: string;
}

export interface ReplyChange {
  kind: "resolved" | "updated" | "changed" | "new" | "open";
  topic: TopicId;
  text: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  pointId: string | null;
  source?: "brief" | "template" | "user";
}

export interface ClientQuestion {
  id: string;
  text: string;
  topic: TopicId;
  priority: Priority;
  source: "rules" | "ai" | "user";
  answered?: boolean;
  /** When the question was drafted (ISO). Older saves fall back to brief.analysedAt. */
  createdAt?: string;
}

export interface VagueHit {
  term: string;
  topic: TopicId;
  start: number;
  end: number;
}

export interface Brief {
  id?: string;
  updatedAt?: string;
  notionRowId?: string;
  notionRowUrl?: string;
  calendarEventId?: string;
  calendarEventUrl?: string;
  title: string;
  request: string;
  points: BriefPoint[];
  checklist: ChecklistItem[];
  questions: ClientQuestion[];
  vagueHits: VagueHit[];
  analysedAt: string;
  replies?: ClientReply[];
  lastReplyChanges?: ReplyChange[];
}

// Mirrors backend/models/ai.py
export interface AiQuestionIn {
  topic: string;
  label: string;
  value: string;
}

export interface AiSuggestRequest {
  request_text: string;
  points: AiQuestionIn[];
  existing_questions: string[];
}

export interface AiSuggestedQuestion {
  text: string;
  topic: string;
  priority: Priority;
}

export interface AiSuggestResponse {
  questions: AiSuggestedQuestion[];
  model: string;
}

// Mirrors backend/models/export.py
export interface ExportPoint {
  topic: string;
  label: string;
  value: string;
  quote: string | null;
  note: string;
}

export interface ExportBriefPayload {
  title: string;
  request: string;
  points: ExportPoint[];
  checklist: { text: string; done: boolean }[];
  questions: { text: string; priority: string; answered: boolean }[];
  replies: string[];
}

// Mirrors backend/models/notion.py
export interface NotionParent {
  id: string;
  title: string;
}

export interface NotionParentsResponse {
  parents: NotionParent[];
}

export interface NotionExportRequest {
  parent_id: string;
  brief: ExportBriefPayload;
}

export interface NotionBoardSaveRequest {
  parent_id: string;
  row_id: string | null;
  brief: ExportBriefPayload;
}

export interface NotionBoardSaveResponse {
  row_id: string;
  url: string;
  database_id: string;
  database_url: string;
  created: boolean;
}

export interface NotionExportResponse {
  url: string;
  page_id: string;
}

// Mirrors backend/models/gmail.py
export interface GmailProfile {
  email: string;
}

export interface GmailDraftRequest {
  to: string | null;
  subject: string;
  body: string;
}

export interface GmailDraftResponse {
  draft_id: string;
  url: string;
}

// Mirrors backend/models/calendar.py
export interface DeadlineParseRequest {
  text: string;
}

export interface DeadlineParseResponse {
  date: string | null;
  timezone: string;
  today: string;
}

export interface CalendarDeadlineRequest {
  event_id: string | null;
  date: string;
  title: string;
  description: string;
  reminder_days: number;
}

export interface CalendarDeadlineResponse {
  event_id: string;
  url: string;
  updated: boolean;
}
