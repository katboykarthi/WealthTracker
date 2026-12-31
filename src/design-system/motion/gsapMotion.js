import { useEffect, useRef } from "react";
import { DURATION, EASE, STAGGER, staggerForCount } from "./tokens";
import { useReducedMotion } from "./useReducedMotion";
export { revealThemeFromPoint } from "./viewTransition";
export { DURATION, EASE, MS, STAGGER, staggerForCount } from "./tokens";

let gsapPromise = null;
let flipPromise = null;
const activeRuns = new Map();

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
 * Lazy-loads GSAP Flip plugin only when a layout move actually runs.
 */
export function loadFlip() {
  if (prefersReduced()) return Promise.resolve(null);
  if (!flipPromise) {
    flipPromise = Promise.all([loadGsap(), import("gsap/Flip")])
      .then(([gsap, mod]) => {
        const Flip = mod.Flip || mod.default;
        if (!gsap || !Flip) return null;
        gsap.registerPlugin(Flip);
        return { gsap, Flip };
      })
      .catch(() => null);
  }
  return flipPromise;
}

/**
 * Cancels any in-flight motion registered under `key`.
 */
export function cancelMotion(key) {
  const entry = activeRuns.get(key);
  if (!entry) return;
  entry.cancelled = true;
  entry.cleanup?.();
  activeRuns.delete(key);
}

/**
 * Runs an async GSAP motion keyed by `key`. Rapid repeats automatically
 * cancel the previous animation so the latest action always wins.
 */
export function runMotion(key, runner) {
  if (prefersReduced()) {
    cancelMotion(key);
    return Promise.resolve(undefined);
  }
  cancelMotion(key);
  const run = { cancelled: false, cleanup: null };
  activeRuns.set(key, run);
  const isCancelled = () => run.cancelled || activeRuns.get(key) !== run;
  const setCleanup = fn => {
    if (isCancelled()) {
      fn?.();
      return;
    }
    run.cleanup = fn;
  };
  return Promise.resolve(runner({ isCancelled, setCleanup })).finally(() => {
    if (activeRuns.get(key) === run) activeRuns.delete(key);
  });
}

/**
 * React hook wrapping lazy-loaded GSAP animations with gsap.context cleanup
 * and automatic reduced-motion opt-out.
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
 * Subtle directional page/tab entrance (8px slide + opacity).
 * Returns a cleanup hook via gsap.context when called inside useGsapMotion.
 */
export function animatePageEnter(gsap, targets, direction = 0) {
  const list = Array.from(targets || []).filter(Boolean);
  if (!gsap || !list.length) return null;
  const fromVars = direction === 0
    ? { y: 8, opacity: 0.01 }
    : { x: direction > 0 ? 8 : -8, opacity: 0.01 };
  return gsap.fromTo(
    list,
    fromVars,
    {
      x: 0,
      y: 0,
      opacity: 1,
      duration: DURATION.page,
      stagger: staggerForCount(list.length, STAGGER.item),
      ease: EASE.enter,
      clearProps: "transform,opacity",
    }
  );
}

/**
 * Crisp horizontal validation-error shake paired with an alert message.
 */
export async function animateValidationError(element) {
  if (!element || prefersReduced()) return;
  await runMotion(element, async ({ isCancelled, setCleanup }) => {
    const gsap = await loadGsap();
    if (isCancelled() || !gsap || !element.isConnected) return;
    const tl = gsap.timeline({ clearProps: "transform" });
    tl.to(element, { x: -5, duration: 0.055, ease: EASE.enter })
      .to(element, { x: 5, duration: 0.06, ease: EASE.move })
      .to(element, { x: -3, duration: 0.055, ease: EASE.move })
      .to(element, { x: 0, duration: 0.07, ease: EASE.enter });
    setCleanup(() => {
      tl.kill();
      gsap.set(element, { clearProps: "transform" });
    });
    await tl;
  });
}

export async function animateEmptyStateRise(element) {
  if (!element || prefersReduced()) return;
  await runMotion(element, async ({ isCancelled, setCleanup }) => {
    const gsap = await loadGsap();
    if (isCancelled() || !gsap || !element.isConnected) return;
    const tween = gsap.fromTo(
      element,
      { y: 8, opacity: 0 },
      { y: 0, opacity: 1, duration: DURATION.tab, ease: EASE.enter, clearProps: "transform,opacity" }
    );
    setCleanup(() => {
      tween.kill();
      gsap.set(element, { clearProps: "transform,opacity" });
    });
    await tween;
  });
}

