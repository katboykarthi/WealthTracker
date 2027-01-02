import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../Icon";
import { animateMenuOpen } from "../motion/gsapMotion";
import { useOverlayBack } from "./OverlayHistory";
import "../motion/motion.css";

function positionMenu(trigger, menu) {
  const rect = trigger.getBoundingClientRect();
  const width = window.innerWidth;
  const height = window.innerHeight;
  const rtl = getComputedStyle(trigger).direction === "rtl";
  const menuRect = menu.getBoundingClientRect();
  const top = rect.bottom + menuRect.height + 8 > height && rect.top > menuRect.height + 8
    ? rect.top - menuRect.height - 4
    : rect.bottom + 4;
  const desiredStart = rtl ? rect.left : rect.right - menuRect.width;
  const clampedStart = Math.max(8, Math.min(desiredStart, width - menuRect.width - 8));
  menu.style.top = `${Math.max(8, top)}px`;
  menu.style.left = `${clampedStart}px`;
  return rtl ? "top left" : "top right";
}

/**
 * Single accessible overflow (⋮) menu per table/card row.
 * Rendered via portal to escape table/container transform and containment clipping.
 */
export function RowActionsMenu({ label, actions = [] }) {
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);

  const close = (restore = true) => {
    setOpen(false);
    if (restore) triggerRef.current?.focus({ preventScroll: true });
  };

  useOverlayBack(open, () => ({ dismiss: () => close() }));

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) return undefined;
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    const origin = positionMenu(trigger, menu);
    animateMenuOpen(menu, origin);
    menu.querySelector("button:enabled")?.focus({ preventScroll: true });

    const onOutside = event => {
      if (!menu.contains(event.target) && !trigger.contains(event.target)) setOpen(false);
    };
    const onReposition = () => {
      const rect = trigger.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setOpen(false);
        return;
      }
      positionMenu(trigger, menu);
    };
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);
    return () => {
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
    };
  }, [open]);

  if (!actions.length) return null;

  function onKeyDown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    const items = [...(menuRef.current?.querySelectorAll("button:enabled") || [])];
    if (!items.length) return;
    const index = items.indexOf(document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(index + 1) % items.length].focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length].focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0].focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1].focus();
    }
  }

  function onBlur(event) {
    const next = event.relatedTarget;
    if (!next || (!menuRef.current?.contains(next) && !triggerRef.current?.contains(next))) {
      setOpen(false);
    }
  }

  return (
    <div className="wt-row-overflow">
      <button
        ref={triggerRef}
        type="button"
        className="wt-button wt-icon-button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <Icon name="more" size={20} />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          className="wt-row-menu"
          role="menu"
          tabIndex={-1}
          aria-label={label}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
        >
          {actions.map(action => (
            <button
              key={action.id}
              type="button"
              role="menuitem"
              data-danger={Boolean(action.danger)}
              disabled={action.disabled}
              onClick={() => {
                close();
                action.onSelect?.();
              }}
            >
              {action.icon && <Icon name={action.icon} size={18} />}
              <span>{action.label}</span>
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}
