import { useCallback } from "react";

/**
 * Updates CSS custom properties (--wt-spot-x, --wt-spot-y) for a subtle
 * radial spotlight on hover-capable pointers. No-op on touch devices.
 */
export function useCardSpotlight() {
  const onPointerMove = useCallback(event => {
    if (event.pointerType === "touch") return;
    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--wt-spot-x", `${Math.round(event.clientX - rect.left)}px`);
    card.style.setProperty("--wt-spot-y", `${Math.round(event.clientY - rect.top)}px`);
  }, []);

  return { onPointerMove };
}