export async function animateRowCollapse(element) {
  if (!element || prefersReduced()) return;
  await runMotion(element, async ({ isCancelled, setCleanup }) => {
    const gsap = await loadGsap();
    if (isCancelled() || !gsap || !element.isConnected) return;
    await new Promise(resolve => {
      const tween = gsap.to(element, {
        opacity: 0,
        scaleY: 0.92,
        duration: DURATION.tab,
        ease: EASE.exit,
        onComplete: resolve,
      });
      setCleanup(() => {
        tween.kill();
        gsap.set(element, { clearProps: "transform,opacity" });
        resolve();
      });
    });
  });
}

export async function animateRowEnter(element) {
  if (!element || prefersReduced()) return;
  await runMotion(element, async ({ isCancelled, setCleanup }) => {
    const gsap = await loadGsap();
    if (isCancelled() || !gsap || !element.isConnected) return;
    const tween = gsap.fromTo(
      element,
      { y: -6, opacity: 0 },
      { y: 0, opacity: 1, duration: DURATION.tab, ease: EASE.enter, clearProps: "transform,opacity" }
    );
    setCleanup(() => {
      tween.kill();
      gsap.set(element, { clearProps: "transform,opacity" });
    });
    await tween;
  });
}

export async function animateMenuOpen(element, transformOrigin = "top right") {
  if (!element || prefersReduced()) return;
  await runMotion(element, async ({ isCancelled, setCleanup }) => {
    const gsap = await loadGsap();
    if (isCancelled() || !gsap || !element.isConnected) return;
    const tween = gsap.fromTo(
      element,
      { y: -4, scale: 0.95, opacity: 0, transformOrigin },
      {
        y: 0,
        scale: 1,
        opacity: 1,
        duration: DURATION.menu,
        ease: EASE.enter,
        clearProps: "transform,opacity,transformOrigin",
      }
    );
    setCleanup(() => {
      tween.kill();
      gsap.set(element, { clearProps: "transform,opacity,transformOrigin" });
    });
    await tween;
  });
}

/**
 * Shared GPU FLIP-style glide for active tab, sidebar, and dock pills.
 * Uses synchronously captured `prevRect` and `nextRect` so async GSAP loading
 * can never turn the glide into a no-op.
 */
export function animateIndicatorGlide(key, pill, prevRect, nextRect) {
  if (!pill || !prevRect || !nextRect || !nextRect.width || !nextRect.height || prefersReduced()) return;
  const dx = prevRect.left - nextRect.left;
  const dy = prevRect.top - nextRect.top;
  const sx = prevRect.width / nextRect.width;
  const sy = prevRect.height / nextRect.height;
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) {
    return;
  }
  const restTransform = `translate3d(${nextRect.x}px, ${nextRect.y}px, 0)`;
  runMotion(key, async ({ isCancelled, setCleanup }) => {
    const gsap = await loadGsap();
    if (isCancelled() || !gsap || !pill.isConnected) return;
    const tween = gsap.fromTo(
      pill,
      {
        x: nextRect.x + dx,
        y: nextRect.y + dy,
        scaleX: sx,
        scaleY: sy,
        transformOrigin: "0 0",
      },
      {
        x: nextRect.x,
        y: nextRect.y,
        scaleX: 1,
        scaleY: 1,
        duration: DURATION.tab,
        ease: EASE.enter,
        onComplete: () => {
          pill.style.transform = restTransform;
          pill.style.transformOrigin = "";
        },
      }
    );
    setCleanup(() => {
      tween.kill();
      pill.style.transform = restTransform;
      pill.style.transformOrigin = "";
    });
    await tween;
  });
}

/**
 * Shared GPU FLIP delta animation for reordered list/table rows.
 * Takes synchronously captured `{ el, dy }` pairs so async GSAP loading
 * still animates from each row's true prior position.
 */
export function animateRowReorder(key, moves) {
  if (!moves?.length || prefersReduced()) return;
  runMotion(key, async ({ isCancelled, setCleanup }) => {
    const gsap = await loadGsap();
    if (isCancelled() || !gsap) return;
    const live = moves.filter(m => m.el?.isConnected && Math.abs(m.dy) >= 0.5);
    if (!live.length) return;
    const tweens = live.map(({ el, dy }) =>
      gsap.fromTo(el, { y: dy }, { y: 0, duration: DURATION.tab, ease: EASE.enter, clearProps: "transform" })
    );
    setCleanup(() => {
      for (const tween of tweens) tween.kill();
      for (const { el } of live) {
        if (el?.isConnected) gsap.set(el, { clearProps: "transform" });
      }
    });
    await Promise.all(tweens);
  });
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
        duration: DURATION.goalBurst,
        ease: EASE.enter,
      },
      0
    );
  });
}
