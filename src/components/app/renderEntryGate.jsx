import { buttonStyles, cardStyle } from "../../styles";
import LoadingScreen from "../auth/LoadingScreen";
import LoginScreen from "../auth/LoginScreen";
import OnboardingScreen from "../onboarding/OnboardingScreen";

export function renderEntryGate({
  authLoading,
  isFirebaseConfigured,
  handleGoogleSignIn,
  handleSignOut,
  signInBusy,
  authError,
  authUser,
  cloudLoading,
  cloudHydrated,
  phase,
  isMobile,
  syncMessage,
  onStart,
}) {
  if (authLoading) {
    return <LoadingScreen title="Checking login..." detail="Verifying your Google session." />;
  }

  if (!isFirebaseConfigured) {
    return (
      <LoginScreen
        onLogin={handleGoogleSignIn}
        busy={signInBusy}
        error={authError}
        configError="Firebase config is missing. Create .env.local from .env.example and restart the app."
      />
    );
  }

  if (!authUser) {
    return <LoginScreen onLogin={handleGoogleSignIn} busy={signInBusy} error={authError} />;
  }

  if (cloudLoading && !cloudHydrated) {
    return <LoadingScreen title="Loading your data..." detail="Fetching your profile from cloud storage." />;
  }

  if (!cloudHydrated) {
    return (
      <main style={{ display: "grid", minHeight: "100dvh", placeItems: "center", padding: 16 }}>
        <section style={{ ...cardStyle, maxWidth: 420, padding: 24 }}>
          <h1>Couldn’t open your tracker</h1>
          <p role="alert">{authError || "Your data is unavailable. Saving is paused."}</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button type="button" style={buttonStyles.primary} onClick={() => window.location.reload()}>Try again</button>
            <button type="button" style={buttonStyles.secondary} onClick={handleSignOut}>Sign out</button>
          </div>
        </section>
      </main>
    );
  }

  if (phase === "onboarding") {
    return (
      <OnboardingScreen
        isMobile={isMobile}
        hasSyncMessage={Boolean(syncMessage)}
        syncStatusText={syncMessage?.text || ""}
        syncStatusColor={syncMessage?.color || "#dc2626"}
        syncStatusBg={syncMessage?.background || "rgba(220, 38, 38, 0.12)"}
        syncStatusBorder={syncMessage?.border || "rgba(220, 38, 38, 0.35)"}
        onStart={onStart}
      />
    );
  }

  return null;
}
