import { StateNotice } from "../shared/StateNotice";

const PRESETS = {
  sync_conflict: {
    tone: "warning",
    icon: "sync",
    title: "Another device updated your records",
    message: "Your edits are still here. Reload to compare the latest values before saving again.",
  },
  save_unconfirmed: {
    tone: "error",
    icon: "warning",
    title: "Save could not be confirmed",
    message: "Your entries were kept. Check your connection and retry the same change to avoid duplicates.",
  },
  read_failed: {
    tone: "error",
    icon: "error",
    title: "Could not read saved records",
    message: "Default values were not written. Retry when your connection is back.",
  },
  capacity_exceeded: {
    tone: "error",
    icon: "warning",
    title: "Storage limit reached",
    message: "Select fewer records or remove unused import history before trying again.",
  },
  permission_denied: {
    tone: "error",
    icon: "lock",
    title: "Access denied",
    message: "Check that you are signed into the correct account before retrying.",
  },
  offline: {
    tone: "offline",
    icon: "offline",
    title: "You are offline",
    message: "Saved information stays visible. Changes will pause until you reconnect.",
  },
  recovered: {
    tone: "success",
    icon: "verified",
    title: "Recovered successfully",
    message: "Your records are synchronized and ready.",
  },
};

export function RecoveryStatusBanner({
  kind = "save_unconfirmed",
  title,
  message,
  onRetry,
  retryLabel = "Retry",
  onReload,
  reloadLabel = "Reload latest",
  disabled = false,
}) {
  const preset = PRESETS[kind] || PRESETS.save_unconfirmed;
  return (
    <StateNotice
      tone={preset.tone}
      icon={preset.icon}
      title={title || preset.title}
      message={message || preset.message}
      actionLabel={onRetry ? retryLabel : onReload ? reloadLabel : undefined}
      onAction={onRetry || onReload}
      secondaryActionLabel={onRetry && onReload ? reloadLabel : undefined}
      onSecondaryAction={onRetry ? onReload : undefined}
      disabled={disabled}
    />
  );
}

export default RecoveryStatusBanner;
