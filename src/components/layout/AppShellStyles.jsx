import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";

const toastIn = keyframes`
  from { opacity: 0; transform: translateY(16px) scale(.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;

export const AppShell = styled.div(({ $isMobile }) => ({
  display: "flex", height: "100dvh", overflow: "hidden", position: "relative",
  fontFamily: "Roboto Flex, Roboto, system-ui, sans-serif",
  background: "var(--md-sys-color-background)", color: "var(--md-sys-color-on-surface)",
  flexDirection: $isMobile ? "column" : "row", transition: "background var(--motion-medium) ease, color var(--motion-medium) ease",
}));

export const ToastStack = styled.div({ position: "fixed", right: 20, bottom: 20, zIndex: 500, pointerEvents: "none" });
export const ToastChip = styled.div(({ $type }) => ({
  minWidth: 240, maxWidth: 360, borderRadius: 18, padding: "14px 16px", fontSize: 14, fontWeight: 650,
  background: $type === "error" ? "var(--md-sys-color-error-container)" : $type === "success" ? "var(--md-sys-color-primary-container)" : "var(--md-sys-color-inverse-surface, var(--md-sys-color-surface-container-highest))",
  color: $type === "error" ? "var(--md-sys-color-on-error-container)" : $type === "success" ? "var(--md-sys-color-on-primary-container)" : "var(--md-sys-color-on-surface)",
  boxShadow: "var(--elevation-2)", animation: `${toastIn} var(--motion-medium) var(--motion-emphasized)`,
}));
