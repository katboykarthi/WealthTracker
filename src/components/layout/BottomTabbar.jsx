import styled from "@emotion/styled";
import { useCallback, useLayoutEffect, useRef } from "react";
import Icon from "../../design-system/Icon";
import { animateIndicatorGlide } from "../../design-system/motion/gsapMotion";
import { useReducedMotion } from "../../design-system/motion/useReducedMotion";

const Dock = styled.nav({
  position: "fixed",
  insetInline: 10,
  insetBlockEnd: "calc(10px + env(safe-area-inset-bottom, 0px))",
  maxInlineSize: 460,
  marginInline: "auto",
  minBlockSize: 64,
  padding: 5,
  zIndex: 200,
  overflow: "hidden",
  isolation: "isolate",
  // Concentric radius: outer 28px - 5px padding = 23px inner item radius.
  borderRadius: 28,
  background: "var(--wt-dock-bg, var(--wt-glass-bg-elevated))",
  backdropFilter: "var(--wt-dock-blur, var(--wt-glass-blur-heavy))",
  WebkitBackdropFilter: "var(--wt-dock-blur, var(--wt-glass-blur-heavy))",
  border: "1px solid var(--wt-dock-border, var(--wt-glass-border-strong))",
  boxShadow: "var(--wt-dock-shadow, var(--elevation-2))",
  display: "grid",
  gridAutoFlow: "column",
  gridAutoColumns: "minmax(0, 1fr)",
  gap: 2,
  "&::before": {
    content: '""',
    position: "absolute",
    inset: 0,
    zIndex: 0,
    borderRadius: "inherit",
    pointerEvents: "none",
    background: "linear-gradient(180deg, var(--wt-dock-sheen, rgba(255, 255, 255, 0.08)) 0%, transparent 56%)",
  },
  "@media (display-mode: standalone)": {
    insetBlockEnd: "calc(12px + env(safe-area-inset-bottom, 0px))",
  },
  "@media (max-width: 340px)": {
    insetInline: 6,
    padding: 4,
  },
  "@media (max-height: 300px)": {
    insetBlockEnd: "calc(2px + env(safe-area-inset-bottom, 0px))",
    minBlockSize: 48,
    padding: 2,
    borderRadius: 20,
  },
  "@media (forced-colors: active)": {
    background: "Canvas",
    border: "2px solid CanvasText",
  },
});
const DockPill = styled.span({
  position: "absolute",
  insetBlockStart: 0,
  insetInlineStart: 0,
  zIndex: 1,
  borderRadius: 16,
  background: "var(--md-sys-color-primary)",
  pointerEvents: "none",
  opacity: 0,
  willChange: "transform",
  "@media (forced-colors: active)": { display: "none" },
});
const Item = styled.button({
  position: "relative",
  zIndex: 2,
  border: "none",
  background: "transparent",
  borderRadius: 23,
  padding: "2px 0",
  color: "var(--md-sys-color-on-surface)",
  minBlockSize: 54,
  minInlineSize: 0,
  display: "grid",
  justifyItems: "center",
  alignContent: "center",
  gap: 2,
  fontSize: "0.6875rem",
  lineHeight: "14px",
  fontWeight: 600,
  "@media (max-height: 300px)": {
    minBlockSize: 44,
    padding: 0,
    gap: 0,
    borderRadius: 16,
  },
  transition: "color var(--motion-tab-ms) var(--motion-ease-enter), background var(--motion-hover-ms) var(--motion-ease-enter)",
  "@media (hover: hover)": {
    "&:hover:not([aria-current='page'])": {
      color: "var(--md-sys-color-on-surface)",
      background: "color-mix(in srgb, var(--md-sys-color-on-surface) 8%, transparent)",
    },
  },
  '&[aria-current="page"]': { color: "var(--md-sys-color-primary)", fontWeight: 720 },
  "& > span:last-child": {
    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxInlineSize: "100%", paddingInline: 2,
    "@media (max-width: 340px)": { paddingInline: 0, letterSpacing: "-0.02em" },
  },
});
const Indicator = styled.span({
  display: "grid",
  placeItems: "center",
  inlineSize: "min(56px, 100%)",
  blockSize: 32,
  borderRadius: 16,
  "@media (max-height: 300px)": {
    blockSize: 26,
    borderRadius: 13,
  },
  transition: "transform var(--motion-press-curve, var(--motion-hover-ms)) var(--motion-ease-enter), color var(--motion-tab-ms) var(--motion-ease-enter)",
  "& > span": { transition: "transform var(--motion-tab-ms) var(--motion-ease-enter)", transform: "scale(.92)" },
  "button:active &": { "--motion-press-curve": "var(--motion-press)", transform: "scale(.94)" },
  '[aria-current="page"] &': {
    "& > span": { transform: "scale(1.04)" },
    color: "var(--md-sys-color-on-primary)",
    "@media (forced-colors: active)": {
      background: "Highlight",
      color: "HighlightText",
      outline: "2px solid Highlight",
      outlineOffset: "-2px",
    },
  },
});

