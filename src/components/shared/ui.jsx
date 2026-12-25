import styled from "@emotion/styled";
import { serifFontFamily } from "../../styles";

// Remaining compatibility components for Allocation and Import.
const TOAST_EVENT_NAME = "wealthtracker:toast";

export function notifyApp(message, type = "info") {
  const text = String(message || "").trim();
  if (!text) return;
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent(TOAST_EVENT_NAME, { detail: { message: text, type } }));
  }
}

// ─── Layout wrappers ──────────────────────────────────────────────────────────

export const PageSection = styled.div(({ $isMobile }) => ({
  padding: $isMobile ? "24px 16px" : "20px 24px",
  maxInlineSize: 1180,
  inlineSize: "100%",
  marginInline: "auto",
  boxSizing: "border-box",
}));

export const PageHeader = styled.div(({ $isMobile }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: $isMobile ? "flex-start" : "center",
  flexDirection: $isMobile ? "column" : "row",
  gap: $isMobile ? 12 : 0,
  marginBlockEnd: $isMobile ? "var(--space-6)" : "var(--space-8)",
}));

export function PageTitle({ title, subtitle }) {
  return (
    <div>
      <h2 style={{ font: "var(--type-headline)", fontFamily: serifFontFamily, color: "var(--md-sys-color-on-surface)", margin: 0, letterSpacing: "-.025em" }}>
        {title}
      </h2>
      {subtitle && (
        <p style={{ font: "var(--type-body)", color: "var(--md-sys-color-on-surface-variant)", marginBlock: "4px 0", marginInline: 0 }}>
          {subtitle}
        </p>
      )}
    </div>
  );
}

export const EmptyBlock = styled.div({
  border: "1px dashed var(--md-sys-color-outline)",
  borderRadius: 20,
  padding: "18px 12px",
  textAlign: "center",
  color: "var(--md-sys-color-on-surface-variant)",
  font: "var(--type-caption)",
});
