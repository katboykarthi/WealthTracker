import { useRef, useState } from "react";
import { Button, Slider } from "../../design-system/components/Controls";
import { categories, getDefaultTargets, redistribute } from "../../features/allocation/targets";

export default function TargetAllocation({ allocation }) {
  const { draft, edit, dirty, pending, conflict, discard, save, confirmed, error, saved } = allocation;
  const [expanded, setExpanded] = useState(false);
  const [invalid, setInvalid] = useState({});
  const base = useRef(null);
  const hasErrors = Object.keys(invalid).length > 0;
  const disabled = pending || conflict;

  // Use one baseline for the entire drag or typing gesture. Intermediate
  // keystrokes and rounding at the ends of a slider must not erase weights.
  function change(id, value) {
    const next = { ...invalid };
    if (/^\d{1,3}$/.test(value) && Number(value) <= 100) {
      delete next[id];
      edit(redistribute(base.current ?? draft, id, Number(value)));
    } else {
      next[id] = value;
    }
    setInvalid(next);
  }

  const message = pending ? "Saving targets…" : conflict ? "Newer targets available"
    : hasErrors ? "Check the highlighted percentages" : dirty ? "Unsaved changes"
      : confirmed ? "Targets saved" : saved ? "Saved targets" : "Default targets";

  return (
    <section className="wt-finance-panel">
      <div className="wt-mix-header">
        <div>
          <h2>Target mix</h2>
          <span className="wt-caption" role="status">{message}</span>
        </div>
        <Button variant="tonal" icon={expanded ? "close" : "edit"} aria-expanded={expanded}
          aria-controls="target-editor" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Hide editor" : "Edit targets"}
        </Button>
      </div>
      <div className="wt-mix-bar" aria-hidden="true">
        {categories.map(({ id, color }) => draft[id] > 0 &&
          <span key={id} style={{ background: color, inlineSize: draft[id] + "%" }} />)}
      </div>
      {!expanded && (
        <div className="wt-mix-summary">
          {categories.map(({ id, label, color }) => draft[id] > 0 &&
            <span key={id}><span className="wt-mix-dot" style={{ background: color }} />{label} <strong>{draft[id]}%</strong></span>)}
        </div>
      )}
      <div id="target-editor" hidden={!expanded}>
        <span className="wt-caption">Enter whole percentages. Other targets adjust proportionally to keep the total at 100%.</span>
        <div className="wt-targets">
          {categories.map(({ id, label, color }) => {
            const events = {
              disabled, onFocus: () => { base.current = draft; },
              onBlur: () => { base.current = null; },
              onChange: event => change(id, event.target.value),
            };
            const invalidValue = invalid[id] !== undefined;
            return (
              <div key={id} className="wt-target-row">
                <span><span className="wt-mix-dot" style={{ background: color }} />{label}</span>
                <Slider label={label + " target percentage"} value={draft[id]} aria-valuetext={draft[id] + "%"} {...events} />
                <label className="wt-field">
                  <input type="text" inputMode="numeric" aria-label={label + " exact percentage"}
                    aria-invalid={invalidValue} aria-describedby={invalidValue ? id + "-hint" : undefined}
                    value={invalid[id] ?? draft[id]} {...events} />%
                </label>
                {invalidValue && <span id={id + "-hint"} role="alert">Enter a whole number from 0 to 100.</span>}
              </div>
            );
          })}
        </div>
      </div>
      {error && <div role="alert">{error}</div>}
      {conflict ? (
        <div role="alert">
          Another session changed these targets. Copy your draft before replacing it.
          <Button variant="tonal" onClick={() => { setInvalid({}); discard(); }}>Use cloud targets</Button>
        </div>
      ) : (expanded || dirty || hasErrors) && (
        <div className="wt-form-actions">
          {expanded && <Button variant="text" icon="reset" disabled={pending}
            onClick={() => { setInvalid({}); edit(getDefaultTargets()); }}>Reset to defaults</Button>}
          <Button variant="tonal" disabled={pending || (!dirty && !hasErrors)}
            onClick={() => { setInvalid({}); discard(); }}>Discard</Button>
          <Button disabled={!dirty || pending || hasErrors} onClick={save}>{error ? "Retry save" : "Save targets"}</Button>
        </div>
      )}
    </section>
  );
}
