import styled from "@emotion/styled";
import { useState } from "react";
import { useIsMobile } from "../../hooks/useWindowSize";
import Icon from "../../design-system/Icon";

const Rail = styled.aside(({ $collapsed }) => ({
  inlineSize: $collapsed ? 88 : 272, minBlockSize: 0, flexShrink: 0, overflow: "hidden", zIndex: 150,
  display: "flex", flexDirection: "column", background: "var(--md-sys-color-surface-container-low)",
  borderInlineEnd: "1px solid var(--md-sys-color-outline-variant)", transition: "inline-size var(--motion-rail) var(--motion-emphasized), background var(--motion-effect)",
}));
const RailTop = styled.div(({ $collapsed }) => ({ minBlockSize: 72, padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: $collapsed ? "center" : "flex-end" }));
const Toggle = styled.button({ flexShrink: 0, inlineSize: "var(--target)", blockSize: "var(--target)", borderRadius: "50%", border: "none", display: "grid", placeItems: "center", background: "transparent", color: "var(--md-sys-color-on-surface)", "&:hover": { background: "var(--md-sys-color-secondary-container)" } });
const Nav = styled.nav({ display: "grid", alignContent: "start", gap: 4, padding: "8px 12px", overflowY: "auto", flex: 1 });
const MenuButton = styled.button(({ $active, $collapsed }) => ({ minBlockSize: $collapsed ? 62 : 52, inlineSize: "100%", flexDirection: $collapsed ? "column" : "row", padding: $collapsed ? 0 : "0 14px", border: "none", borderRadius: $collapsed ? 20 : 26, display: "flex", gap: $collapsed ? 3 : 14, alignItems: "center", justifyContent: $collapsed ? "center" : "flex-start", color: $active ? "var(--md-sys-color-on-secondary-container)" : "var(--md-sys-color-on-surface-variant)", background: $active ? "var(--md-sys-color-secondary-container)" : "transparent", font: $collapsed ? "var(--type-caption)" : "var(--type-label)", fontWeight: $active ? 750 : 600, transition: "transform var(--motion-press-curve, var(--motion-fast)), background var(--motion-effect), color var(--motion-effect)", "&:hover": { background: $active ? "var(--md-sys-color-secondary-container)" : "var(--md-sys-color-surface-container-high)" } }));

export default function Sidebar({ navigationRef, sections, activeSection, onNavigateSection }) {
  const compact = useIsMobile(1024);
  const [override, setOverride] = useState({});
  const collapsed = override[compact] ?? compact;
  const onToggleCollapsed = () => setOverride({ ...override, [compact]: !collapsed });
  return (
    <Rail ref={navigationRef} $collapsed={collapsed}>
      <RailTop $collapsed={collapsed}>
        <Toggle type="button" onClick={onToggleCollapsed} aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}>
          <Icon name="menu" />
        </Toggle>
      </RailTop>
      <Nav aria-label="Primary navigation">
        {sections.map(({ section, ...details }) => {
          const active = section === activeSection;
          return (
            <MenuButton key={section} data-section={section} type="button" title={section} aria-label={section}
              aria-current={active ? "page" : undefined} $active={active} $collapsed={collapsed}
              onClick={() => onNavigateSection({ section, ...details })}>
              <Icon name={section.toLowerCase()} filled={active} />
              <span>{section}</span>
            </MenuButton>
          );
        })}
      </Nav>
    </Rail>
  );
}
