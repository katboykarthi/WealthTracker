import { useLayoutEffect, useRef } from "react";
import { animateIndicatorGlide } from "../motion/gsapMotion";
import { useReducedMotion } from "../motion/useReducedMotion";
import "./tabs.css";

function measureRect(button) {
  return {
    left: button.offsetLeft,
    top: button.offsetTop,
    width: button.offsetWidth,
    height: button.offsetHeight,
    x: button.offsetLeft,
    y: button.offsetTop,
  };
}

function placePill(pill, rect) {
  if (!pill || !rect) return;
  pill.style.width = `${rect.width}px`;
  pill.style.height = `${rect.height}px`;
  pill.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
}

export function TabList({ id, panelId = id, label, tabs, active, onSelect, onPrefetch }) {
  const listRef = useRef(null);
  const pillRef = useRef(null);
  const prevActiveRef = useRef(active);
  const prevRectRef = useRef(null);
  const reduced = useReducedMotion();
  const selectedIndex = tabs.findIndex(tab => tab.id === active);
  const focusIndex = selectedIndex >= 0 ? selectedIndex : 0;

  useLayoutEffect(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    if (!list || !pill) return undefined;
    const buttons = [...list.querySelectorAll('[role="tab"]')];
    const target = selectedIndex >= 0 ? buttons[selectedIndex] : null;
    if (!target) {
      pill.style.opacity = "0";
      list.removeAttribute("data-pill-ready");
      prevActiveRef.current = active;
      prevRectRef.current = null;
      return undefined;
    }

    const prevRect = prevRectRef.current;
    const activeChanged = prevActiveRef.current !== active;
    prevActiveRef.current = active;

    const nextRect = measureRect(target);
    const ready = nextRect.width > 0;
    pill.style.opacity = ready ? "1" : "0";
    list.dataset.pillReady = String(ready);
    placePill(pill, nextRect);
    prevRectRef.current = nextRect;

    if (activeChanged && !reduced && prevRect && ready) {
      animateIndicatorGlide(`tab-pill:${id}`, pill, prevRect, nextRect);
    }

    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => {
      const updated = measureRect(target);
      const isReady = updated.width > 0;
      pill.style.opacity = isReady ? "1" : "0";
      list.dataset.pillReady = String(isReady);
      placePill(pill, updated);
      prevRectRef.current = updated;
    });
    ro.observe(list);
    ro.observe(target);
    return () => ro.disconnect();
  }, [active, id, reduced, selectedIndex, tabs]);

  function move(event) {
    if (!tabs.length || event.altKey || event.ctrlKey || event.metaKey) return;
    const { key, currentTarget } = event;
    const direction = getComputedStyle(currentTarget).direction === "rtl" ? -1 : 1;
    let next;
    switch (key) {
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      case "ArrowRight": next = focusIndex + direction; break;
      case "ArrowLeft": next = focusIndex - direction; break;
      default: return;
    }
    event.preventDefault();
    const target = (next + tabs.length) % tabs.length;
    currentTarget.querySelectorAll('[role="tab"]')[target]?.focus();
    onSelect(tabs[target].id);
  }

  return (
    <div ref={listRef} className="wt-tabs" role="tablist" tabIndex={-1} aria-label={label} onKeyDown={move}>
      {tabs.map((tab, index) => (
        <button type="button" role="tab" key={tab.id} id={id + "-" + tab.id}
          aria-controls={panelId} aria-selected={index === selectedIndex} tabIndex={index === focusIndex ? 0 : -1}
          onPointerEnter={() => onPrefetch?.(tab.id)}
          onFocus={() => onPrefetch?.(tab.id)}
          onClick={() => onSelect(tab.id)}>
          {tab.label}
        </button>
      ))}
      <span ref={pillRef} className="wt-tab-pill" aria-hidden="true" />
    </div>
  );
}
