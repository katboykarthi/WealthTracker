import { useRef, useState } from "react";
import { Button, FileInput, TextField } from "../../design-system/components/Controls";
import { RecoveryStatusBanner } from "../../workflow-ui/pricing-recovery/RecoveryStatusBanner";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Modal } from "../../design-system/components/Modal";
import { compareBackup, fileLimit } from "./archive";
import { reviewRestore } from "./restore";

function BackupDialog({ prepared, close }) {
  const [confirmed, setConfirmed] = useState(false);
  const [report, setReport] = useState(null);
  const [plan, setPlan] = useState(null);
  const [downloaded, setDownloaded] = useState(false);
  const [recovery, setRecovery] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState("");
  const [error, setError] = useState("");
  const request = useRef(0);
  const picker = useRef(null);
  function download() {
    if (!confirmed) return;
    const url = URL.createObjectURL(prepared.file);
    const link = document.createElement("a");
    link.download = "wealthtracker-backup.json";
    link.href = url;
    link.click();
    setDownloaded(true);
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async function compare(file) {
    if (!file) return;
    const id = ++request.current;
    setPlan(null);
    setConfirmation("");
    setRecovery("");
    setReport(null);
    setError("");
    try {
      if (file.size > fileLimit) throw Error("File too large");
      const text = await file.text();
      const result = compareBackup(text, prepared);
      if (request.current !== id) return;
      setReport(result);
      if (!prepared.restore || result.same) return;
      try {
        const review = reviewRestore(text, prepared);
        if (Object.keys(review.patch).length) setPlan({ ...review, text });
        else setError("No supported financial records would change.");
      } catch {
        setError("Restore blocked. Check record IDs, amounts, dates, account links and unsupported fields in both copies.");
      }
    } catch {
      if (request.current === id) setError("Choose a WealthTracker v1 JSON backup for this account, up to 8 MiB.");
    }
  }
  async function verify(file) {
    const id = ++request.current;
    setRecovery("");
    setConfirmation("");
    try {
      if (!file || file.size > fileLimit) throw Error();
      const text = await file.text();
      if (text !== await prepared.file.text()) throw Error();
      if (id === request.current) {
        setRecovery(text);
        setError("");
      }
    } catch {
      if (id === request.current) setError("Reopen the unchanged JSON just downloaded from this review.");
    }
  }
  async function restore() {
    if (!confirmed || !recovery || busy || confirmation !== "RESTORE") return;
    setBusy(true);
    try {
      await prepared.restore({ file: plan.text, recovery, confirmation });
      setFinished("Saved and verified. Reload to view your restored records.");
    } catch (failure) {
      if (failure.code === "restore-verify") setFinished("Saved, but verification failed. Reload and compare before making further changes.");
      else {
        setError(failure.code === "restore-stale" ? "Cloud data changed. Close and prepare a fresh backup."
          : "Restore could not be confirmed. Check your connection and prepare a fresh backup before retrying.");
        setPlan(null);
      }
    } finally {
      setBusy(false);
    }
  }
  if (finished) return <Modal title="Restore result"><div className="wt-form">
    <span role="status">{finished}</span><Button onClick={() => window.location.reload()}>Reload tracker</Button>
  </div></Modal>;
  return (
    <Modal title="Profile backup" wide contentLabel="Backup details" onDismiss={busy ? undefined : close}>
      <div className="wt-form">
        <span>This file contains the cloud profile as of this review, including personal details, financial
          records, notes and import recovery copies. Device preferences and sign-in credentials are excluded.</span>
        <Checkbox checked={confirmed} onChange={setConfirmed}>
          I understand this file is unencrypted and will store it privately.
        </Checkbox>
        <Button disabled={!confirmed} onClick={download}>Download JSON</Button>
        <strong>Check a backup</strong>
        <span className="wt-caption">Compare locally. Saving changes requires a separate review and confirmation.</span>
        <FileInput ref={picker} hidden disabled={busy} accept=".json,application/json" aria-label="Backup file"
          onFiles={([file]) => compare(file)} />
        <Button variant="tonal" disabled={busy} onClick={() => picker.current.click()}>Compare JSON</Button>
        {error && <RecoveryStatusBanner kind="read_failed" title="Review the backup" message={error} />}
        {report && <div role="status">
          <strong>{report.same ? "All profile fields match." : "The profiles differ. Check record details and settings."}</strong>
          <ul className="wt-delete-list">
            {report.rows.map(({ key, saved, current, same }) => (
              <li key={key}>{key} · {saved} in file · {current} in cloud · {same ? "same" : "changed"}</li>
            ))}
          </ul>
        </div>}
        {plan && <section className="wt-form">
          <h3>Review restore</h3>
          <span>Only the listed financial fields will be replaced. Your identity and other profile settings stay unchanged.</span>
          {plan.changes.map(row => <span key={row.key}>{row.key} · {row.added} added · {row.removed} removed · {row.updated} edited</span>)}
          {plan.patch.moneyPlan && <strong>Replace categories, limits, rules, skipped payments and planned contributions</strong>}
          {plan.patch.accountBook && <strong>Replace account history, budgets and recurring templates</strong>}
          {plan.patch.allocationTargets && <strong>Replace allocation targets</strong>}
          <span className="wt-caption">Recorded totals before → after, excluding transfers. No conversion or projections.</span>
          {plan.summary.map(item => <span key={item}>{item}</span>)}
          {plan.details.map((item, i) => <div className="wt-finance-preview" key={i}>
            <strong>{i ? "After" : "Before"} · {item.goals} linked goals · {item.events} account events</strong>
            {item.accounts.map(row => <span key={row}>{row}</span>)}
          </div>)}
          <span>Download the current JSON above and reopen it here to verify your recovery copy. Keep it to reverse this restore.</span>
          <FileInput aria-label="Verify recovery copy" style={{ maxInlineSize: "100%" }} accept=".json,application/json" disabled={busy || !downloaded || !confirmed}
            onFiles={([file]) => verify(file)} />
          {recovery && <TextField label="Recovery copy verified. Type RESTORE to replace the reviewed records"
            disabled={busy} value={confirmation} onChange={e => setConfirmation(e.target.value)} />}
          <Button disabled={busy || !confirmed || !recovery || confirmation !== "RESTORE"} onClick={restore}>
            {busy ? "Restoring…" : "Restore reviewed records"}
          </Button>
        </section>}
      </div>
    </Modal>
  );
}

export function BackupPanel({ prepare }) {
  const [prepared, setPrepared] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function open() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setPrepared(await prepare());
    } catch (failure) {
      setError(failure.code === "tracker-unsaved"
        ? "Save or discard open changes and resolve any sync alerts before preparing a backup."
        : "Couldn’t read or encode the whole cloud profile. No file was created.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="wt-finance-panel">
    <h2>Profile backup</h2>
    <span className="wt-caption">Review your saved cloud profile before downloading or comparing a JSON backup.</span>
    <Button variant="tonal" aria-disabled={busy} onClick={open}>{busy ? "Reading cloud profile…" : "Prepare backup"}</Button>
    {error && <RecoveryStatusBanner kind="read_failed" title="Backup unavailable" message={error} />}
    {prepared && <BackupDialog prepared={prepared} close={() => setPrepared(null)} />}
  </section>;
}
