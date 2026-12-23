import styled from "@emotion/styled";
import SidebarGlyph from "./SidebarGlyph";

const Dock = styled.nav({ position: "fixed", left: 12, right: 12, bottom: "calc(12px + env(safe-area-inset-bottom, 0px))", height: 76, padding: 6, zIndex: 200, borderRadius: 28, background: "var(--md-sys-color-surface-container-high)", border: "1px solid var(--md-sys-color-outline-variant)", boxShadow: "var(--elevation-2)", display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))" });
const Item = styled.button(({ $active }) => ({ border: "none", borderRadius: 20, background: $active ? "var(--md-sys-color-secondary-container)" : "transparent", color: $active ? "var(--md-sys-color-on-secondary-container)" : "var(--md-sys-color-on-surface-variant)", display: "grid", justifyItems: "center", alignContent: "center", gap: 3, fontSize: 11, fontWeight: $active ? 750 : 600, transition: "background var(--motion-short) ease, color var(--motion-short) ease" }));

export default function BottomTabbar({ isMobile, mobileNavItems, activeMobileSection, onSelectSection }) {
  if (!isMobile) return null;
  return <Dock aria-label="Primary navigation">{mobileNavItems.map((item) => <Item key={item.section} type="button" $active={activeMobileSection === item.section} onClick={() => onSelectSection(item.section)}><SidebarGlyph name={item.iconKey} size={21} /><span>{item.label}</span></Item>)}</Dock>;
}
