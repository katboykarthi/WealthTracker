import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";
import ThemePicker from "../../features/settings/appearance/ThemePicker";

const Header = styled.header(({ $isMobile, $scrolled }) => ({
  minBlockSize: $isMobile ? 60 : 64,
  padding: $isMobile ? "0 12px" : "0 20px",
  marginBlockStart: $isMobile ? "calc(8px + env(safe-area-inset-top, 0px))" : 12,
  marginInline: $isMobile ? 8 : 12,
  borderRadius: "var(--wt-radius-card, 22px)",
  boxShadow: "0 18px 40px rgba(0, 0, 0, 0.16)",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: $isMobile ? 8 : 16,
  flexWrap: "nowrap",
  background: "var(--wt-glass-bg-elevated)",
  backdropFilter: "var(--wt-glass-blur-heavy)",
  WebkitBackdropFilter: "var(--wt-glass-blur-heavy)",
  border: $scrolled ? "1px solid var(--wt-glass-border-strong)" : "1px solid var(--wt-glass-border)",
  transition: "background 0.3s ease, border-color 0.25s ease",
}));
const Brand = styled.button({
  border: "none",
  background: "transparent",
  display: "inline-flex",
  alignItems: "center",
  gap: 10,
  minInlineSize: 0,
  minBlockSize: "var(--target)",
  padding: 0,
  color: "var(--md-sys-color-on-surface)",
  textAlign: "start",
});
const Mark = styled.span({
  flexShrink: 0,
  inlineSize: 34,
  blockSize: 34,
  borderRadius: 11,
  display: "grid",
  placeItems: "center",
  background: "var(--md-sys-color-primary-container)",
  color: "var(--md-sys-color-on-primary-container)",
  border: "1px solid var(--wt-glass-border-strong)",
  font: "var(--type-title)",
});
const Title = styled.span({
  font: "var(--type-title)",
  fontWeight: 760,
  letterSpacing: "-.02em",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
});
const Actions = styled.div({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  flexShrink: 0,
});
const BlurToggle = styled.button(({ $active }) => ({
  minBlockSize: "var(--target)",
  inlineSize: "var(--target)",
  border: $active ? "1px solid var(--wt-hero-border)" : "1px solid transparent",
  borderRadius: "50%",
  display: "grid",
  placeItems: "center",
  background: $active ? "var(--md-sys-color-secondary-container)" : "var(--wt-pill-bg, var(--wt-glass-bg))",
  color: $active ? "var(--md-sys-color-on-secondary-container)" : "var(--md-sys-color-on-surface-variant)",
  transition: "background var(--motion-effect), color var(--motion-effect), border-color var(--motion-effect)",
  "&:hover": {
    background: "var(--md-sys-color-secondary-container)",
    color: "var(--md-sys-color-on-secondary-container)",
  },
}));
const TextAction = styled.button(({ $mobile }) => ({
  minBlockSize: "var(--target)",
  padding: $mobile ? 0 : "0 14px",
  inlineSize: $mobile ? "var(--target)" : "auto",
  border: "none",
  borderRadius: 24,
  background: "transparent",
  color: "var(--md-sys-color-on-surface-variant)",
  font: "var(--type-label)",
  fontWeight: 700,
  whiteSpace: "nowrap",
  transition: "transform var(--motion-press-curve, var(--motion-fast)), background var(--motion-effect), color var(--motion-effect)",
  "&:hover": {
    background: "var(--md-sys-color-error-container)",
    color: "var(--md-sys-color-on-error-container)",
  },
}));

const Crumb = styled.span({
  font: "var(--type-title)",
  fontWeight: 700,
  letterSpacing: "-.02em",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  color: "var(--md-sys-color-on-surface)",
});

export default function TopNavbar({
  privacy,
  privacyBlur = false,
  onTogglePrivacyBlur,
  isMobile,
  headerScrolled,
  sectionLabel,
  pageLabel,
  onDashboardClick,
  onSignOut,
}) {
  const blurLabel = privacyBlur ? "Show currency amounts" : "Blur currency amounts";
  const blurTitle = privacyBlur
    ? "Show amounts on screen (visual blur only, not data encryption)"
    : "Blur amounts on screen (visual privacy only, not data encryption)";
  return (
    <Header $isMobile={isMobile} $scrolled={headerScrolled}>
      {isMobile ? (
        <Brand type="button" onClick={onDashboardClick} aria-label="WealthTracker dashboard">
          <Mark aria-hidden="true"><Icon name="up" size={18} /></Mark>
          <Title $isMobile={isMobile}>WealthTracker</Title>
        </Brand>
      ) : (
        <Brand type="button" onClick={onDashboardClick} aria-label="WealthTracker dashboard">
          <Crumb>{sectionLabel || pageLabel || "WealthTracker"}</Crumb>
        </Brand>
      )}
      <Actions>
        {onTogglePrivacyBlur && (
          <BlurToggle
            type="button"
            $active={privacyBlur}
            aria-pressed={privacyBlur}
            aria-label={blurLabel}
            title={blurTitle}
            onClick={onTogglePrivacyBlur}
          >
            <Icon name={privacyBlur ? "visibilityOff" : "visibility"} size={20} />
          </BlurToggle>
        )}
        <ThemePicker privacy={privacy} />
        <TextAction type="button" $mobile={isMobile} aria-label="Sign out" title="Sign out" onClick={onSignOut}>
          {isMobile ? <Icon name="logout" /> : "Sign out"}
        </TextAction>
      </Actions>
    </Header>
  );
}
