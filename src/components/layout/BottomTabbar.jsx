import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";

const Dock = styled.nav({
  flex: "0 0 auto", inlineSize: "calc(100% - 16px)", marginBlock: "4px calc(10px + env(safe-area-inset-bottom, 0px))",
  maxInlineSize: 480, marginInline: "auto", minBlockSize: 72, padding: "6px 6px", zIndex: 200,
  borderRadius: 26, background: "var(--wt-glass-bg-elevated)",
  backdropFilter: "var(--wt-glass-blur-heavy)", WebkitBackdropFilter: "var(--wt-glass-blur-heavy)",
  border: "1px solid var(--wt-pill-border, var(--wt-glass-border-strong))", boxShadow: "var(--elevation-2)",
  display: "grid", gridAutoFlow: "column", gridAutoColumns: "minmax(0, 1fr)", gap: 2,
});
const Item = styled.button({
  border: "none", background: "transparent", borderRadius: 18, padding: "2px 0",
  color: "var(--md-sys-color-on-surface-variant)", minBlockSize: 58, minInlineSize: 0,
  display: "grid", justifyItems: "center", alignContent: "center", gap: 3,
  fontSize: "clamp(10px, 2.9vw, 12px)", lineHeight: "15px", fontWeight: 600,
  transition: "color var(--motion-effect), background var(--motion-effect)",
  "&:hover:not([aria-current='page'])": {
    color: "var(--md-sys-color-on-surface)",
    background: "color-mix(in srgb, var(--md-sys-color-on-surface) 6%, transparent)",
  },
  '&[aria-current="page"]': { color: "var(--md-sys-color-primary)", fontWeight: 720 },
  "& > span:last-child": {
    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxInlineSize: "100%", paddingInline: 2,
  },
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
