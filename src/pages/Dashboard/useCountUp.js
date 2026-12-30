import { useEffect, useState } from "react";

/**
 * Smooth cubic ease-out number counter for KPI figures.
 * Immediately snaps to the target value when reduced motion is enabled
 * or when target is non-finite / null.
 */
export function useCountUp(target, { duration = 560, reduced = false } = {}) {
  const numeric = typeof target === "number" && Number.isFinite(target) ? target : null;
  const [value, setValue] = useState(numeric);

  useEffect(() => {
    if (numeric === null) {
      setValue(null);
      return undefined;
    }
    if (reduced || typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") {
      setValue(numeric);
      return undefined;
    }
    let rafId = null;
    const start = performance.now();
    const step = now => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(numeric * eased);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setValue(numeric);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId != null) window.cancelAnimationFrame(rafId);
    };
  }, [numeric, duration, reduced]);

  return numeric === null ? null : value ?? numeric;
}
