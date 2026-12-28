import type { Brief, ClientQuestion } from "./types";

export const FOLLOW_UP_DAYS = 3;
const DAY = 86_400_000;

export function askedAt(q: ClientQuestion, b: Brief): number {
  return new Date(q.createdAt ?? b.analysedAt).getTime();
}

export function waitingDays(q: ClientQuestion, b: Brief, now = Date.now()): number {
  return Math.floor((now - askedAt(q, b)) / DAY);
}

/** High-priority, unanswered questions that have waited 3+ days for the client. */
export function overdueQuestions(b: Brief, now = Date.now()): ClientQuestion[] {
  return b.questions.filter((q) => q.priority === "high" && !q.answered && waitingDays(q, b, now) >= FOLLOW_UP_DAYS);
}
