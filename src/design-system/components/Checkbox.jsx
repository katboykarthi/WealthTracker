import { useLayoutEffect, useRef } from "react";
import Icon from "../Icon";
import "./checkbox.css";

// Supply label for a standalone control, or place its visible text inside.
export function Checkbox({ label, children, checked, mixed = false, disabled, onChange, className = "" }) {
  const input = useRef(null);
  useLayoutEffect(() => {
    input.current.indeterminate = mixed;
  }, [mixed]);
  return (
    <label className={"wt-checkbox " + className}>
      <span className="wt-check-target">
        <input className="wt-overlay" type="checkbox" aria-label={label} checked={checked}
          ref={input} disabled={disabled} onChange={event => onChange(event.target.checked)} />
        <span aria-hidden="true" className="wt-check-box">
          {mixed ? <span className="wt-check-dash" /> : <Icon name="check" size={18} />}
        </span>
      </span>
      {children && <span className="wt-check-text">{children}</span>}
    </label>
  );
}
