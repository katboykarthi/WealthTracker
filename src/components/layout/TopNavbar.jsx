import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";
import ThemePicker from "../../features/settings/appearance/ThemePicker";

const Header = styled.header(({ $isMobile, $scrolled }) => ({
  position: $isMobile ? "fixed" : "sticky", top: 0, left: 0, right: 0, zIndex: 140,
  height: $isMobile ? "calc(64px + env(safe-area-inset-top, 0px))" : 72,
  padding: $isMobile ? "env(safe-area-inset-top, 0px) 16px 0" : "0 28px",
  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
  background: $scrolled || $isMobile ? "var(--md-sys-color-surface-container-low)" : "var(--md-sys-color-background)",
  borderBottom: $scrolled ? "1px solid var(--md-sys-color-outline-variant)" : "1px solid transparent",
  transition: "background var(--motion-medium) ease, border-color var(--motion-short) ease",
}));
const Brand = styled.button({ border: "none", background: "transparent", display: "inline-flex", alignItems: "center", gap: 10, minWidth: 0, minHeight: 48, padding: 0, color: "var(--md-sys-color-on-surface)", textAlign: "left" });
const Mark = styled.span({ flexShrink: 0, width: 40, height: 40, borderRadius: 14, display: "grid", placeItems: "center", background: "var(--md-sys-color-primary-container)", color: "var(--md-sys-color-on-primary-container)", fontSize: 20 });
const Title = styled.span(({ $isMobile }) => ({ fontSize: $isMobile ? 18 : 20, fontWeight: 760, letterSpacing: "-.02em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }));
const Actions = styled.div({ display: "inline-flex", alignItems: "center", gap: 8 });
const TextAction = styled.button(({ $mobile }) => ({ minHeight: 44, padding: $mobile ? 0 : "0 16px", width: $mobile ? 44 : "auto", border: "none", borderRadius: 22, background: "transparent", color: "var(--md-sys-color-on-surface-variant)", fontSize: 14, fontWeight: 700, transition: "background var(--motion-short) ease", "&:hover": { background: "var(--md-sys-color-error-container)", color: "var(--md-sys-color-on-error-container)" } }));

export default function TopNavbar({ isMobile, headerScrolled, onDashboardClick, onSignOut }) {
  return (
    <Header $isMobile={isMobile} $scrolled={headerScrolled}>
      <Brand type="button" onClick={onDashboardClick} aria-label="WealthTracker dashboard"><Mark aria-hidden="true"><Icon name="wallet" /></Mark><Title $isMobile={isMobile}>WealthTracker</Title></Brand>
      <Actions>
        <ThemePicker />
        <TextAction type="button" $mobile={isMobile} aria-label="Sign out" title="Sign out" onClick={onSignOut}>{isMobile ? <Icon name="logout" /> : "Sign out"}</TextAction>
      </Actions>
    </Header>
  );
}
