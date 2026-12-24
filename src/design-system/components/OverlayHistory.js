import { createContext, useContext, useLayoutEffect, useRef } from "react";

export const OverlayHistory = createContext(null);

// Keep the same browser entry as props change, including during a pending save.
export function useOverlayBack(open, read) {
  const register = useContext(OverlayHistory);
  const latest = useRef(read);
  useLayoutEffect(() => { latest.current = read; });
  useLayoutEffect(() => {
    if (open) return register?.(() => latest.current());
  }, [open, register]);
}
