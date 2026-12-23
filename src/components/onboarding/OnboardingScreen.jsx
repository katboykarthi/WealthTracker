import { fontFamily } from "../../styles";
import OnboardingStep1 from "./OnboardingStep1";

export default function OnboardingScreen({
  isMobile,
  hasSyncMessage,
  syncStatusText,
  syncStatusColor,
  syncStatusBg,
  syncStatusBorder,
  onStart,
}) {
  return (
    <div
      style={{
        minHeight: "100dvh",
        background: "var(--md-sys-color-background)",
        display: "flex",
        position: "relative",
        alignItems: isMobile ? "flex-start" : "center",
        justifyContent: "center",
        fontFamily,
        padding: isMobile ? "14px 12px 24px" : 24,
        overflowY: "auto",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 640,
          background: "var(--card-bg, #fff)",
          border: "1px solid var(--md-sys-color-outline-variant)",
          borderRadius: isMobile ? 24 : 32,
          padding: isMobile ? "24px 16px" : "52px 48px",
          boxShadow: "var(--elevation-2)",
          margin: isMobile ? "8px 0 24px" : 0,
        }}
      >
        {hasSyncMessage && (
          <div
            style={{
              marginBottom: 16,
              border: `1px solid ${syncStatusBorder}`,
              borderRadius: 10,
              padding: "8px 10px",
              fontSize: 12,
              fontWeight: 600,
              background: syncStatusBg,
              color: syncStatusColor,
            }}
          >
            {syncStatusText}
          </div>
        )}
        <OnboardingStep1 onNext={onStart} />
      </div>
    </div>
  );
}
