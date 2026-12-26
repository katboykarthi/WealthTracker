import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";
import ThemePicker from "../../features/settings/appearance/ThemePicker";

const Header = styled.header(({ $isMobile, $scrolled }) => ({
  blockSize: $isMobile ? "calc(64px + env(safe-area-inset-top, 0px))" : 72,
  padding: $isMobile ? "env(safe-area-inset-top, 0px) 16px 0" : "0 28px",
  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
  background: $scrolled || $isMobile ? "var(--md-sys-color-surface-container-low)" : "var(--md-sys-color-background)",
  borderBlockEnd: $scrolled ? "1px solid var(--md-sys-color-outline-variant)" : "1px solid transparent",
  transition: "background var(--motion-effect), border-color var(--motion-effect)",
}));
const Brand = styled.button({ border: "none", background: "transparent", display: "inline-flex", alignItems: "center", gap: 10, minInlineSize: 0, minBlockSize: "var(--target)", padding: 0, color: "var(--md-sys-color-on-surface)", textAlign: "start" });
const Mark = styled.span({ flexShrink: 0, inlineSize: 40, blockSize: 40, borderRadius: 14, display: "grid", placeItems: "center", background: "var(--md-sys-color-primary-container)", color: "var(--md-sys-color-on-primary-container)", font: "var(--type-title)" });
const Title = styled.span({ font: "var(--type-title)", fontWeight: 760, letterSpacing: "-.02em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" });
const Actions = styled.div({ display: "inline-flex", alignItems: "center", gap: 8 });
const TextAction = styled.button(({ $mobile }) => ({ minBlockSize: "var(--target)", padding: $mobile ? 0 : "0 16px", inlineSize: $mobile ? "var(--target)" : "auto", border: "none", borderRadius: 24, background: "transparent", color: "var(--md-sys-color-on-surface-variant)", font: "var(--type-label)", fontWeight: 700, transition: "transform var(--motion-press-curve, var(--motion-fast)), background var(--motion-effect), color var(--motion-effect)", "&:hover": { background: "var(--md-sys-color-error-container)", color: "var(--md-sys-color-on-error-container)" } }));

export default function TopNavbar({ privacy, isMobile, headerScrolled, onDashboardClick, onSignOut }) {
  return (
    <Header $isMobile={isMobile} $scrolled={headerScrolled}>
      <Brand type="button" onClick={onDashboardClick} aria-label="WealthTracker dashboard"><Mark aria-hidden="true"><Icon name="wallet" /></Mark><Title $isMobile={isMobile}>WealthTracker</Title></Brand>
      <Actions>
        <ThemePicker privacy={privacy} />
        <TextAction type="button" $mobile={isMobile} aria-label="Sign out" title="Sign out" onClick={onSignOut}>{isMobile ? <Icon name="logout" /> : "Sign out"}</TextAction>
      </Actions>
    </Header>
  );
}
