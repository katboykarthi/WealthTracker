// Compatibility styles shared by the legacy pages. Theme roles are set by ThemeProvider.
export const fontFamily = "var(--font-family)";
export const serifFontFamily = fontFamily;
export const heroGradient = "var(--hero-gradient)";
export const onboardingGradient = "var(--md-sys-color-surface)";

export const buttonStyles = {
  primary: { background: "var(--md-sys-color-primary)", color: "var(--md-sys-color-on-primary)", border: "1px solid transparent", borderRadius: "999px", padding: "12px 22px", minHeight: 44, fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit", boxShadow: "none", transition: "transform var(--motion-short) var(--motion-emphasized), background var(--motion-short) ease" },
  secondary: { background: "var(--md-sys-color-secondary-container)", color: "var(--md-sys-color-on-secondary-container)", border: "1px solid transparent", borderRadius: "999px", padding: "10px 18px", minHeight: 40, fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit", boxShadow: "none", transition: "transform var(--motion-short) var(--motion-emphasized), background var(--motion-short) ease" },
  danger: { background: "var(--md-sys-color-error-container)", color: "var(--md-sys-color-on-error-container)", border: "1px solid transparent", borderRadius: "999px", padding: "10px 18px", minHeight: 40, fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit", boxShadow: "none", transition: "transform var(--motion-short) var(--motion-emphasized), background var(--motion-short) ease" },
};

export const cardStyle = { background: "var(--md-sys-color-surface-container-low)", border: "1px solid var(--md-sys-color-outline-variant)", borderRadius: 24, color: "var(--md-sys-color-on-surface)", boxShadow: "var(--elevation-1)" };
export const inputStyle = { width: "100%", minHeight: 48, padding: "0 14px", borderRadius: 12, border: "1px solid var(--md-sys-color-outline)", fontSize: 14, color: "var(--md-sys-color-on-surface)", background: "var(--md-sys-color-surface-container-highest)", outline: "none", boxSizing: "border-box", fontFamily: "inherit", transition: "border-color var(--motion-short) ease, box-shadow var(--motion-short) ease" };
export const labelStyle = { display: "block", fontWeight: 650, color: "var(--md-sys-color-on-surface-variant)", fontSize: 13, marginBottom: 7 };
