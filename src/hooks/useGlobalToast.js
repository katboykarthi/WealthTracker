import { useCallback, useEffect, useRef, useState } from "react";

export function useGlobalToast(eventName) {
  const [toast, setToast] = useState(null);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef(null);

  const dismissToast = useCallback(() => {
    setPaused(false);
    setToast(null);
  }, []);

  const pushToast = useCallback((message, type = "info") => {
    const text = String(message || "").trim();
    if (!text) return;
    setPaused(false);
    setToast({ id: Date.now(), message: text, type });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleToastEvent = (event) => {
      const message = event?.detail?.message;
      const type = event?.detail?.type || "info";
      pushToast(message, type);
    };

    window.addEventListener(eventName, handleToastEvent);
    return () => window.removeEventListener(eventName, handleToastEvent);
  }, [eventName, pushToast]);

  useEffect(() => {
    if (!toast || paused) return undefined;
    timerRef.current = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timerRef.current);
  }, [toast, paused]);

  return {
    toast,
    pushToast,
    dismissToast,
    pauseToast: useCallback(() => setPaused(true), []),
    resumeToast: useCallback(() => setPaused(false), []),
  };
}
