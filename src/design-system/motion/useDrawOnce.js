import { useEffect, useState } from "react";
import { useReducedMotion } from "./useReducedMotion";

/**
 * Allows a chart or SVG graphic to play its entrance animation once on first view
 * and prevents distracting replays on subsequent state/prop updates.
 */
export function useDrawOnce(durationMs = 650) {
  const reduced = useReducedMotion();
  const [hasDrawn, setHasDrawn] = useState(false);

  useEffect(() => {
    if (reduced || hasDrawn) return undefined;
    const timer = setTimeout(() => setHasDrawn(true), durationMs);
    return () => clearTimeout(timer);
  }, [durationMs, hasDrawn, reduced]);

  return !reduced && !hasDrawn;
}
