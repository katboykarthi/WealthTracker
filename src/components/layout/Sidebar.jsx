import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";

const Rail = styled.aside(({ $collapsed }) => ({
  width: $collapsed ? 88 : 272, minHeight: 0, flexShrink: 0, overflow: "hidden", zIndex: 150,
  display: "flex", flexDirection: "column", background: "var(--md-sys-color-surface-container-low)",
  borderInlineEnd: "1px solid var(--md-sys-color-outline-variant)", transition: "width var(--motion-rail) var(--motion-emphasized), background var(--motion-medium) ease",
}));
const RailTop = styled.div(({ $collapsed }) => ({ minHeight: 72, padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: $collapsed ? "center" : "flex-end" }));
const Toggle = styled.button({ width: 44, height: 44, borderRadius: "50%", border: "none", display: "grid", placeItems: "center", background: "transparent", color: "var(--md-sys-color-on-surface)", "&:hover": { background: "var(--md-sys-color-secondary-container)" } });
const Nav = styled.nav({ display: "grid", alignContent: "start", gap: 4, padding: "8px 12px", overflowY: "auto", flex: 1 });
const MenuButton = styled.button(({ $active, $collapsed }) => ({ minHeight: 52, width: "100%", padding: $collapsed ? "0 10px" : "0 14px", border: "none", borderRadius: 26, display: "flex", gap: $collapsed ? 0 : 14, alignItems: "center", justifyContent: $collapsed ? "center" : "flex-start", color: $active ? "var(--md-sys-color-on-secondary-container)" : "var(--md-sys-color-on-surface-variant)", background: $active ? "var(--md-sys-color-secondary-container)" : "transparent", fontSize: 14, fontWeight: $active ? 750 : 600, transition: "background var(--motion-short) ease, color var(--motion-short) ease", "&:hover": { background: $active ? "var(--md-sys-color-secondary-container)" : "var(--md-sys-color-surface-container-high)" } }));
const Label = styled.span(({ $collapsed }) => ({ overflow: "hidden", whiteSpace: "nowrap", opacity: $collapsed ? 0 : 1, width: $collapsed ? 0 : "auto", transition: "opacity var(--motion-short) ease" }));

export default function Sidebar({ collapsed, visibleSections, activeSection, onToggleCollapsed, onNavigateSection }) {
  return (
    <Rail $collapsed={collapsed}>
      <RailTop $collapsed={collapsed}>
        <Toggle type="button" onClick={onToggleCollapsed} aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}>
          <Icon name="menu" />
        </Toggle>
      </RailTop>
      <Nav aria-label="Primary navigation">
        {visibleSections.map(({ section, ...details }) => {
          const active = section === activeSection;
          return (
            <MenuButton key={section} type="button" title={section} aria-label={section}
              aria-current={active ? "page" : undefined} $active={active} $collapsed={collapsed}
              onClick={() => onNavigateSection({ section, ...details })}>
              <Icon name={section.toLowerCase()} filled={active} />
              <Label $collapsed={collapsed}>{section}</Label>
            </MenuButton>
          );
        })}
      </Nav>
    </Rail>
  );
}
