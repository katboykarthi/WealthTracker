import { useEffect, useId, useMemo, useRef, useState } from "react";
import Icon from "../../design-system/Icon";
import { Modal } from "../../design-system/components/Modal";
import "./command-palette.css";

const SECTION_ICONS = {
  Overview: "overview",
  Wealth: "wealth",
  Money: "money",
  Plan: "plan",
  Tools: "tools",
};

const PAGE_KEYWORDS = {
  dashboard: "home summary overview net worth cash flow holdings",
  assets: "stocks equity mutual funds gold crypto fd bonds cash portfolio holdings",
  liabilities: "loans debt emi mortgage credit card repayment",
  networth: "snapshots history net worth balance sheet trend",
  income: "salary earnings dividend interest cash inflow",
  expenses: "spending bills purchases budget refund cash outflow",
  insights: "analytics activity categories spending breakdown trends",
  accounts: "bank savings wallet transfers reconciliation recurring budgets",
  goals: "savings targets progress milestones",
  allocation: "rebalance target geography asset mix portfolio",
  import: "csv excel pdf statement broker backup restore tools",
};

export function CommandPalette({
  open,
  onClose,
  navSections = [],
  activeNav = "",
  onSelectPage,
  onPrefetchPage,
  privacyBlur = false,
  onTogglePrivacyBlur,
  privateView = false,
  onTogglePrivateView,
  onResetDemo,
  onExitDemo,
}) {
  if (!open) return null;
  return (
    <CommandPaletteDialog
      onClose={onClose}
      navSections={navSections}
      activeNav={activeNav}
      onSelectPage={onSelectPage}
      onPrefetchPage={onPrefetchPage}
      privacyBlur={privacyBlur}
      onTogglePrivacyBlur={onTogglePrivacyBlur}
      privateView={privateView}
      onTogglePrivateView={onTogglePrivateView}
      onResetDemo={onResetDemo}
      onExitDemo={onExitDemo}
    />
  );
}

