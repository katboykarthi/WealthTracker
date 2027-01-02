import styled from "@emotion/styled";
import Icon from "../../design-system/Icon";
import ThemePicker from "../../features/settings/appearance/ThemePicker";

const Header = styled.header(({ $isMobile, $scrolled }) => ({
  minBlockSize: $isMobile ? 52 : 60,
  padding: $isMobile ? "0 10px" : "0 18px",
  marginBlockStart: $isMobile ? "calc(6px + env(safe-area-inset-top, 0px))" : 10,
  marginInline: $isMobile ? 8 : 12,
  borderRadius: "var(--wt-radius-card, 24px)",
  boxShadow: $scrolled ? "0 14px 32px rgba(0, 0, 0, 0.22)" : "0 18px 40px rgba(0, 0, 0, 0.16)",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: $isMobile ? 8 : 16,
  flexWrap: "nowrap",
  background: "var(--wt-glass-tier1-bg, var(--wt-glass-bg-elevated))",
  backdropFilter: "var(--wt-glass-tier1-blur, var(--wt-glass-blur-heavy))",
  WebkitBackdropFilter: "var(--wt-glass-tier1-blur, var(--wt-glass-blur-heavy))",
  border: $scrolled ? "1px solid var(--wt-glass-border-strong)" : "1px solid var(--wt-glass-border)",
  transition: "min-block-size var(--motion-tab-ms) var(--motion-ease-enter), margin-block-start var(--motion-tab-ms) var(--motion-ease-enter), background var(--motion-tab-ms) var(--motion-ease-enter), border-color var(--motion-tab-ms) var(--motion-ease-enter), box-shadow var(--motion-tab-ms) var(--motion-ease-enter)",
  "@media (max-width: 360px)": {
    padding: "0 8px",
    marginInline: 6,
    gap: 6,
  },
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
  "@media (max-width: 360px)": { gap: 6 },
});
const Mark = styled.span({
  flexShrink: 0,
  inlineSize: 32,
  blockSize: 32,
  borderRadius: 10,
  display: "grid",
  placeItems: "center",
  background: "var(--md-sys-color-primary-container)",
  color: "var(--md-sys-color-on-primary-container)",
  border: "1px solid var(--wt-glass-border-strong)",
  font: "var(--type-title)",
  "@media (max-width: 360px)": { inlineSize: 28, blockSize: 28, borderRadius: 9 },
});
const Title = styled.span({
  font: "var(--type-compact-page)",
  fontWeight: 760,
  letterSpacing: "-.02em",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  "@media (max-width: 360px)": { fontSize: "0.95rem", letterSpacing: "-.03em" },
});
const Actions = styled.div({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  flexShrink: 0,
  "@media (max-width: 360px)": { gap: 2 },
});
const BlurToggle = styled.button(({ $active }) => ({
  minBlockSize: "var(--target)",
  inlineSize: "var(--target)",
  border: $active ? "1px solid var(--md-sys-color-primary)" : "1px solid transparent",
  borderRadius: "50%",
  display: "grid",
  placeItems: "center",
  background: $active ? "var(--md-sys-color-secondary-container)" : "var(--wt-pill-bg, var(--wt-glass-bg))",
  color: $active ? "var(--md-sys-color-on-secondary-container)" : "var(--md-sys-color-on-surface-variant)",
  transition: "transform var(--motion-press-curve, var(--motion-hover-ms)) var(--motion-ease-enter), background var(--motion-hover-ms) var(--motion-ease-enter), color var(--motion-hover-ms) var(--motion-ease-enter), border-color var(--motion-hover-ms) var(--motion-ease-enter)",
  "@media (hover: hover)": {
    "&:hover": {
      transform: "scale(1.05)",
      background: "var(--md-sys-color-secondary-container)",
      color: "var(--md-sys-color-on-secondary-container)",
    },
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
  transition: "transform var(--motion-press-curve, var(--motion-hover-ms)) var(--motion-ease-enter), background var(--motion-hover-ms) var(--motion-ease-enter), color var(--motion-hover-ms) var(--motion-ease-enter)",
  "@media (hover: hover)": {
    "&:hover": {
      background: "var(--md-sys-color-error-container)",
      color: "var(--md-sys-color-on-error-container)",
    },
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

const QuickJumpTrigger = styled.button({
  minBlockSize: "var(--target)",
  paddingInline: "12px 10px",
  border: "1px solid var(--wt-pill-border, var(--wt-glass-border))",
  borderRadius: "var(--radius-full)",
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  background: "var(--wt-pill-bg, var(--wt-glass-bg))",
  color: "var(--md-sys-color-on-surface-variant)",
  font: "var(--type-label)",
  fontWeight: 550,
  whiteSpace: "nowrap",
  transition: "background var(--motion-hover-ms) var(--motion-ease-enter), color var(--motion-hover-ms) var(--motion-ease-enter), border-color var(--motion-hover-ms) var(--motion-ease-enter)",
  "@media (hover: hover)": {
    "&:hover": {
      background: "var(--md-sys-color-secondary-container)",
      color: "var(--md-sys-color-on-secondary-container)",
    },
  },
  "& kbd": {
    fontFamily: "inherit",
    fontSize: "0.75rem",
    fontWeight: 650,
    paddingInline: 6,
    paddingBlock: 2,
    borderRadius: 6,
    border: "1px solid var(--md-sys-color-outline-variant)",
    background: "var(--md-sys-color-surface-container-high)",
    color: "var(--md-sys-color-on-surface)",
  },
});

const isApplePlatform = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "");

export default function TopNavbar({
  isDemo = false,
  privacy,
  privacyBlur = false,
  onTogglePrivacyBlur,
  onOpenCommandPalette,
  isMobile,
  headerScrolled,
  sectionLabel,
  pageLabel,
  onDashboardClick,
  onSignOut,
}) {
  const exitLabel = isDemo ? "Exit demo" : "Sign out";
  const blurLabel = privacyBlur ? "Show currency amounts" : "Blur currency amounts";
  const blurTitle = privacyBlur
    ? "Show amounts on screen (visual blur only; use Hide financial details in Appearance to hide from assistive tech)"
    : "Blur amounts on screen (visual blur only; use Hide financial details in Appearance to hide from assistive tech)";
  const shortcutLabel = isApplePlatform ? "⌘K" : "Ctrl K";
  const brandIcon = sectionLabel ? sectionLabel.toLowerCase() : "up";
  return (
    <Header $isMobile={isMobile} $scrolled={headerScrolled}>
      {isMobile ? (
        <Brand type="button" onClick={onDashboardClick} aria-label={`${pageLabel || "WealthTracker"} — go to Dashboard`}>
          <Mark aria-hidden="true"><Icon name={brandIcon} size={18} /></Mark>
          <Title $isMobile={isMobile}>{pageLabel || "WealthTracker"}</Title>
        </Brand>
      ) : (
        <Brand type="button" onClick={onDashboardClick} title="Go to Dashboard" aria-label={`${pageLabel || sectionLabel || "WealthTracker"} — go to Dashboard`}>
          <Crumb>{pageLabel || sectionLabel || "WealthTracker"}</Crumb>
        </Brand>
      )}
      <Actions>
        {!isMobile && onOpenCommandPalette && (
          <QuickJumpTrigger
            type="button"
            aria-keyshortcuts="Control+K Meta+K"
            title={`Quick jump (${shortcutLabel})`}
            onClick={onOpenCommandPalette}
          >
            <Icon name="search" size={18} />
            <span>Jump to…</span>
            <kbd>{shortcutLabel}</kbd>
          </QuickJumpTrigger>
        )}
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
        <TextAction type="button" $mobile={isMobile} aria-label={exitLabel} title={exitLabel} onClick={onSignOut}>
          {isMobile ? <Icon name="logout" /> : exitLabel}
        </TextAction>
      </Actions>
    </Header>
  );
}
