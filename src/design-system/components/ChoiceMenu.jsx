import { useId, useLayoutEffect, useRef, useState } from "react";
import Icon from "../Icon";
import { SelectField } from "./Controls";
import { useOverlayBack } from "./OverlayHistory";
import { animateMenuOpen } from "../motion/gsapMotion";
import "./choice-menu.css";

// Native popovers escape scroll clipping and transformed dashboard cards.
// Keep the menu next to its button in tab order.
function place(button, menu) {
  const rect = button.getBoundingClientRect();
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? document.documentElement.clientWidth;
  const height = viewport?.height ?? window.innerHeight;
  const rtl = getComputedStyle(button).direction === "rtl";
  const gutter = 12;
  const size = Math.min(Math.max(rect.width, 240), width - 2 * gutter);
  const start = rtl ? left + width - rect.right : rect.left - left;
  const offset = rtl ? document.documentElement.clientWidth - left - width : left;
  menu.style.inlineSize = size + "px";
  menu.style.insetInlineStart = offset + Math.max(gutter, Math.min(start, width - size - gutter)) + "px";
  const above = rect.top - top - gutter - 4;
  const below = top + height - rect.bottom - gutter - 4;
  const up = below < Math.min(menu.scrollHeight, 336) && above > below;
  menu.style.maxBlockSize = Math.max(0, Math.min(336, up ? above : below)) + "px";
  menu.style.insetBlockStart = (up ? rect.top - menu.offsetHeight - 4 : rect.bottom + 4) + "px";
}

function focusItem(item) {
  item?.focus({ preventScroll: true });
  item?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

export function ChoiceMenu({ label, value, options, onChange, disabled }) {
  const id = useId();
  const trigger = useRef(null);
  const list = useRef(null);
  const prefix = useRef({});
  const [initial, setInitial] = useState(null);
  const open = initial !== null;
  const selected = options.find(option => option.id === value);
  const enabled = options.filter(option => !option.disabled);
  const unavailable = disabled || !enabled.length;
  function close(restore = true) {
    setInitial(null);
    if (restore) trigger.current?.focus({ preventScroll: true });
  }
  useOverlayBack(open, () => ({ dismiss: () => close() }));

  useLayoutEffect(() => {
    if (!open) return;
    const button = trigger.current;
    const menu = list.current;
    const outside = event => {
      if (!menu.contains(event.target) && !button.contains(event.target)) setInitial(null);
    };
    const position = event => {
      if (event?.target === menu) return;
      // A scrolled-away trigger must not leave a floating menu over the list.
      if (event?.type === "scroll") {
        const rect = button.getBoundingClientRect();
        const region = button.closest("#section-view");
        const bounds = region?.getBoundingClientRect();
        const top = region?.querySelector("[data-pinned]")?.getBoundingClientRect().bottom ?? bounds?.top ?? 0;
        if (rect.bottom <= top || rect.top >= (bounds?.bottom ?? window.innerHeight)) {
          setInitial(null);
          return;
        }
      }
      place(button, menu);
    };
    menu.showPopover();
    position();
    animateMenuOpen(menu);
    prefix.current = {};
    focusItem(menu.querySelectorAll("button:enabled")[initial]);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    window.visualViewport?.addEventListener("scroll", position);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("scroll", position);
      if (menu.matches(":popover-open")) menu.hidePopover();
    };
  }, [open, initial]);

  function move(event) {
    const { key } = event;
    if (key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const items = [...list.current.querySelectorAll("button:enabled")];
    if (!items.length) return;
    const index = items.indexOf(document.activeElement);
    let next;
    if (key === "Home") next = 0;
    else if (key === "End") next = items.length - 1;
    else if (key === "ArrowDown") next = (index + 1) % items.length;
    else if (key === "ArrowUp") next = index < 0 ? items.length - 1 : (index + items.length - 1) % items.length;
    else if (key.length === 1 && key !== " ") {
      const last = prefix.current;
      const letter = key.toLowerCase();
      const text = event.timeStamp - last.time < 600 && last.text !== letter ? last.text + letter : letter;
      prefix.current = { time: event.timeStamp, text };
      const order = items.slice(index + 1).concat(items.slice(0, index + 1));
      const match = order.find(item => item.textContent.trim().toLowerCase().startsWith(text));
      if (!match) return;
      next = items.indexOf(match);
    } else return;
    event.preventDefault();
    focusItem(items[next]);
  }

  if (typeof HTMLElement.prototype.showPopover !== "function") {
    return (
      <SelectField label={label} disabled={unavailable} value={value} onChange={event => onChange(event.target.value)}>
        {options.map(option => <option key={option.id} value={option.id} disabled={option.disabled}>{option.label}</option>)}
      </SelectField>
    );
  }
  return (
    <div className="wt-field">
      <span id={id + "-label"}>{label}</span>
      <button type="button" ref={trigger} className="wt-menu-button" disabled={unavailable}
        aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        aria-labelledby={id + "-label " + id + "-value"}
        onPointerDown={event => { if (open) event.preventDefault(); }}
        onClick={() => open ? close() : setInitial(Math.max(0, enabled.indexOf(selected)))}
        onKeyDown={event => {
          if (event.ctrlKey || event.metaKey || event.altKey) return;
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          setInitial(event.key === "ArrowDown" ? 0 : enabled.length - 1);
        }}>
        <span id={id + "-value"}>{selected?.label}</span>
        <Icon name="expand" size={20} />
      </button>
      {open && (
        <div ref={list} id={id} className="wt-menu" role="menu" popover="manual" tabIndex={-1}
          aria-labelledby={id + "-label"} onKeyDown={move}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close(false); }}>
          {options.map(option => (
            <button key={option.id} type="button" role="menuitemradio" tabIndex={-1}
              disabled={option.disabled} aria-checked={value === option.id}
              onClick={() => { close(); onChange(option.id); }}>
              <span>{option.label}</span>
              {value === option.id && <Icon name="check" size={20} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
