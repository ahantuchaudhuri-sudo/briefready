import type { Brief } from "./types";

const KEY = "briefready:library:v1";

export function loadLibrary(): Brief[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Brief[]) : [];
  } catch {
    return [];
  }
}

export function saveLibrary(list: Brief[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

/** Insert or replace by id, newest first. */
export function upsert(list: Brief[], b: Brief): Brief[] {
  if (!b.id) return list;
  const next = list.filter((x) => x.id !== b.id);
  return [b, ...next];
}
