/**
 * Shared motion tokens for BriefReady.
 * Every animation in the app pulls easing/duration values from here so the
 * whole workspace moves with one consistent, calm physical feel.
 */
export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPRING: { type: "spring"; stiffness: number; damping: number; mass: number } = {
  type: "spring",
  stiffness: 420,
  damping: 36,
  mass: 0.8,
};

export const DURATION = {
  fast: 0.18,
  base: 0.3,
  slow: 0.55,
} as const;
