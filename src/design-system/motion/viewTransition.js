function prefersReduced() {
  return typeof window === "undefined" ||
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

/**
 * Circular View Transition reveal expanding from a toggle button center.
 * Falls back synchronously when View Transitions are unsupported or motion is reduced.
 */
export function revealThemeFromPoint(origin, apply) {
  const canTransition =
    !prefersReduced() &&
    typeof document !== "undefined" &&
    typeof document.startViewTransition === "function";

  if (!canTransition || !origin) {
    apply();
    return;
  }

  const x = origin.x;
  const y = origin.y;
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const transition = document.startViewTransition(() => {
    apply();
  });

  transition.ready?.then(() => {
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${maxRadius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: 280,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        pseudoElement: "::view-transition-new(root)",
      }
    );
  }).catch(() => {});
}
