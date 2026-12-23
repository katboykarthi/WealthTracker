import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";

const Dock = styled.nav({
  position: "fixed", left: 8, right: 8, bottom: "calc(10px + env(safe-area-inset-bottom, 0px))",
  maxWidth: 480, marginInline: "auto", minHeight: 76, padding: "6px 4px", zIndex: 200,
  borderRadius: 28, background: "var(--md-sys-color-surface-container-high)",
  border: "1px solid var(--md-sys-color-outline-variant)", boxShadow: "var(--elevation-2)",
  display: "grid", gridAutoFlow: "column", gridAutoColumns: "minmax(0, 1fr)",
});
const Item = styled.button({
  border: "none", background: "transparent", borderRadius: 20, padding: 0,
  color: "var(--md-sys-color-on-surface-variant)", minHeight: 60, minWidth: 0,
  display: "grid", justifyItems: "center", alignContent: "center", gap: 3,
  fontSize: "clamp(10px, 3vw, 12px)", lineHeight: "16px", fontWeight: 600,
  '&[aria-current="page"]': { color: "var(--md-sys-color-on-surface)", fontWeight: 750 },
});
const Indicator = styled.span({
  display: "grid", placeItems: "center", width: "min(56px, 100%)", height: 32,
  borderRadius: 16, transition: "background var(--motion-short) ease",
  '[aria-current="page"] &': {
    background: "var(--md-sys-color-secondary-container)",
    color: "var(--md-sys-color-on-secondary-container)",
  },
});

export default function BottomTabbar({ isMobile, mobileNavItems, activeMobileSection, onSelectSection }) {
  if (!isMobile) return null;
  return (
    <Dock aria-label="Primary navigation">
      {mobileNavItems.map(item => {
        const active = activeMobileSection === item.section;
        return (
          <Item key={item.section} type="button" aria-current={active ? "page" : undefined}
            onClick={() => onSelectSection(item.section)}>
            <Indicator><Icon name={item.iconKey} filled={active} /></Indicator>
            <span>{item.label}</span>
          </Item>
        );
      })}
    </Dock>
  );
}
