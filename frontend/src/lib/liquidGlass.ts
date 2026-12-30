/**
 * Liquid glass 2.0 — pointer-reactive specular highlight.
 *
 * One delegated pointer listener drives every glass surface (`.glass-panel`,
 * `.glass-card`, `.glass-toolbar`, `.glass-dialog`, `.glass-sheet`,
 * `.glass-popover`). It writes `--mx` / `--my` (the pointer position in %)
 * and toggles `.is-glinting`; the visual treatment lives in index.css so it
 * stays theme-aware. Disabled for touch, reduced motion and reduced transparency.
 */
const GLASS_SELECTOR = ".glass-panel, .glass-card, .glass-toolbar, .glass-dialog, .glass-sheet, .glass-popover";

export function installLiquidGlass(): () => void {
  if (typeof window === "undefined") return () => {};
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return () => {};
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  if (window.matchMedia("(prefers-reduced-transparency: reduce)").matches) return () => {};

  let active: HTMLElement | null = null;
  let frame = 0;
  let lastX = 0;
  let lastY = 0;

  const clear = () => {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (active) active.classList.remove("is-glinting");
    active = null;
  };

  const paint = () => {
    frame = 0;
    if (!active) return;
    const rect = active.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((lastX - rect.left) / rect.width) * 100;
    const y = ((lastY - rect.top) / rect.height) * 100;
    active.style.setProperty("--mx", `${x.toFixed(1)}%`);
    active.style.setProperty("--my", `${y.toFixed(1)}%`);
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const target = event.target instanceof Element ? (event.target.closest(GLASS_SELECTOR) as HTMLElement | null) : null;
    if (target !== active) {
      if (active) active.classList.remove("is-glinting");
      active = target;
      if (active) active.classList.add("is-glinting");
    }
    if (!active) return;
    lastX = event.clientX;
    lastY = event.clientY;
    if (!frame) frame = requestAnimationFrame(paint);
  };

  const onPointerOut = (event: PointerEvent) => {
    if (!event.relatedTarget) clear();
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerout", onPointerOut, { passive: true });
  window.addEventListener("blur", clear);
  window.addEventListener("scroll", clear, { passive: true, capture: true });

  return () => {
    clear();
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerout", onPointerOut);
    window.removeEventListener("blur", clear);
    window.removeEventListener("scroll", clear, true);
  };
}
