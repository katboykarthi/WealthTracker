import styled from "@emotion/styled";
import { useState } from "react";
import { useIsMobile } from "../../hooks/useWindowSize";
import Icon from "../../design-system/Icon";

const Rail = styled.aside(({ $collapsed }) => ({
  inlineSize: $collapsed ? 76 : 244,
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
  boxShadow: "0 18px 40px rgba(0, 0, 0, 0.16)",
  transition: "inline-size var(--motion-rail) var(--motion-emphasized), background 0.35s ease, border-color 0.35s ease",
}));
const RailTop = styled.div(({ $collapsed }) => ({
  minBlockSize: 64,
  padding: $collapsed ? "12px 10px 8px" : "14px 12px 10px 16px",
  display: "flex",
  alignItems: "center",
  justifyContent: $collapsed ? "center" : "space-between",
  gap: 8,
  borderBlockEnd: "1px solid color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 8%, transparent)",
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
const BrandMeta = styled.div({
  display: "grid",
  minInlineSize: 0,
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
const BrandSub = styled.span({
  fontSize: "0.6875rem",
  color: "var(--wt-sidebar-muted, var(--md-sys-color-on-surface-variant))",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
});
const Toggle = styled.button({
  flexShrink: 0,
  inlineSize: 38,
  blockSize: 38,
  borderRadius: 12,
  border: "none",
  display: "grid",
  placeItems: "center",
  background: "transparent",
  color: "var(--wt-sidebar-text, var(--md-sys-color-on-surface))",
  transition: "background var(--motion-effect)",
  "&:hover": {
    background: "color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 10%, transparent)",
  },
});
const Nav = styled.nav({
  display: "grid",
  alignContent: "start",
  gap: 4,
  padding: "12px 10px",
  overflowY: "auto",
  flex: 1,
});
const NavHeading = styled.span({
  paddingInline: 12,
  paddingBlockEnd: 6,
  fontSize: "0.625rem",
  fontWeight: 700,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: "var(--wt-sidebar-muted, var(--md-sys-color-on-surface-variant))",
  opacity: 0.78,
});
const MenuButton = styled.button(({ $active, $collapsed }) => ({
  position: "relative",
  minBlockSize: $collapsed ? 56 : 44,
  inlineSize: "100%",
  flexDirection: $collapsed ? "column" : "row",
  padding: $collapsed ? "6px 4px" : "0 14px",
  border: "none",
  borderRadius: $collapsed ? 16 : 14,
  display: "flex",
  gap: $collapsed ? 3 : 12,
  alignItems: "center",
  justifyContent: $collapsed ? "center" : "flex-start",
  color: $active
    ? "var(--wt-sidebar-active-text, var(--md-sys-color-on-primary))"
    : "var(--wt-sidebar-muted, var(--md-sys-color-on-surface-variant))",
  background: $active ? "var(--wt-sidebar-active-bg, var(--md-sys-color-primary))" : "transparent",
  font: $collapsed ? "600 0.6875rem/1.15 var(--font-family)" : "var(--type-label)",
  fontWeight: $active ? 720 : 560,
  transition: "transform var(--motion-press-curve, var(--motion-fast)), background var(--motion-effect), color var(--motion-effect)",
  "& > span:last-child": {
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxInlineSize: "100%",
  },
  "&::before": $active && !$collapsed ? {
    content: '""',
    position: "absolute",
    insetInlineStart: 0,
    insetBlock: 10,
    inlineSize: 3,
    borderRadius: 999,
    background: "currentColor",
    opacity: 0.85,
  } : undefined,
  "&:hover": {
    background: $active
      ? "var(--wt-sidebar-active-bg, var(--md-sys-color-primary))"
      : "color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 8%, transparent)",
    color: $active
      ? "var(--wt-sidebar-active-text, var(--md-sys-color-on-primary))"
      : "var(--wt-sidebar-text, var(--md-sys-color-on-surface))",
  },
}));
const UserChip = styled.div({
  margin: 10,
  padding: 10,
  borderRadius: 16,
  display: "flex",
  alignItems: "center",
  gap: 10,
  background: "color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 6%, transparent)",
  border: "1px solid color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 10%, transparent)",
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
            <BrandMeta>
              <BrandText>WealthTracker</BrandText>
              <BrandSub>Personal wealth</BrandSub>
            </BrandMeta>
          </BrandRow>
        )}
        <Toggle type="button" onClick={onToggleCollapsed} aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}>
          <Icon name="menu" size={20} />
        </Toggle>
      </RailTop>
      <Nav aria-label="Primary navigation">
        {!collapsed && <NavHeading aria-hidden="true">Navigation</NavHeading>}
        {sections.map(({ section, ...details }) => {
          const active = section === activeSection;
          return (
            <MenuButton key={section} data-section={section} type="button" title={section} aria-label={section}
              aria-current={active ? "page" : undefined} $active={active} $collapsed={collapsed}
              onClick={() => onNavigateSection({ section, ...details })}>
              <Icon name={section.toLowerCase()} filled={active} size={collapsed ? 22 : 20} />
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
