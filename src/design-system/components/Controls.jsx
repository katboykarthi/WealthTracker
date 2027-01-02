import { useEffect, useId, useRef } from "react";
import Icon from "../Icon";
import { animateValidationError } from "../motion/gsapMotion";
import "./controls.css";

export function Button({ icon, variant = "filled", loading = false, success = false, disabled, className, children, ...props }) {
  const showCheck = !loading && success;
  return (
    <button
      type="button"
      className={["wt-button", className].filter(Boolean).join(" ")}
      data-variant={variant}
      data-loading={loading || undefined}
      data-success={showCheck || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <span className="wt-btn-spinner" aria-hidden="true" />}
      {!loading && (showCheck ? <span className="wt-btn-check" aria-hidden="true"><Icon name="check" size={18} /></span> : icon && <Icon name={icon} size={20} />)}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, ...props }) {
  return (
    <button type="button" className="wt-button wt-icon-button" aria-label={label} title={label} {...props}>
      <Icon name={icon} />
    </button>
  );
}

export function ActionRow({ leading, label, description, trailing, ...props }) {
  return (
    <button type="button" {...props}>
      {leading}
      <span>{label}<span className="wt-caption">{description}</span></span>
      {trailing}
    </button>
  );
}

export function ConnectedGroup({ children }) {
  return <div className="wt-group">{children}</div>;
}

export function Switch({ icon, label, description, checked, onChange, disabled }) {
  const title = useId();
  const hint = useId();
  return (
    <label className="wt-switch">
      {icon && <span className="wt-leading"><Icon name={icon} size={20} /></span>}
      <span>
        <span id={title}>{label}</span>
        {description && <span id={hint} className="wt-caption">{description}</span>}
      </span>
      <input className="wt-overlay" type="checkbox" role="switch" checked={checked} disabled={disabled}
        aria-labelledby={title} aria-describedby={description ? hint : undefined}
        onChange={event => onChange(event.target.checked)} />
      <span className="wt-track" aria-hidden="true"><span><Icon name="check" size={16} /></span></span>
    </label>
  );
}

export function ColorField({ label, value, onChange }) {
  return <input className="wt-color-field" type="color" aria-label={label} value={value}
    onChange={event => onChange(event.target.value)} />;
}

export function FileInput({ onFiles, ...props }) {
  function select(event) {
    const files = Array.from(event.currentTarget.files);
    // Reset the picker so the same file can be selected again after review.
    event.currentTarget.value = "";
    if (files.length) onFiles(files);
  }
  return <input {...props} type="file" onChange={select} />;
}

export function TextField({ label, hint, error, valid = false, suffix, ...props }) {
  const id = useId();
  const errorRef = useRef(null);
  useEffect(() => {
    if (error && errorRef.current) animateValidationError(errorRef.current);
  }, [error]);
  const showValid = valid && !error;
  return (
    <label className="wt-field">
      {label && <span>{label}</span>}
      {showValid ? (
        <span className="wt-field-control">
          <input type="text" {...props} aria-invalid={props["aria-invalid"] ?? false}
            aria-describedby={hint ? [props["aria-describedby"], id].filter(Boolean).join(" ") : props["aria-describedby"]} />
          <span className="wt-field-valid" aria-hidden="true"><Icon name="check" size={18} /></span>
        </span>
      ) : (
        <input type="text" {...props} aria-invalid={error ? true : props["aria-invalid"] ?? false}
          aria-describedby={error || hint ? [props["aria-describedby"], id].filter(Boolean).join(" ") : props["aria-describedby"]} />
      )}
      {suffix}
      {(error || hint) && (
        <span ref={error ? errorRef : undefined} className="wt-caption" id={id} role={error ? "alert" : undefined}>
          {error || hint}
        </span>
      )}
    </label>
  );
}

export function SelectField({ label, hint, error, children, ...props }) {
  const id = useId();
  const errorRef = useRef(null);
  useEffect(() => {
    if (error && errorRef.current) animateValidationError(errorRef.current);
  }, [error]);
  return (
    <label className="wt-field">
      <span>{label}</span>
      <select {...props} aria-invalid={error ? true : props["aria-invalid"] || undefined}
        aria-describedby={error || hint ? [props["aria-describedby"], id].filter(Boolean).join(" ") : props["aria-describedby"]}>
        {children}
      </select>
      {(error || hint) && (
        <span ref={error ? errorRef : undefined} className="wt-caption" id={id} role={error ? "alert" : undefined}>
          {error || hint}
        </span>
      )}
    </label>
  );
}

export function TextAreaField({ label, hint, error, rows = 3, ...props }) {
  const id = useId();
  const errorRef = useRef(null);
  useEffect(() => {
    if (error && errorRef.current) animateValidationError(errorRef.current);
  }, [error]);
  return (
    <label className="wt-field">
      <span>{label}</span>
      <textarea rows={rows} {...props} aria-invalid={error ? true : props["aria-invalid"] || undefined}
        aria-describedby={error || hint ? [props["aria-describedby"], id].filter(Boolean).join(" ") : props["aria-describedby"]} />
      {(error || hint) && (
        <span ref={error ? errorRef : undefined} className="wt-caption" id={id} role={error ? "alert" : undefined}>
          {error || hint}
        </span>
      )}
    </label>
  );
}

// Native radios keep arrow-key movement and a single tab stop for the group.
export function ChoiceGroup({ label, options, value, onChange, disabled = false, swatches = false, variant = "filled", hint }) {
  const name = useId();
  const hintId = useId();
  return (
    <fieldset className="wt-choices" disabled={disabled} data-swatches={swatches}
      data-variant={variant !== "filled" ? variant : undefined}
      aria-describedby={hint ? hintId : undefined}>
      <legend>{label}</legend>
      <div>
        {options.map(({ id, label: text, icon, swatch, disabled: optionDisabled = false }) => (
          <label key={id} data-disabled={disabled || optionDisabled ? "true" : undefined}>
            <input className="wt-overlay" type="radio" name={name} value={id}
              disabled={disabled || optionDisabled}
              checked={id === value} onChange={() => onChange(id)} />
            <span className="wt-choice">
              {swatches ? swatch : icon && <Icon name={icon} size={22} />}
              <span>{text}</span>
            </span>
          </label>
        ))}
      </div>
      {hint && <span id={hintId} className="wt-caption wt-choices-hint">{hint}</span>}
    </fieldset>
  );
}

export function Slider({ label, min = 0, max = 100, step = 1, ...props }) {
  return (
    <input className="wt-slider" type="range" aria-label={label}
      min={min} max={max} step={step} {...props} />
  );
}

export function Progress({ label, value, hidden = false, milestones = false }) {
  const raw = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  const percent = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 0;
  return (
    <div role="progressbar" className="wt-progress" data-milestones={milestones || undefined}
      aria-label={label}
      aria-valuemin={hidden ? undefined : 0}
      aria-valuemax={hidden ? undefined : 100}
      aria-valuenow={hidden ? undefined : percent}
      aria-valuetext={hidden ? "Hidden" : undefined}>
      <span style={{ transform: "scaleX(" + percent / 100 + ")" }} />
      {milestones && (
        <span className="wt-progress-ticks" aria-hidden="true">
          <i style={{ insetInlineStart: "25%" }} />
          <i style={{ insetInlineStart: "50%" }} />
          <i style={{ insetInlineStart: "75%" }} />
          <i style={{ insetInlineStart: "100%" }} />
        </span>
      )}
    </div>
  );
}
