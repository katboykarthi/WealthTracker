import { useCallback, useEffect, useMemo, useState } from "react";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Button, ChoiceGroup, SelectField, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { useOffline } from "../../hooks/useOffline";
import { clearCachedTracker } from "../../services/database/readCache";
import { StateNotice } from "../../workflow-ui/shared/StateNotice";
import { StateView } from "../../workflow-ui/shared/StateView";
import { StatusPill } from "../../workflow-ui/shared/StatusPill";
import GmailReviewPanel from "./GmailReviewPanel";
import {
  GMAIL_SCHEDULE_OPTIONS,
  createGmailClient,
  mapGmailError,
  readGmailEndpoint,
  saveGmailEndpoint,
  validateGmailEndpoint,
} from "./gmailClient";
import "./gmail.css";

const STATUS_BADGE = {
  connected: { label: "Connected", icon: "verified", tone: "success" },
  needs_reconnect: { label: "Needs reconnect", icon: "warning", tone: "warning" },
  error: { label: "Sync error", icon: "error", tone: "error" },
  disconnected: { label: "Not connected", icon: "unlink", tone: "neutral" },
};

const MODE_LABELS = {
  initial: "Initial 90-day scan",
  incremental: "Incremental sync",
  history_expired_rescan: "History expired · rescan",
  manual: "Manual sync",
};

const RUN_BADGE = {
  succeeded: { label: "Succeeded", icon: "checkCircle", tone: "success" },
  partial: { label: "Partial", icon: "warning", tone: "warning" },
  failed: { label: "Failed", icon: "error", tone: "error" },
  running: { label: "Running", icon: "pending", tone: "info" },
};

