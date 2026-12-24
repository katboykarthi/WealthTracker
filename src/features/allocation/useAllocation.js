import { useCallback, useRef, useState } from "react";
import { getDefaultTargets, sameTargets, validTargets } from "./targets";
import { getFirestoreErrorMessage } from "../../services/firestoreErrors";

// Keep the draft above the route so navigation cannot erase a failed save.
// The writer belongs to one hydrated auth session and is invalidated on reset.
export function useAllocation() {
  const [state, setState] = useState(null);
  const session = useRef(null);
  const initialize = useCallback((saved, write) => {
    session.current = write ? { write } : null;
    if (!write) return setState(null);
    if (saved !== undefined && !validTargets(saved)) return setState({ invalid: true });
    setState({ saved, draft: saved ?? getDefaultTargets() });
  }, []);

  // Keep incomplete text separate from the valid targets used in comparisons.
  // It must survive tab changes and block saving the last valid keystroke.
  const incomplete = Object.keys(state?.invalidInputs ?? {}).length > 0;
  const dirty = incomplete || Boolean(state?.draft && !sameTargets(state.draft, state.saved ?? getDefaultTargets()));
  function edit(draft, invalidInputs = {}) {
    if (!validTargets(draft)) return;
    setState(prev => prev?.draft && !prev.pending ? { ...prev, draft, invalidInputs, error: "", confirmed: false } : prev);
  }

  async function save() {
    const owner = session.current;
    if (!owner || !dirty || incomplete || owner.busy || state.conflict) return;
    owner.busy = true;
    setState({ ...state, pending: true, error: "" });
    try {
      await owner.write(state.saved, state.draft);
      if (session.current === owner) setState({ saved: state.draft, draft: state.draft, confirmed: true });
    } catch (error) {
      if (session.current !== owner) return;
      if (error.code === "tracker-conflict") {
        setState({ ...state, conflict: true, latest: error.latest });
      } else {
        setState({ ...state, error: getFirestoreErrorMessage(error, "Targets could not be saved. Please retry.") });
      }
    } finally {
      owner.busy = false;
    }
  }

  function discard() {
    if (state.pending) return;
    const saved = state.conflict ? state.latest : state.saved;
    if (saved !== undefined && !validTargets(saved)) return setState({ invalid: true });
    setState({ saved, draft: saved ?? getDefaultTargets() });
  }

  return { ...state, dirty, edit, save, discard, initialize };
}
