import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";

const Dock = styled.nav({
  flex: "0 0 auto", inlineSize: "calc(100% - 16px)", marginBlock: "4px calc(10px + env(safe-area-inset-bottom, 0px))",
  maxInlineSize: 480, marginInline: "auto", minBlockSize: 76, padding: "6px 4px", zIndex: 200,
  borderRadius: 28, background: "var(--wt-glass-bg-elevated)",
  backdropFilter: "var(--wt-glass-blur-heavy)", WebkitBackdropFilter: "var(--wt-glass-blur-heavy)",
  border: "1px solid var(--wt-glass-border-strong)", boxShadow: "var(--elevation-2)",
  display: "grid", gridAutoFlow: "column", gridAutoColumns: "minmax(0, 1fr)",
});
const Item = styled.button({
  border: "none", background: "transparent", borderRadius: 20, padding: 0,
  color: "var(--md-sys-color-on-surface-variant)", minBlockSize: 60, minInlineSize: 0,
  display: "grid", justifyItems: "center", alignContent: "center", gap: 3,
  fontSize: "clamp(10px, 3vw, 12px)", lineHeight: "16px", fontWeight: 600,
  '&[aria-current="page"]': { color: "var(--md-sys-color-primary)", fontWeight: 750 },
});
const Indicator = styled.span({
  display: "grid", placeItems: "center", inlineSize: "min(56px, 100%)", blockSize: 32,
  borderRadius: 16, transition: "transform var(--motion-press-curve, var(--motion-fast)), background var(--motion-effect)",
  "& > span": { transition: "transform var(--motion-fast)", transform: "scale(.92)" },
  "button:active &": { "--motion-press-curve": "var(--motion-press)", transform: "scale(.94)" },
  '[aria-current="page"] &': {
    "& > span": { transform: "scale(1.04)" },
    background: "var(--md-sys-color-primary)",
    color: "var(--md-sys-color-on-primary)",
    "@media (forced-colors: active)": { outline: "2px solid Highlight", outlineOffset: "-2px" },
  },
});

export default function BottomTabbar({ navigationRef, isMobile, sections, activeSection, onSelectSection }) {
  if (!isMobile) return null;
  return (
    <Dock ref={navigationRef} aria-label="Primary navigation">
      {sections.map(item => {
        const active = activeSection === item.section;
        return (
          <Item key={item.section} data-section={item.section} type="button" aria-current={active ? "page" : undefined}
            onClick={() => onSelectSection(item)}>
            <Indicator><Icon name={item.section.toLowerCase()} filled={active} /></Indicator>
            <span>{item.section}</span>
          </Item>
        );
      })}
    </Dock>
  );
}
