import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../motion/useReducedMotion";
import { useTheme } from "../theme/ThemeProvider";
import "../motion/motion.css";

/**
 * Briefly tints and displays a directional arrow when a real numeric price/value changes.
 * Never fabricates deltas; renders nothing when `value` is missing or unchanged.
 * Respects prefers-reduced-motion and privacyBlur.
 */
export function PriceDelta({ value, children }) {
  const reduced = useReducedMotion();
  const privacyBlur = Boolean(useTheme()?.privacyBlur);
  const prevRef = useRef(value);
  const [direction, setDirection] = useState(null);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = value;
    if (
      privacyBlur ||
      reduced ||
      typeof prev !== "number" ||
      typeof value !== "number" ||
      !Number.isFinite(prev) ||
      !Number.isFinite(value) ||
      prev === value
    ) {
      return undefined;
    }
    setDirection(value > prev ? "up" : "down");
    const timer = setTimeout(() => setDirection(null), 900);
    return () => clearTimeout(timer);
  }, [privacyBlur, reduced, value]);

  const activeDir = privacyBlur ? null : direction;

  return (
    <span className="wt-price-delta" data-delta={activeDir || undefined}>
      {children}
      {activeDir && (
        <span className="wt-price-arrow" aria-hidden="true">
          {activeDir === "up" ? "↑" : "↓"}
        </span>
      )}
    </span>
  );
}
