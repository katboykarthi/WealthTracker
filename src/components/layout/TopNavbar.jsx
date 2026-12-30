import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";
import ThemePicker from "../../features/settings/appearance/ThemePicker";

const THEME_PILLS = [
  { id: "pixel-live", label: "Obsidian" },
  { id: "rose", label: "Rose-Espresso" },
  { id: "matte", label: "Matte" },
];

const Header = styled.header(({ $isMobile, $scrolled }) => ({
  minBlockSize: $isMobile ? "calc(64px + env(safe-area-inset-top, 0px))" : 64,
  padding: $isMobile ? "calc(6px + env(safe-area-inset-top, 0px)) 12px 8px" : "8px 24px",
  display: "flex", alignItems: "center", justifyContent: "space-between", gap: $isMobile ? 8 : 12,
  flexWrap: $isMobile ? "wrap" : "nowrap",
  background: "var(--wt-glass-bg-elevated)",
  backdropFilter: "var(--wt-glass-blur-heavy)",
  WebkitBackdropFilter: "var(--wt-glass-blur-heavy)",
  borderBlockEnd: $scrolled ? "1px solid var(--wt-glass-border-strong)" : "1px solid var(--wt-glass-border)",
  transition: "background 0.3s ease, border-color 0.25s ease",
}));
const Brand = styled.button({ border: "none", background: "transparent", display: "inline-flex", alignItems: "center", gap: 10, minInlineSize: 0, minBlockSize: "var(--target)", padding: 0, color: "var(--md-sys-color-on-surface)", textAlign: "start" });
const Mark = styled.span({ flexShrink: 0, inlineSize: 36, blockSize: 36, borderRadius: 12, display: "grid", placeItems: "center", background: "var(--md-sys-color-primary-container)", color: "var(--md-sys-color-on-primary-container)", border: "1px solid var(--wt-glass-border-strong)", font: "var(--type-title)" });
const Title = styled.span({ font: "var(--type-title)", fontWeight: 760, letterSpacing: "-.02em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" });
const ThemeStrip = styled.div(({ $mobile }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 2,
  padding: 3,
  borderRadius: "var(--radius-full)",
  background: "var(--wt-pill-bg, var(--wt-glass-bg))",
  border: "1px solid var(--wt-pill-border, var(--wt-glass-border))",
  backdropFilter: "var(--wt-chip-blur)",
  WebkitBackdropFilter: "var(--wt-chip-blur)",
  order: $mobile ? 3 : 0,
  inlineSize: $mobile ? "100%" : "auto",
}));
const ThemePill = styled.button(({ $active, $mobile }) => ({
  flex: $mobile ? "1 1 0" : "0 0 auto",
  minBlockSize: $mobile ? 34 : 32,
  paddingInline: $mobile ? 8 : 12,
  border: "none",
  borderRadius: "var(--radius-full)",
  background: $active ? "var(--md-sys-color-primary)" : "transparent",
  color: $active ? "var(--md-sys-color-on-primary)" : "var(--md-sys-color-on-surface-variant)",
  fontSize: "0.75rem",
  fontWeight: $active ? 700 : 600,
  whiteSpace: "nowrap",
  transition: "background var(--motion-effect), color var(--motion-effect)",
  "&:hover:not(:disabled)": {
    background: $active ? "var(--md-sys-color-primary)" : "var(--wt-glass-bg-hover)",
    color: $active ? "var(--md-sys-color-on-primary)" : "var(--md-sys-color-on-surface)",
  },
}));
const Actions = styled.div({ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 });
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
const TextAction = styled.button(({ $mobile }) => ({ minBlockSize: "var(--target)", padding: $mobile ? 0 : "0 14px", inlineSize: $mobile ? "var(--target)" : "auto", border: "none", borderRadius: 24, background: "transparent", color: "var(--md-sys-color-on-surface-variant)", font: "var(--type-label)", fontWeight: 700, whiteSpace: "nowrap", transition: "transform var(--motion-press-curve, var(--motion-fast)), background var(--motion-effect), color var(--motion-effect)", "&:hover": { background: "var(--md-sys-color-error-container)", color: "var(--md-sys-color-on-error-container)" } }));

export default function TopNavbar({
  privacy,
  backdrop = "pixel-live",
  onBackdropChange,
  privacyBlur = false,
  onTogglePrivacyBlur,
  isMobile,
  headerScrolled,
  onDashboardClick,
  onSignOut,
}) {
  return (
    <Header $isMobile={isMobile} $scrolled={headerScrolled}>
      <Brand type="button" onClick={onDashboardClick} aria-label="WealthTracker dashboard"><Mark aria-hidden="true"><Icon name="up" size={20} /></Mark><Title $isMobile={isMobile}>WealthTracker</Title></Brand>
      {onBackdropChange && (
        <ThemeStrip role="group" aria-label="Theme switcher" $mobile={isMobile}>
          {THEME_PILLS.map(option => (
            <ThemePill
              key={option.id}
              type="button"
              $mobile={isMobile}
              $active={backdrop === option.id}
              aria-pressed={backdrop === option.id}
              onClick={event => {
                const rect = event.currentTarget?.getBoundingClientRect?.();
                const origin = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
                onBackdropChange(option.id, origin);
              }}
            >
              {option.label}
            </ThemePill>
          ))}
        </ThemeStrip>
      )}
      <Actions>
        {onTogglePrivacyBlur && (
          <BlurToggle
            type="button"
            $active={privacyBlur}
            aria-pressed={privacyBlur}
            aria-label={privacyBlur ? "Show currency amounts" : "Blur currency amounts"}
            title={privacyBlur ? "Show currency amounts" : "Blur currency amounts"}
            onClick={onTogglePrivacyBlur}
          >
            <Icon name={privacyBlur ? "visibilityOff" : "visibility"} size={20} />
          </BlurToggle>
        )}
        <ThemePicker privacy={privacy} />
        <TextAction type="button" $mobile={isMobile} aria-label="Sign out" title="Sign out" onClick={onSignOut}>{isMobile ? <Icon name="logout" /> : "Sign out"}</TextAction>
      </Actions>
    </Header>
  );
}
