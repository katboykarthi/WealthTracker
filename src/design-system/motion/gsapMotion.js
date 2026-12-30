import { useEffect, useRef } from "react";
import { useReducedMotion } from "./useReducedMotion";

let gsapPromise = null;

function prefersReduced() {
  return typeof window === "undefined" ||
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

/**
 * Dynamically imports GSAP core only when an animation actually runs,
 * keeping the initial entry bundle free of GSAP weight.
 */
export function loadGsap() {
  if (prefersReduced()) return Promise.resolve(null);
  if (!gsapPromise) {
    gsapPromise = import("gsap").then(mod => mod.gsap || mod.default || mod).catch(() => null);
  }
  return gsapPromise;
}

/**
 * React hook wrapping lazy-loaded GSAP animations with gsap.context cleanup
 * and automatic reduced-motion opt-out. Uses gsap.context directly because
 * async dynamic imports cannot call hooks conditionally.
 */
export function useGsapMotion(callback, deps, scopeRef) {
  const reduced = useReducedMotion();
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    if (reduced) return undefined;
    let active = true;
    let ctx = null;
    loadGsap().then(gsap => {
      if (!active || !gsap) return;
      const scope = scopeRef?.current || undefined;
      ctx = gsap.context(() => {
        cbRef.current(gsap, scope);
      }, scope);
    });
    return () => {
      active = false;
      ctx?.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, ...deps]);
}

/**
 * Circular View Transition reveal expanding from a toggle button center.
 * Falls back instantly when View Transitions are unsupported or motion is reduced.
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
        duration: 380,
        easing: "cubic-bezier(.2, 0, 0, 1)",
        pseudoElement: "::view-transition-new(root)",
      }
    );
  }).catch(() => {});
}

export async function animateValidationError(element) {
  if (!element || prefersReduced()) return;
  const gsap = await loadGsap();
  if (!gsap || !element.isConnected) return;
  gsap.fromTo(
    element,
    { x: -4, opacity: 0.4 },
    { x: 0, opacity: 1, duration: 0.22, ease: "power2.out", clearProps: "transform" }
  );
}

export async function animateEmptyStateRise(element) {
  if (!element || prefersReduced()) return;
  const gsap = await loadGsap();
  if (!gsap || !element.isConnected) return;
  gsap.fromTo(
    element,
    { y: 12, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.22, ease: "power2.out", clearProps: "transform,opacity" }
  );
}

export async function animateRowCollapse(element) {
  if (!element || prefersReduced()) return;
  const gsap = await loadGsap();
  if (!gsap || !element.isConnected) return;
  await new Promise(resolve => {
    gsap.to(element, {
      opacity: 0,
      scaleY: 0.92,
      duration: 0.2,
      ease: "power2.in",
      onComplete: resolve,
    });
  });
}

export async function animateMenuOpen(element) {
  if (!element || prefersReduced()) return;
  const gsap = await loadGsap();
  if (!gsap || !element.isConnected) return;
  gsap.fromTo(
    element,
    { y: -4, scale: 0.98, opacity: 0 },
    { y: 0, scale: 1, opacity: 1, duration: 0.15, ease: "power2.out", clearProps: "transform,opacity" }
  );
}

/**
 * Small 360ms GPU particle burst on goal completion.
 * Cleans up all created DOM nodes automatically after completion.
 */
export async function fireGoalBurst(originElement) {
  if (prefersReduced() || typeof document === "undefined") return;
  const gsap = await loadGsap();
  if (!gsap) return;
  const rect = originElement?.getBoundingClientRect?.();
  const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 3;

  const container = document.createElement("div");
  container.setAttribute("aria-hidden", "true");
  container.className = "wt-goal-burst";
  container.style.left = `${cx}px`;
  container.style.top = `${cy}px`;
  document.body.appendChild(container);

  const count = 10;
  const dots = Array.from({ length: count }, (_, i) => {
    const dot = document.createElement("span");
    dot.className = "wt-goal-burst-dot";
    container.appendChild(dot);
    return { dot, angle: (Math.PI * 2 * i) / count };
  });

  const tl = gsap.timeline({
    onComplete: () => container.remove(),
  });

  dots.forEach(({ dot, angle }) => {
    const dist = 28 + (Math.sin(angle * 3) + 1) * 14;
    tl.fromTo(
      dot,
      { x: 0, y: 0, scale: 1, opacity: 1 },
      {
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        scale: 0.2,
        opacity: 0,
        duration: 0.36,
        ease: "power2.out",
      },
      0
    );
  });
}
