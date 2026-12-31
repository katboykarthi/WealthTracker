import { ConnectedGroup, Button } from "../../design-system/components/Controls";
import Icon from "../../design-system/Icon";
import { EntryLayout, EntryError } from "./EntryLayout";

export default function EntryGate({
  authLoading, isFirebaseConfigured, handleSignOut, handleGoogleSignIn, signInBusy,
  authError, authUser, cloudLoading, cloudHydrated, onStart,
}) {
  if (authLoading) return <EntryLayout loading title="Checking sign-in" description="Verifying your Google session…" />;

  if (!isFirebaseConfigured) {
    return (
      <EntryLayout title="Set up WealthTracker" description="Google sign-in needs a Firebase project.">
        <EntryError>Firebase settings are missing. Copy .env.example to .env.local, fill in the project settings and restart the app.</EntryError>
      </EntryLayout>
    );
  }

  if (!authUser) {
    return (
      <EntryLayout title="Track your net worth" description="See what you own, what you owe and how your savings change over time.">
        <Button onClick={handleGoogleSignIn} disabled={signInBusy} aria-busy={signInBusy}>
          {signInBusy ? "Signing in…" : "Continue with Google"}
        </Button>
        {authError && <EntryError>{authError}</EntryError>}
        <span className="wt-caption">Your records sync through Firebase using the Google account you choose.</span>
      </EntryLayout>
    );
  }

  if (!cloudHydrated) {
    if (cloudLoading) return (
      <EntryLayout loading title="Opening your tracker" description="Loading your saved records…">
        <div aria-hidden="true" style={{ display: "grid", gap: 10 }}>
          <div className="wt-skeleton-block" style={{ blockSize: 56 }} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
            <div className="wt-skeleton-block" style={{ blockSize: 44 }} />
            <div className="wt-skeleton-block" style={{ blockSize: 44 }} />
          </div>
          <div className="wt-skeleton-block" style={{ blockSize: 72 }} />
        </div>
      </EntryLayout>
    );
    return (
      <EntryLayout title="Couldn’t open your tracker" description="Saving is paused until your records load.">
        <EntryError>{authError || "Your records are unavailable. Check your connection and try again."}</EntryError>
        <div className="wt-entry-actions">
          <Button onClick={() => window.location.reload()}>Try again</Button>
          <Button variant="tonal" onClick={handleSignOut}>Sign out</Button>
        </div>
      </EntryLayout>
    );
  }

  return (
    <EntryLayout title="Welcome to WealthTracker" description="Start with what you have today. Your dashboard uses Indian rupees.">
      <ConnectedGroup>
        <div className="wt-entry-row"><Icon name="wealth" />Add your assets and debts</div>
        <div className="wt-entry-row"><Icon name="money" />Record income and expenses</div>
        <div className="wt-entry-row"><Icon name="plan" />Set a savings goal</div>
      </ConnectedGroup>
      {authError && <EntryError>{authError}</EntryError>}
      <Button onClick={onStart}>Get started</Button>
      <Button variant="text" onClick={handleSignOut}>Sign out</Button>
    </EntryLayout>
  );
}
