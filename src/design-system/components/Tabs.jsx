import "./tabs.css";

export function TabList({ id, panelId = id, label, tabs, active, onSelect }) {
  function move(event) {
    const { key, currentTarget } = event;
    const index = tabs.findIndex(tab => tab.id === active);
    const direction = getComputedStyle(currentTarget).direction === "rtl" ? -1 : 1;
    let next;
    switch (key) {
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      case "ArrowRight": next = index + direction; break;
      case "ArrowLeft": next = index - direction; break;
      default: return;
    }
    event.preventDefault();
    const target = (next + tabs.length) % tabs.length;
    currentTarget.children[target].focus();
    onSelect(tabs[target].id);
  }

  return (
    <div className="wt-tabs" role="tablist" tabIndex={-1} aria-label={label} onKeyDown={move}>
      {tabs.map(tab => (
        <button type="button" role="tab" key={tab.id} id={id + "-" + tab.id}
          aria-controls={panelId} aria-selected={tab.id === active} tabIndex={tab.id === active ? 0 : -1}
          onClick={() => onSelect(tab.id)}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}
