/**
 * Single source of truth for app-wide motion timing and easing.
 * Mirrors CSS custom properties in src/styles/variables.css.
 */
export const MS = Object.freeze({
  press: 80,
  hover: 120,
  tab: 200,
  menu: 200,
  dialog: 260,
  page: 260,
  countUp: 600,
  ring: 600,
  goalBurst: 360,
  holdDelete: 1200,
});

export const DURATION = Object.freeze({
  press: MS.press / 1000,
  hover: MS.hover / 1000,
  tab: MS.tab / 1000,
  menu: MS.menu / 1000,
  dialog: MS.dialog / 1000,
  page: MS.page / 1000,
  countUp: MS.countUp / 1000,
  ring: MS.ring / 1000,
  goalBurst: MS.goalBurst / 1000,
  holdDelete: MS.holdDelete / 1000,
});

export const STAGGER = Object.freeze({
  item: 0.045,
  maxTotal: 0.36,
});

export const EASE = Object.freeze({
  enter: "power2.out",
  exit: "power2.in",
  move: "power2.inOut",
  countUp: "power3.out",
  linear: "none",
});

/**
 * Computes per-item stagger (capped between 0 and 45ms) so total stagger
 * across any visible group always stays strictly under 400ms.
 */
export function staggerForCount(count, preferred = STAGGER.item) {
  if (!Number.isFinite(count) || count <= 1) return 0;
  return Math.min(preferred, STAGGER.maxTotal / (count - 1));
}
