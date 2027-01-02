import styled from "@emotion/styled";
import { useContext, useLayoutEffect, useRef, useState } from "react";
import { useIsMobile } from "../../hooks/useWindowSize";
import Icon from "../../design-system/Icon";
import { ShellContext } from "../../features/navigation/ShellStatus";
import { animateIndicatorGlide } from "../../design-system/motion/gsapMotion";
import { useReducedMotion } from "../../design-system/motion/useReducedMotion";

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
  transition: "inline-size var(--motion-rail) var(--motion-ease-enter), background 0.26s ease, border-color 0.26s ease",
  "@media (max-height: 500px)": {
    marginBlock: 6,
  },
}));
const RailTop = styled.div(({ $collapsed }) => ({
  minBlockSize: 64,
  padding: $collapsed ? "12px 10px 8px" : "14px 12px 10px 16px",
  display: "flex",
  alignItems: "center",
  justifyContent: $collapsed ? "center" : "space-between",
  gap: 8,
  borderBlockEnd: "1px solid color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 8%, transparent)",
  "@media (max-height: 500px)": {
    minBlockSize: 48,
    padding: $collapsed ? "2px 6px" : "2px 8px 2px 12px",
  },
}));
const BrandRow = styled.div(({ $collapsed }) => ({
  display: "flex",
  alignItems: "center",
  gap: 10,
  minInlineSize: 0,
  opacity: $collapsed ? 0 : 1,
  transform: $collapsed ? "translateX(-4px)" : "translateX(0)",
  transition: "opacity var(--motion-tab-ms) var(--motion-ease-enter), transform var(--motion-tab-ms) var(--motion-ease-enter)",
}));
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
  fontSize: "0.75rem",
  color: "var(--wt-sidebar-muted, var(--md-sys-color-on-surface-variant))",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
});
const Toggle = styled.button({
  flexShrink: 0,
  inlineSize: 44,
  blockSize: 44,
  borderRadius: 12,
  border: "none",
  display: "grid",
  placeItems: "center",
  background: "transparent",
  color: "var(--wt-sidebar-text, var(--md-sys-color-on-surface))",
  transition: "background var(--motion-hover-ms) var(--motion-ease-enter), transform var(--motion-press-curve, var(--motion-hover-ms)) var(--motion-ease-enter)",
  "@media (hover: hover)": {
    "&:hover": {
      background: "color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 10%, transparent)",
    },
  },
});
const Nav = styled.nav({
  position: "relative",
  display: "grid",
  alignContent: "start",
  gap: 4,
  padding: "12px 10px",
  overflowY: "auto",
  scrollbarWidth: "thin",
  flex: 1,
  "@media (max-height: 500px)": {
    gap: 2,
    padding: "4px 6px",
  },
});
const NavHeading = styled.span({
  paddingInline: 12,
  paddingBlockEnd: 6,
  fontSize: "0.75rem",
  fontWeight: 700,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: "var(--wt-sidebar-muted, var(--md-sys-color-on-surface-variant))",
  opacity: 1,
  "@media (max-height: 500px)": {
    display: "none",
  },
});
const ActiveHighlight = styled.span(({ $collapsed }) => ({
  position: "absolute",
  insetBlockStart: 0,
  insetInlineStart: 0,
  zIndex: 0,
  pointerEvents: "none",
  borderRadius: $collapsed ? 16 : 14,
  background: "var(--wt-sidebar-active-bg, var(--md-sys-color-primary))",
  opacity: 0,
  willChange: "transform",
  "&::before": !$collapsed ? {
    content: '""',
    position: "absolute",
    insetInlineStart: 0,
    insetBlock: 10,
    inlineSize: 3,
    borderRadius: 999,
    background: "var(--wt-sidebar-active-text, var(--md-sys-color-on-primary))",
    opacity: 0.85,
  } : undefined,
  "@media (forced-colors: active)": { display: "none" },
}));
const MenuButton = styled.button(({ $active, $collapsed }) => ({
  position: "relative",
  zIndex: 1,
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
  background: "transparent",
  font: $collapsed ? "600 0.75rem/1.15 var(--font-family)" : "var(--type-label)",
  fontWeight: $active ? 720 : 560,
  transition: "transform var(--motion-press-curve, var(--motion-hover-ms)) var(--motion-ease-enter), background var(--motion-hover-ms) var(--motion-ease-enter), color var(--motion-tab-ms) var(--motion-ease-enter)",
  "@media (max-height: 500px)": {
    minBlockSize: 44,
    padding: $collapsed ? "3px 2px" : "0 10px",
    gap: $collapsed ? 1 : 10,
    fontSize: $collapsed ? "0.6875rem" : undefined,
    lineHeight: $collapsed ? 1.05 : undefined,
    borderRadius: $collapsed ? 12 : 12,
  },
  "& > span:first-of-type": {
    transition: "transform var(--motion-hover-ms) var(--motion-ease-enter)",
  },
  "& > span:last-child": {
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxInlineSize: "100%",
    transition: "opacity var(--motion-tab-ms) var(--motion-ease-enter)",
  },
  "@media (forced-colors: active)": $active ? {
    background: "Highlight",
    color: "HighlightText",
  } : undefined,
  "@media (hover: hover)": {
    "&:hover": {
      background: $active
        ? "transparent"
        : "color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 8%, transparent)",
      color: $active
        ? "var(--wt-sidebar-active-text, var(--md-sys-color-on-primary))"
        : "var(--wt-sidebar-text, var(--md-sys-color-on-surface))",
      "& > span:first-of-type": {
        transform: $collapsed ? "translateY(-1px)" : "translateX(2px)",
      },
    },
    "&:dir(rtl):hover > span:first-of-type": {
      transform: $collapsed ? "translateY(-1px)" : "translateX(-2px)",
    },
  },
}));
const InstallLink = styled.button(({ $collapsed }) => ({
  marginInline: $collapsed ? "auto" : 14,
  marginBlockEnd: 2,
  padding: $collapsed ? 6 : "8px 6px",
  border: "none",
  borderRadius: 10,
  background: "transparent",
  color: "var(--md-sys-color-primary)",
  fontSize: "0.75rem",
  fontWeight: 600,
  lineHeight: 1.2,
  letterSpacing: "0.01em",
  textAlign: "start",
  inlineSize: $collapsed ? 44 : "fit-content",
  minBlockSize: $collapsed ? 44 : 44,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: $collapsed ? "center" : "flex-start",
  gap: 6,
  flexShrink: 0,
  textDecoration: $collapsed ? "none" : "underline",
  textUnderlineOffset: "2px",
  transition: "background var(--motion-hover-ms) var(--motion-ease-enter), opacity var(--motion-tab-ms) var(--motion-ease-enter)",
  "@media (hover: hover)": {
    "&:hover": {
      background: "color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 8%, transparent)",
    },
  },
}));
const UserChip = styled.div(({ $collapsed }) => ({
  margin: $collapsed ? "10px auto" : 10,
  padding: $collapsed ? 8 : 10,
  borderRadius: $collapsed ? "50%" : 16,
  inlineSize: $collapsed ? 48 : "auto",
  blockSize: $collapsed ? 48 : "auto",
  display: "flex",
  alignItems: "center",
  justifyContent: $collapsed ? "center" : "flex-start",
  gap: 10,
  background: $collapsed
    ? "transparent"
    : "color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 6%, transparent)",
  border: $collapsed
    ? "1px solid transparent"
    : "1px solid color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 10%, transparent)",
  minInlineSize: 0,
  flexShrink: 0,
  transition: "background var(--motion-hover-ms) var(--motion-ease-enter), border-color var(--motion-hover-ms) var(--motion-ease-enter)",
  "@media (max-height: 500px)": {
    margin: $collapsed ? "4px auto" : "4px 8px",
    padding: $collapsed ? 4 : "6px 8px",
    inlineSize: $collapsed ? 44 : "auto",
    blockSize: $collapsed ? 44 : "auto",
  },
  "@media (hover: hover)": $collapsed ? {
    "&:hover": {
      background: "color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 8%, transparent)",
      borderColor: "color-mix(in srgb, var(--wt-sidebar-text, var(--md-sys-color-on-surface)) 14%, transparent)",
    },
  } : undefined,
}));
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
  "& span": { fontSize: "0.75rem", color: "var(--wt-sidebar-muted, var(--md-sys-color-on-surface-variant))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
});