function measureDockPill(dock, indicator) {
  const dockRect = dock.getBoundingClientRect();
  const indRect = indicator.getBoundingClientRect();
  if (!indRect.width || !indRect.height) return null;
  const x = indRect.left - dockRect.left;
  const y = indRect.top - dockRect.top;
  return { left: x, top: y, width: indRect.width, height: indRect.height, x, y };
}

function placeDockPill(pill, rect) {
  if (!pill || !rect) return;
  pill.style.width = `${rect.width}px`;
  pill.style.height = `${rect.height}px`;
  pill.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
}

export default function BottomTabbar({ navigationRef, isMobile, sections, activeSection, onSelectSection, onPrefetchSection }) {
  const pillRef = useRef(null);
  const localDockRef = useRef(null);
  const prevSectionRef = useRef(activeSection);
  const prevRectRef = useRef(null);
  const reduced = useReducedMotion();

  const setDockRef = useCallback(node => {
    localDockRef.current = node;
    if (typeof navigationRef === "function") return navigationRef(node);
    if (navigationRef) navigationRef.current = node;
    return undefined;
  }, [navigationRef]);

  useLayoutEffect(() => {
    if (!isMobile) return undefined;
    const dock = localDockRef.current;
    const pill = pillRef.current;
    if (!dock || !pill) return undefined;
    const activeBtn = [...dock.querySelectorAll("[data-section]")].find(
      btn => btn.dataset.section === activeSection
    );
    const indicator = activeBtn?.querySelector("[data-dock-indicator]");
    if (!indicator) {
      pill.style.opacity = "0";
      prevSectionRef.current = activeSection;
      prevRectRef.current = null;
      return undefined;
    }

    const prevRect = prevRectRef.current;
    const changed = prevSectionRef.current !== activeSection;
    prevSectionRef.current = activeSection;

    const nextRect = measureDockPill(dock, indicator);
    if (!nextRect) return undefined;
    pill.style.opacity = "1";
    placeDockPill(pill, nextRect);
    prevRectRef.current = nextRect;

    if (changed && !reduced && prevRect) {
      animateIndicatorGlide("dock-active", pill, prevRect, nextRect);
    }

    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => {
      const updated = measureDockPill(dock, indicator);
      if (updated) {
        placeDockPill(pill, updated);
        prevRectRef.current = updated;
      }
    });
    ro.observe(dock);
    ro.observe(indicator);
    return () => ro.disconnect();
  }, [activeSection, isMobile, reduced, sections]);

  if (!isMobile) return null;
  return (
    <Dock ref={setDockRef} aria-label="Primary navigation">
      {sections.map(item => {
        const active = activeSection === item.section;
        return (
          <Item key={item.section} data-section={item.section} type="button" aria-current={active ? "page" : undefined}
            onPointerDown={() => onPrefetchSection?.(item)}
            onFocus={() => onPrefetchSection?.(item)}
            onClick={() => onSelectSection(item)}>
            <Indicator data-dock-indicator=""><Icon name={item.section.toLowerCase()} filled={active} /></Indicator>
            <span>{item.section}</span>
          </Item>
        );
      })}
      <DockPill ref={pillRef} aria-hidden="true" />
    </Dock>
  );
}
