import styled from "@emotion/styled";
import { useState } from "react";
import { useIsMobile } from "../../hooks/useWindowSize";
import Icon from "../../design-system/Icon";

const Rail = styled.aside(({ $collapsed }) => ({
  inlineSize: $collapsed ? 80 : 240,
  minBlockSize: 0,
  flexShrink: 0,
  overflow: "hidden",
  zIndex: 150,
  position: "relative",
  marginBlock: 12,
  marginInlineStart: 12,
  borderRadius: "var(--wt-radius-card, 22px)",
  display: "flex",
  flexDirection: "column",
  background: "var(--wt-sidebar-bg, var(--wt-glass-bg-elevated))",
  color: "var(--wt-sidebar-text, var(--md-sys-color-on-surface))",
  backdropFilter: "var(--wt-glass-blur-heavy)",
  WebkitBackdropFilter: "var(--wt-glass-blur-heavy)",
  border: "1px solid var(--wt-sidebar-border, var(--wt-glass-border))",
  boxShadow: "0 20px 44px rgba(0, 0, 0, 0.24)",
  transition: "inline-size var(--motion-rail) var(--motion-emphasized), background 0.35s ease, border-color 0.35s ease",
}));
const RailTop = styled.div(({ $collapsed }) => ({
  minBlockSize: 64,
  padding: $collapsed ? "12px 10px" : "12px 14px 8px",
  display: "flex",
  alignItems: "center",
  justifyContent: $collapsed ? "center" : "space-between",
  gap: 8,
}));
const BrandRow = styled.div({
  display: "flex",
  alignItems: "center",
  gap: 10,
  minInlineSize: 0,
});
const BrandMark = styled.span({
  flexShrink: 0,
  inlineSize: 34,
  blockSize: 34,
  borderRadius: 11,
  display: "grid",
  placeItems: "center",
  background: "var(--md-sys-color-primary)",
  color: "var(--md-sys-color-on-primary)",
});
const BrandText = styled.span({
  font: "var(--type-label)",
  fontWeight: 760,
  letterSpacing: "-.02em",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  color: "var(--wt-sidebar-text, var(--md-sys-color-on-surface))",
});
const Toggle = styled.button({
  flexShrink: 0,
  inlineSize: 40,
  blockSize: 40,
  borderRadius: "50%",
  border: "none",
  display: "grid",
  placeItems: "center",
  background: "transparent",
  color: "var(--wt-sidebar-text, var(--md-sys-color-on-surface))",
  "&:hover": { background: "rgba(255, 255, 255, 0.1)" },
});
const Nav = styled.nav({ display: "grid", alignContent: "start", gap: 6, padding: "8px 10px", overflowY: "auto", flex: 1 });
const MenuButton = styled.button(({ $active, $collapsed }) => ({
  minBlockSize: $collapsed ? 56 : 44,
  inlineSize: "100%",
  flexDirection: $collapsed ? "column" : "row",
  padding: $collapsed ? "4px 2px" : "0 14px",
  border: "none",
  borderRadius: $collapsed ? 18 : 999,
  display: "flex",
  gap: $collapsed ? 3 : 12,
  alignItems: "center",
  justifyContent: $collapsed ? "center" : "flex-start",
  color: $active ? "var(--wt-sidebar-active-text, var(--md-sys-color-on-primary))" : "var(--wt-sidebar-muted, var(--md-sys-color-on-surface-variant))",
  background: $active ? "var(--wt-sidebar-active-bg, var(--md-sys-color-primary))" : "transparent",
  font: $collapsed ? "var(--type-caption)" : "var(--type-label)",
  fontWeight: $active ? 700 : 560,
  transition: "transform var(--motion-press-curve, var(--motion-fast)), background var(--motion-effect), color var(--motion-effect)",
  "&:hover": {
    background: $active ? "var(--wt-sidebar-active-bg, var(--md-sys-color-primary))" : "rgba(255, 255, 255, 0.08)",
    color: $active ? "var(--wt-sidebar-active-text, var(--md-sys-color-on-primary))" : "var(--wt-sidebar-text, var(--md-sys-color-on-surface))",
  },
}));
const UserChip = styled.div({
  margin: 10,
  padding: 10,
  borderRadius: 16,
  display: "flex",
  alignItems: "center",
  gap: 10,
  background: "rgba(255, 255, 255, 0.08)",
  border: "1px solid var(--wt-sidebar-border, rgba(255, 255, 255, 0.1))",
  minInlineSize: 0,
});
const Avatar = styled.span({
  inlineSize: 34,
  blockSize: 34,
  borderRadius: "50%",
  display: "grid",
  placeItems: "center",
  flexShrink: 0,
  background: "var(--md-sys-color-secondary)",
  color: "var(--md-sys-color-on-secondary)",
  fontSize: "0.75rem",
  fontWeight: 700,
});
const UserMeta = styled.div({
  minInlineSize: 0,
  display: "grid",
  "& strong": { fontSize: "0.75rem", fontWeight: 650, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  "& span": { fontSize: "0.6875rem", color: "var(--wt-sidebar-muted, var(--md-sys-color-on-surface-variant))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
});

function initialsOf(user) {
  const source = String(user?.displayName || user?.email || "").trim();
  if (!source) return "WT";
  const parts = source.split(/\s+/).filter(Boolean);
  return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : source.slice(0, 2).toUpperCase();
}

export default function Sidebar({ navigationRef, sections, activeSection, onNavigateSection, user }) {
  const compact = useIsMobile(1024);
  const [override, setOverride] = useState({});
  const collapsed = override[compact] ?? compact;
  const onToggleCollapsed = () => setOverride({ ...override, [compact]: !collapsed });
  return (
    <Rail ref={navigationRef} $collapsed={collapsed}>
      <RailTop $collapsed={collapsed}>
        {!collapsed && (
          <BrandRow>
            <BrandMark aria-hidden="true"><Icon name="up" size={18} /></BrandMark>
            <BrandText>WealthTracker</BrandText>
          </BrandRow>
        )}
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
      {user && !collapsed && (
        <UserChip>
          <Avatar aria-hidden="true">{initialsOf(user)}</Avatar>
          <UserMeta>
            <strong>{user.displayName || "Account"}</strong>
            <span>{user.email || "Signed in"}</span>
          </UserMeta>
        </UserChip>
      )}
    </Rail>
  );
}
