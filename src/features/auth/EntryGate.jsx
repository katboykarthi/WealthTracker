import { Button } from "../../design-system/components/Controls";
import Icon from "../../design-system/Icon";
import { EntryLayout, EntryError } from "./EntryLayout";

export default function EntryGate({
  authLoading, isFirebaseConfigured, handleSignOut, handleGoogleSignIn, signInBusy,
  authError, authUser, cloudLoading, cloudHydrated, onStart, onEnterDemo, demoBusy = false,
}) {
  if (authLoading) return <EntryLayout loading title="Checking sign-in" description="Verifying your Google session…" />;

  if (!isFirebaseConfigured) {
    return (
      <EntryLayout title="Set up WealthTracker" description="Google sign-in needs a Firebase project.">
        <EntryError>Firebase settings are missing. Copy .env.example to .env.local, fill in the project settings and restart the app.</EntryError>
        {onEnterDemo && (
          <Button variant="tonal" onClick={onEnterDemo} disabled={demoBusy} aria-busy={demoBusy}>
            {demoBusy ? "Loading demo…" : "Try interactive demo"}
          </Button>
        )}
      </EntryLayout>
    );
  }

  if (!authUser) {
    return (
      <EntryLayout
        showFeatures
        title="Track your net worth"
        description="Own the whole picture."
      >
        <Button onClick={handleGoogleSignIn} disabled={signInBusy || demoBusy} aria-busy={signInBusy}>
          {signInBusy ? "Signing in…" : "Continue with Google"}
        </Button>
        {onEnterDemo && (
          <Button variant="tonal" onClick={onEnterDemo} disabled={signInBusy || demoBusy} aria-busy={demoBusy}>
            {demoBusy ? "Loading demo…" : "Try interactive demo"}
          </Button>
        )}
        {onEnterDemo && (
          <span className="wt-caption">
            Explore full sample data saved only in this browser. No sign-in required.
          </span>
        )}
        {authError && <EntryError>{authError}</EntryError>}
      </EntryLayout>
    );
  }

  if (!cloudHydrated) {
    if (cloudLoading) return (
      <EntryLayout loading title="Opening your tracker" description="Loading your saved records…">
        <div aria-hidden="true" className="wt-entry-skeletons">
          <div className="wt-skeleton-block" style={{ blockSize: 56 }} />
          <div className="wt-entry-skeleton-row">
            <div className="wt-skeleton-block" style={{ blockSize: 48 }} />
            <div className="wt-skeleton-block" style={{ blockSize: 48 }} />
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
    <EntryLayout
      title="Welcome to WealthTracker"
      description="Start with what you have today."
      headerAction={<Button variant="text" onClick={handleSignOut}>Sign out</Button>}
    >
      <div className="wt-entry-mini-bento">
        <div className="wt-entry-row" data-wide="true"><Icon name="wealth" />Add your assets and debts</div>
        <div className="wt-entry-row"><Icon name="money" />Record income and expenses</div>
        <div className="wt-entry-row"><Icon name="plan" />Set a savings goal</div>
      </div>
      {authError && <EntryError>{authError}</EntryError>}
      <Button onClick={onStart}>Get started</Button>
    </EntryLayout>
  );
}
