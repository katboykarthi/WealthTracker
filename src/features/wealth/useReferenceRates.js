import { useEffect, useState } from "react";
import { referenceRates } from "./referenceRates";

export function useReferenceRates(day, enabled, history = false) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    referenceRates(day, { history, signal, refresh: attempt > 0 }).then(
      value => { if (!controller.signal.aborted) setResult({ day, attempt, value }); },
      () => {
        if (!controller.signal.aborted) setResult(previous => ({
          day, attempt, failed: true, value: previous?.day === day ? previous.value : null,
        }));
      },
    );
    return () => controller.abort();
  }, [day, enabled, attempt, history]);
  const current = result?.day === day && result.attempt === attempt;
  return {
    loading: enabled && !current, failed: enabled && current && result.failed,
    value: enabled && result?.day === day ? result.value : null,
    refresh: () => setAttempt(n => n + 1),
  };
}
