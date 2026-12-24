import Icon from "../Icon";
import "./chips.css";

export function FilterChip({ label, selected, onChange, disabled, icon = "filter" }) {
  return (
    <button type="button" className="wt-chip" aria-pressed={selected} disabled={disabled}
      onClick={() => onChange(!selected)}>
      <Icon name={selected ? "check" : icon} size={18} />
      <span>{label}</span>
    </button>
  );
}

export function InputChip({ label, removeLabel, onRemove, disabled }) {
  return (
    <button type="button" className="wt-chip wt-chip-input" aria-label={removeLabel} disabled={disabled}
      onClick={onRemove} onKeyDown={event => {
        if (event.key !== "Backspace" && event.key !== "Delete") return;
        event.preventDefault();
        onRemove();
      }}>
      <span>{label}</span>
      <Icon name="close" size={18} />
    </button>
  );
}