function initialsOf(user) {
  const source = String(user?.displayName || user?.email || "").trim();
  if (!source) return "WT";
  const parts = source.split(/\s+/).filter(Boolean);
  return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : source.slice(0, 2).toUpperCase();
}

function measureHighlight(button) {
  return {
    left: button.offsetLeft,
    top: button.offsetTop,
    width: button.offsetWidth,
    height: button.offsetHeight,
    x: button.offsetLeft,
    y: button.offsetTop,
  };
}

function placeHighlight(pill, rect) {
  if (!pill || !rect) return;
  pill.style.width = `${rect.width}px`;
  pill.style.height = `${rect.height}px`;
  pill.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
}

export default function Sidebar({ navigationRef, sections, activeSection, onNavigateSection, onPrefetchSection, user }) {
  const { showInstallPrompt, onInstall } = useContext(ShellContext);
  const compact = useIsMobile(1024);
  const reduced = useReducedMotion();
  const [override, setOverride] = useState({});
  const collapsed = override[compact] ?? compact;
  const navRef = useRef(null);
  const pillRef = useRef(null);
  const prevSectionRef = useRef(activeSection);
  const prevRectRef = useRef(null);
  const onToggleCollapsed = () => setOverride({ ...override, [compact]: !collapsed });

  useLayoutEffect(() => {
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!nav || !pill) return undefined;
    const target = [...nav.querySelectorAll("[data-section]")].find(
      button => button.dataset.section === activeSection
    );
    if (!target) {
      pill.style.opacity = "0";
      prevSectionRef.current = activeSection;
      prevRectRef.current = null;
      return undefined;
    }

    const prevRect = prevRectRef.current;
    const changed = prevSectionRef.current !== activeSection;
    prevSectionRef.current = activeSection;
    pill.style.opacity = "1";

    const nextRect = measureHighlight(target);
    placeHighlight(pill, nextRect);
    prevRectRef.current = nextRect;

    if (changed && !reduced && prevRect) {
      animateIndicatorGlide("sidebar-active", pill, prevRect, nextRect);
    }

    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => {
      const updated = measureHighlight(target);
      placeHighlight(pill, updated);
      prevRectRef.current = updated;
    });
    ro.observe(nav);
    ro.observe(target);
    return () => ro.disconnect();
  }, [activeSection, collapsed, reduced, sections]);

  return (
    <Rail ref={navigationRef} $collapsed={collapsed}>
      <RailTop $collapsed={collapsed}>
        {!collapsed && (
          <BrandRow $collapsed={collapsed}>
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
      <Nav ref={navRef} aria-label="Primary navigation">
        {!collapsed && <NavHeading aria-hidden="true">Navigation</NavHeading>}
        {sections.map(({ section, ...details }) => {
          const active = section === activeSection;
          return (
            <MenuButton key={section} data-section={section} type="button" title={section} aria-label={section}
              aria-current={active ? "page" : undefined} $active={active} $collapsed={collapsed}
              onPointerEnter={() => onPrefetchSection?.({ section, ...details })}
              onFocus={() => onPrefetchSection?.({ section, ...details })}
              onClick={() => onNavigateSection({ section, ...details })}>
              <Icon name={section.toLowerCase()} filled={active} size={collapsed ? 22 : 20} />
              <span>{section}</span>
            </MenuButton>
          );
        })}
        <ActiveHighlight ref={pillRef} $collapsed={collapsed} aria-hidden="true" />
      </Nav>
      {showInstallPrompt && onInstall && (
        <InstallLink
          type="button"
          className="wt-install-link"
          $collapsed={collapsed}
          onClick={onInstall}
          title="Install WealthTracker"
          aria-label="Install WealthTracker"
        >
          {collapsed ? <Icon name="download" size={18} /> : "Install WealthTracker"}
        </InstallLink>
      )}
      {user && (
        <UserChip
          $collapsed={collapsed}
          role={collapsed ? "group" : undefined}
          title={collapsed ? [user.displayName || "Account", user.email].filter(Boolean).join(" · ") : undefined}
          aria-label={collapsed ? [user.displayName || "Account", user.email].filter(Boolean).join(" · ") : undefined}
        >
          <Avatar aria-hidden="true">{initialsOf(user)}</Avatar>
          {!collapsed && (
            <UserMeta>
              <strong>{user.displayName || "Account"}</strong>
              <span>{user.email || "Signed in"}</span>
            </UserMeta>
          )}
        </UserChip>
      )}
    </Rail>
  );
}