function CommandPaletteDialog({
  onClose,
  navSections,
  activeNav,
  onSelectPage,
  onPrefetchPage,
  privacyBlur,
  onTogglePrivacyBlur,
  privateView,
  onTogglePrivateView,
  onResetDemo,
  onExitDemo,
}) {
  const inputRef = useRef(null);
  const listboxId = useId();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const commands = useMemo(() => {
    const pages = navSections.flatMap(group =>
      (group.items || []).map(item => ({
        id: `page:${item.id}`,
        navId: item.id,
        group: "Pages",
        label: item.label,
        meta: group.section,
        icon: SECTION_ICONS[group.section] || "arrowForward",
        keywords: `${item.label} ${group.section} ${PAGE_KEYWORDS[item.id] || ""}`.toLowerCase(),
        current: item.id === activeNav,
        run: () => onSelectPage?.(item.id),
      }))
    );

    const actions = [];
    if (onTogglePrivacyBlur) {
      actions.push({
        id: "action:blur",
        group: "Privacy",
        label: privacyBlur ? "Show currency amounts" : "Blur currency amounts",
        meta: "Visual blur toggle",
        icon: privacyBlur ? "visibility" : "visibilityOff",
        keywords: "privacy blur mask hide show amounts currency",
        run: () => onTogglePrivacyBlur(),
      });
    }
    if (onTogglePrivateView) {
      actions.push({
        id: "action:private-view",
        group: "Privacy",
        label: privateView ? "Show financial details" : "Hide financial details",
        meta: "Shortcut: P",
        icon: privateView ? "visibility" : "lock",
        keywords: "privacy hide conceal private view screen shortcut p",
        run: () => onTogglePrivateView(),
      });
    }
    if (onResetDemo) {
      actions.push({
        id: "action:demo-reset",
        group: "Demo",
        label: "Reset demo data",
        meta: "Restore sample portfolio",
        icon: "undo",
        keywords: "demo reset restore sample default data",
        run: () => onResetDemo(),
      });
    }
    if (onExitDemo) {
      actions.push({
        id: "action:demo-exit",
        group: "Demo",
        label: "Exit demo mode",
        meta: "Return to sign-in",
        icon: "logout",
        keywords: "demo exit leave sign in google",
        run: () => onExitDemo(),
      });
    }
    return [...pages, ...actions];
  }, [navSections, activeNav, onSelectPage, privacyBlur, onTogglePrivacyBlur, privateView, onTogglePrivateView, onResetDemo, onExitDemo]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return commands;
    return commands.filter(cmd => cmd.keywords.includes(needle));
  }, [commands, query]);

  const safeIndex = filtered.length ? Math.min(activeIndex, filtered.length - 1) : -1;
  const activeOption = safeIndex >= 0 ? filtered[safeIndex] : null;

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (activeOption?.navId) onPrefetchPage?.(activeOption.navId);
  }, [activeOption, onPrefetchPage]);

  useEffect(() => {
    if (!activeOption) return;
    const node = document.getElementById(`${listboxId}-${activeOption.id}`);
    node?.scrollIntoView?.({ block: "nearest" });
  }, [activeOption, listboxId]);

  function execute(command) {
    if (!command) return;
    onClose?.();
    command.run();
  }

  function handleKeyDown(event) {
    if (!filtered.length) return;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex(prev => (prev + 1) % filtered.length);
        break;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex(prev => (prev - 1 + filtered.length) % filtered.length);
        break;
      case "Home":
        event.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        event.preventDefault();
        setActiveIndex(filtered.length - 1);
        break;
      case "Enter":
        event.preventDefault();
        execute(activeOption);
        break;
      default:
        break;
    }
  }

  const grouped = useMemo(() => {
    const groups = [];
    filtered.forEach((item, index) => {
      let bucket = groups[groups.length - 1];
      if (!bucket || bucket.name !== item.group) {
        bucket = { name: item.group, items: [] };
        groups.push(bucket);
      }
      bucket.items.push({ item, index });
    });
    return groups;
  }, [filtered]);

  return (
    <Modal title="Quick jump" onDismiss={onClose}>
      <div className="wt-cmdk">
        <div className="wt-cmdk-search">
          <Icon name="search" size={20} />
          <input
            ref={inputRef}
            type="search"
            className="wt-cmdk-input"
            role="combobox"
            aria-label="Jump to page or action"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOption ? `${listboxId}-${activeOption.id}` : undefined}
            placeholder="Search pages or privacy actions…"
            value={query}
            onChange={event => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
          />
        </div>

        {filtered.length === 0 ? (
          <p className="wt-cmdk-empty" role="status">No matching pages or actions.</p>
        ) : (
          <div id={listboxId} role="listbox" aria-label="Quick jump results" className="wt-cmdk-list">
            {grouped.map(group => {
              const groupHeadingId = `${listboxId}-group-${group.name.toLowerCase().replace(/\s+/g, "-")}`;
              return (
                <div key={group.name} role="group" aria-labelledby={groupHeadingId}>
                  <div id={groupHeadingId} className="wt-cmdk-group" aria-hidden="true">{group.name}</div>
                  {group.items.map(({ item, index }) => {
                    const selected = index === safeIndex;
                    return (
                      // eslint-disable-next-line jsx-a11y/click-events-have-key-events
                      <div
                        key={item.id}
                        id={`${listboxId}-${item.id}`}
                        role="option"
                        tabIndex={-1}
                        aria-selected={selected}
                        className="wt-cmdk-option"
                        onPointerEnter={() => {
                          setActiveIndex(index);
                          if (item.navId) onPrefetchPage?.(item.navId);
                        }}
                        onClick={() => execute(item)}
                      >
                        <Icon name={item.icon} size={20} />
                        <span className="wt-cmdk-option-text">
                          <span className="wt-cmdk-option-label">{item.label}</span>
                          <span className="wt-cmdk-option-meta">{item.meta}</span>
                        </span>
                        {item.current && <span className="wt-cmdk-current">Current</span>}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        <div className="wt-cmdk-hint" aria-hidden="true">
          <span><kbd className="wt-cmdk-kbd">↑</kbd> <kbd className="wt-cmdk-kbd">↓</kbd> navigate · <kbd className="wt-cmdk-kbd">↵</kbd> open</span>
          <span><kbd className="wt-cmdk-kbd">Esc</kbd> close</span>
        </div>
      </div>
    </Modal>
  );
}

export default CommandPalette;
