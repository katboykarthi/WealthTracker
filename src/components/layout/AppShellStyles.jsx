import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";

const toastIn = keyframes`
  from { opacity: 0; transform: translateY(12px) scale(.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;

const bannerDown = keyframes`
  from { opacity: 0; transform: translateY(-100%); }
  to { opacity: 1; transform: translateY(0); }
`;

export const AppShell = styled.div(({ $isMobile }) => ({
  display: "flex", blockSize: "100dvh", overflow: "hidden", position: "relative",
  fontFamily: "var(--font-family)",
  background: "transparent", color: "var(--md-sys-color-on-surface)",
  flexDirection: $isMobile ? "column" : "row", transition: "color var(--motion-hover-ms)",
}));

export const SkipLink = styled.a({
  minBlockSize: "var(--target)",
  position: "absolute", insetInlineStart: "var(--space-3)", insetBlockStart: "var(--space-3)",
  zIndex: 300, padding: "var(--space-3)", borderRadius: "var(--radius-md)",
  color: "var(--md-sys-color-on-primary)", background: "var(--md-sys-color-primary)",
  "&:not(:focus)": { clipPath: "inset(50%)", pointerEvents: "none" },
});

export const OfflineBanner = styled.div({
  position: "fixed",
  insetBlockStart: "max(8px, env(safe-area-inset-top, 0px))",
  insetInline: 0,
  marginInline: "auto",
  inlineSize: "fit-content",
  maxInlineSize: "calc(100vw - 2 * var(--gutter))",
  zIndex: 520,
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  padding: "8px 16px",
  borderRadius: "var(--radius-full)",
  background: "var(--md-sys-color-warning-container)",
  color: "var(--md-sys-color-on-warning-container)",
  border: "1px solid var(--md-sys-color-warning)",
  boxShadow: "var(--elevation-2)",
  font: "var(--type-label)",
  animation: `${bannerDown} var(--motion-tab-ms) var(--motion-ease-enter)`,
  "@media (forced-colors: active)": { border: "1px solid CanvasText" },
});

export const ToastStack = styled.div({
  position: "fixed",
  insetInlineEnd: "var(--gutter)",
  insetBlockEnd: 20,
  zIndex: 500,
  pointerEvents: "none",
  "@media(max-width: 767px)": { insetBlockEnd: "calc(100px + env(safe-area-inset-bottom, 0px))" },
});

export const ToastChip = styled.div(({ $type }) => ({
  pointerEvents: "auto",
  touchAction: "pan-y",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  minInlineSize: 240,
  maxInlineSize: "min(360px, 100vw - 2 * var(--gutter))",
  borderRadius: 18,
  padding: "6px 6px 6px 16px",
  minBlockSize: 48,
  font: "var(--type-label)",
  background: $type === "error" ? "var(--md-sys-color-error-container)" : $type === "success" ? "var(--md-sys-color-success-container)" : "var(--md-sys-color-inverse-surface, var(--md-sys-color-surface-container-highest))",
  color: $type === "error" ? "var(--md-sys-color-on-error-container)" : $type === "success" ? "var(--md-sys-color-on-success-container)" : "var(--md-sys-color-inverse-on-surface)",
  boxShadow: "var(--elevation-2)",
  animation: `${toastIn} var(--motion-tab-ms) var(--motion-ease-enter)`,
  transition: "transform var(--motion-tab-ms) var(--motion-ease-enter), opacity var(--motion-tab-ms) var(--motion-ease-enter)",
  "@media (forced-colors: active)": { border: "1px solid CanvasText" },
}));

export const ToastClose = styled.button({
  flex: "none",
  display: "inline-grid",
  placeItems: "center",
  inlineSize: 44,
  blockSize: 44,
  border: 0,
  borderRadius: "var(--radius-full)",
  background: "transparent",
  color: "inherit",
  "&:hover": { background: "color-mix(in srgb, currentColor 12%, transparent)" },
});