function formatTime(iso) {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function readOAuthBanner() {
  try {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("gmail");
    if (!result) return null;
    const code = params.get("code") || "";
    params.delete("gmail");
    params.delete("code");
    const next = params.toString();
    const cleanUrl = window.location.pathname + (next ? `?${next}` : "") + window.location.hash;
    window.history.replaceState(null, "", cleanUrl);
    if (result === "connected") return { tone: "success", message: "Gmail connected (read-only). Run your first 90-day sync when ready." };
    if (result === "cancelled") return { tone: "info", message: "Gmail connection was cancelled. No access was granted." };
    return { tone: "error", message: mapGmailError(code) };
  } catch {
    return null;
  }
}

export default function GmailConnectionPanel({
  isDemo = false,
  authUser = null,
  getIdToken,
  onAfterDisconnect,
  clientFactory = createGmailClient,
}) {
  const offline = useOffline();
  const [endpoint, setEndpoint] = useState(() => (isDemo ? "" : readGmailEndpoint()));
  const [endpointDraft, setEndpointDraft] = useState(() => (isDemo ? "" : readGmailEndpoint()));
  const [endpointError, setEndpointError] = useState("");
  const [state, setState] = useState("idle");
  const [busyAction, setBusyAction] = useState("");
  const [error, setError] = useState("");
  const [banner, setBanner] = useState(() => (isDemo ? null : readOAuthBanner()));
  const [connection, setConnection] = useState(null);
  const [scheduleDraft, setScheduleDraft] = useState("0");
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [disconnectConfirmed, setDisconnectConfirmed] = useState(false);
  const [view, setView] = useState("connection");

  const client = useMemo(() => {
    if (isDemo || !endpoint || !authUser) return null;
    const tokenProvider = getIdToken || (() => authUser.getIdToken());
    try {
      return clientFactory({ baseUrl: endpoint, getIdToken: tokenProvider });
    } catch {
      return null;
    }
  }, [isDemo, endpoint, authUser, getIdToken, clientFactory]);

  const applyStatus = useCallback(data => {
    setConnection(data);
    if (data?.schedule?.enabled && data.schedule.frequencyMinutes) {
      setScheduleDraft(String(data.schedule.frequencyMinutes));
    } else {
      setScheduleDraft("0");
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    if (!client) return;
    setState("loading");
    setError("");
    try {
      const data = await client.getStatus();
      applyStatus(data);
      setState("ready");
    } catch (err) {
      setError(mapGmailError(err?.code));
      setState("error");
    }
  }, [client, applyStatus]);

  useEffect(() => {
    if (client && !offline) refreshStatus();
  }, [client, offline, refreshStatus]);

  function handleSaveEndpoint(event) {
    event.preventDefault();
    const cleaned = validateGmailEndpoint(endpointDraft);
    if (cleaned === null) {
      setEndpointError("Enter an https:// server URL (or http://localhost:<port> for local testing).");
      return;
    }
    setEndpointError("");
    saveGmailEndpoint(cleaned);
    setEndpoint(cleaned);
    setEndpointDraft(cleaned);
    setConnection(null);
    setError("");
    setState(cleaned ? "idle" : "idle");
  }

  async function handleConnect() {
    if (!client || busyAction || offline) return;
    setBusyAction("connect");
    setError("");
    try {
      const { url } = await client.startOAuth();
      if (!url || !url.startsWith("https://accounts.google.com/")) {
        throw Object.assign(new Error("Invalid OAuth URL."), { code: "oauth_failed" });
      }
      window.location.assign(url);
    } catch (err) {
      setError(mapGmailError(err?.code));
      setBusyAction("");
    }
  }

  async function handleSyncNow() {
    if (!client || busyAction || offline) return;
    setBusyAction("sync");
    setError("");
    setBanner(null);
    try {
      const result = await client.syncNow();
      setBanner({
        tone: result.status === "partial" ? "warning" : "success",
        message: `${MODE_LABELS[result.mode] || "Sync"} finished: ${result.messagesScanned} scanned, ${result.duplicatesSkipped} already seen.`,
      });
      await refreshStatus();
    } catch (err) {
      const message = mapGmailError(err?.code);
      setError(message);
      if (err?.code === "needs_reconnect") {
        await refreshStatus();
      }
    } finally {
      setBusyAction("");
    }
  }

  async function handleSaveSchedule(event) {
    event.preventDefault();
    if (!client || busyAction || offline) return;
    const mins = Number(scheduleDraft);
    const enabled = mins > 0;
    const frequencyMinutes = enabled ? mins : (connection?.schedule?.frequencyMinutes || 1440);
    setBusyAction("schedule");
    setError("");
    try {
      await client.updateSchedule({ enabled, frequencyMinutes });
      setBanner({
        tone: "success",
        message: enabled ? "Sync schedule updated." : "Automatic sync turned off.",
      });
      await refreshStatus();
    } catch (err) {
      setError(mapGmailError(err?.code));
    } finally {
      setBusyAction("");
    }
  }

  async function handleConfirmDisconnect() {
    if (!client || !disconnectConfirmed || busyAction || offline) return;
    setBusyAction("disconnect");
    setError("");
    try {
      const result = await client.disconnect();
      clearCachedTracker(authUser?.uid);
      setDisconnectOpen(false);
      setDisconnectConfirmed(false);
      setBanner({
        tone: "success",
        message: `Gmail disconnected. Removed ${result.purgedLedgerRows || 0} approved Gmail-derived records and ${result.purgedDocs || 0} sync records.`,
      });
      await refreshStatus();
      onAfterDisconnect?.(result);
    } catch (err) {
      setError(mapGmailError(err?.code));
    } finally {
      setBusyAction("");
    }
  }

  if (isDemo) {
    return (
      <section className="wt-finance-panel wt-gmail-panel" aria-label="Gmail import">
        <h2>Gmail import</h2>
        <StateNotice
          tone="info"
          icon="shield"
          title="Unavailable in Demo Mode"
          message="Demo Mode is completely isolated from Google APIs and cloud storage. Sign in with your Google account to connect Gmail (read-only)."
        />
      </section>
    );
  }

  const connStatus = connection?.status || "disconnected";
  const badge = STATUS_BADGE[connStatus] || STATUS_BADGE.disconnected;
  const isConnected = connStatus === "connected" || connStatus === "error";
  const needsReconnect = connStatus === "needs_reconnect";
  const syncHistory = Array.isArray(connection?.syncHistory) ? connection.syncHistory : [];

  return (
    <section className="wt-finance-panel wt-gmail-panel" aria-label="Gmail import">
      <div className="wt-gmail-header">
        <div className="wt-gmail-title-group">
          <h2>Gmail import (read-only)</h2>
          <span className="wt-caption">
            Requests only <code>gmail.readonly</code> for your single allowlisted Gmail account. Emails are treated as untrusted data, never sent to AI, and raw bodies are not stored.
          </span>
        </div>
        {client && <StatusPill label={badge.label} icon={badge.icon} tone={badge.tone} />}
      </div>

      {banner && <StateNotice tone={banner.tone} message={banner.message} />}
      {offline && <StateNotice tone="offline" title="Offline" message="Reconnect before managing Gmail sync." />}
      {error && <StateNotice tone="error" title="Gmail sync issue" message={error} />}

      <form className="wt-gmail-endpoint-form" onSubmit={handleSaveEndpoint}>
        <TextField
          label="Sync server URL"
          type="url"
          value={endpointDraft}
          onChange={e => setEndpointDraft(e.target.value)}
          placeholder="https://your-gmail-sync-host.example"
          error={endpointError}
          hint="Stores only your server origin locally — no tokens or secrets are kept in the browser."
        />
        <Button type="submit" variant="tonal" disabled={Boolean(busyAction)}>Save URL</Button>
      </form>

      {client && (
        <ChoiceGroup
          variant="tonal"
          label="Gmail section"
          value={view}
          onChange={setView}
          options={[
            { id: "connection", label: "Connection & sync" },
            { id: "review", label: "Review alerts" },
          ]}
        />
      )}

      {client && view === "review" ? (
        <GmailReviewPanel client={client} offline={offline} onChanged={refreshStatus} />
      ) : client && (
        <StateView
          state={state === "idle" ? "loading" : state}
          loadingLabel="Checking Gmail connection…"
          errorTitle="Connection status unavailable"
          errorMessage={error}
          onRetry={refreshStatus}
          offline={offline}
        >
          {needsReconnect && (
            <StateNotice
              tone="warning"
              icon="warning"
              title="Reconnect required"
              message="Your Gmail authorization expired or was revoked. Reconnect to resume syncing without losing existing settings."
            />
          )}

          {connStatus === "error" && connection?.lastErrorCode && (
            <StateNotice
              tone="error"
              icon="error"
              title="Last sync failed"
              message={mapGmailError(connection.lastErrorCode)}
            />
          )}

          <div className="wt-gmail-meta">
            <div className="wt-gmail-meta-item">
              <span className="wt-caption">Initial scan window</span>
              <strong className="money">{connection?.initialBackfillDays || 90} days</strong>
            </div>
            <div className="wt-gmail-meta-item">
              <span className="wt-caption">Last sync attempt</span>
              <strong>{formatTime(connection?.lastSyncAt)}</strong>
            </div>
            <div className="wt-gmail-meta-item">
              <span className="wt-caption">Last successful sync</span>
              <strong>{formatTime(connection?.lastSuccessAt)}</strong>
            </div>
            <div className="wt-gmail-meta-item">
              <span className="wt-caption">Next scheduled sync</span>
              <strong>{connection?.schedule?.enabled ? formatTime(connection.schedule.nextRunAt) : "Manual only"}</strong>
            </div>
          </div>

          <div className="wt-gmail-actions">
            {connStatus === "disconnected" && (
              <Button icon="link" onClick={handleConnect} loading={busyAction === "connect"} disabled={offline || Boolean(busyAction)}>
                Connect Gmail
              </Button>
            )}
            {needsReconnect && (
              <Button icon="refresh" onClick={handleConnect} loading={busyAction === "connect"} disabled={offline || Boolean(busyAction)}>
                Reconnect Gmail
              </Button>
            )}
            {isConnected && (
              <Button icon="sync" onClick={handleSyncNow} loading={busyAction === "sync"} disabled={offline || Boolean(busyAction)}>
                Sync now
              </Button>
            )}
            {(isConnected || needsReconnect) && (
              <Button variant="tonal" icon="refresh" onClick={refreshStatus} disabled={offline || Boolean(busyAction)}>
                Refresh status
              </Button>
            )}
            {(isConnected || needsReconnect) && (
              <Button variant="text" icon="unlink" onClick={() => { setDisconnectConfirmed(false); setDisconnectOpen(true); }} disabled={offline || Boolean(busyAction)}>
                Disconnect
              </Button>
            )}
          </div>

          {(isConnected || needsReconnect) && (
            <form className="wt-gmail-schedule-form" onSubmit={handleSaveSchedule}>
              <SelectField
                label="Automatic sync frequency"
                value={scheduleDraft}
                onChange={e => setScheduleDraft(e.target.value)}
                disabled={offline || Boolean(busyAction)}
              >
                {GMAIL_SCHEDULE_OPTIONS.map(opt => (
                  <option key={opt.value} value={String(opt.value)}>{opt.label}</option>
                ))}
              </SelectField>
              <Button type="submit" variant="tonal" loading={busyAction === "schedule"} disabled={offline || Boolean(busyAction)}>
                Save schedule
              </Button>
            </form>
          )}

          <div className="wt-gmail-title-group">
            <h3>Sync history</h3>
            {syncHistory.length === 0 ? (
              <span className="wt-caption">No sync runs yet. Connect Gmail and click Sync now to run the initial 90-day scan.</span>
            ) : (
              <ul className="wt-gmail-history-list" aria-label="Gmail sync history">
                {syncHistory.map(run => {
                  const runBadge = RUN_BADGE[run.status] || RUN_BADGE.failed;
                  return (
                    <li key={run.id} className="wt-gmail-history-item">
                      <div className="wt-gmail-history-top">
                        <strong>{MODE_LABELS[run.mode] || run.mode || "Sync"}</strong>
                        <StatusPill label={runBadge.label} icon={runBadge.icon} tone={runBadge.tone} />
                      </div>
                      <span className="wt-caption">{formatTime(run.startedAt)}</span>
                      <span className="wt-caption wt-gmail-counts">
                        {run.messagesScanned || 0} scanned · {run.duplicatesSkipped || 0} already seen · {run.errorsCount || 0} errors
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </StateView>
      )}

      {disconnectOpen && (
        <Modal
          title="Disconnect Gmail?"
          onDismiss={busyAction === "disconnect" ? undefined : () => setDisconnectOpen(false)}
          actions={
            <div className="wt-gmail-actions">
              <Button variant="text" onClick={() => setDisconnectOpen(false)} disabled={busyAction === "disconnect"}>
                Cancel
              </Button>
              <Button
                variant="danger"
                icon="unlink"
                loading={busyAction === "disconnect"}
                disabled={!disconnectConfirmed || offline || Boolean(busyAction)}
                onClick={handleConfirmDisconnect}
              >
                Disconnect and delete
              </Button>
            </div>
          }
        >
          <div className="wt-form">
            <span>
              Disconnecting will revoke Google read-only access, delete encrypted tokens, remove sync history and staged items, and permanently delete every approved Gmail-derived transaction from WealthTracker.
            </span>
            <Checkbox checked={disconnectConfirmed} onChange={setDisconnectConfirmed} disabled={busyAction === "disconnect"}>
              I understand all tokens and Gmail-derived data (including approved transactions) will be deleted.
            </Checkbox>
          </div>
        </Modal>
      )}
    </section>
  );
}
