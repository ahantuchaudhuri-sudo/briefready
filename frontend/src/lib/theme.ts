import { flushSync } from "react-dom";

export type ThemeChoice = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "briefready-theme";
export const THEME_CYCLE: ThemeChoice[] = ["light", "dark", "system"];

export function resolveTheme(choice: ThemeChoice): "light" | "dark" {
  if (choice === "system") {
    if (typeof window === "undefined") return "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return choice;
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
};

/**
 * Change theme with a circular View Transition that expands from the control
 * the user clicked (falling back to an instant swap when unsupported or when
 * reduced motion is requested). `next-themes` applies the class in an effect,
 * so we flush synchronously to make sure the new theme is in the DOM before
 * the browser snapshots the "new" state.
 */
export function applyTheme(
  setTheme: (theme: string) => void,
  next: ThemeChoice,
  origin?: { x: number; y: number },
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  const commit = () => {
    flushSync(() => setTheme(next));
    const resolved = resolveTheme(next);
    root.classList.remove("light", "dark");
    root.classList.add(resolved);
    root.style.colorScheme = resolved;
  };

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as ViewTransitionDocument;
  if (reduce || typeof doc.startViewTransition !== "function") {
    commit();
    return;
  }

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? 72;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.style.setProperty("--vt-x", `${x}px`);
  root.style.setProperty("--vt-y", `${y}px`);
  root.style.setProperty("--vt-r", `${radius}px`);
  root.dataset.vt = "circle";

  const transition = doc.startViewTransition(() => {
    commit();
  });
  const cleanup = () => {
    delete root.dataset.vt;
  };
  transition.finished.then(cleanup, cleanup);
}
