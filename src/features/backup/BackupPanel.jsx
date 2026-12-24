import { useRef, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Modal } from "../../design-system/components/Modal";
import { compareBackup, fileLimit } from "./archive";

function BackupDialog({ prepared, close }) {
  const [confirmed, setConfirmed] = useState(false);
  const [report, setReport] = useState(null);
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
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async function compare(file) {
    if (!file) return;
    const id = ++request.current;
    setReport(null);
    setError("");
    try {
      if (file.size > fileLimit) throw Error("File too large");
      const result = compareBackup(await file.text(), prepared);
      if (request.current === id) setReport(result);
    } catch {
      if (request.current === id) setError("Choose a WealthTracker v1 JSON backup for this account, up to 8 MiB.");
    }
  }
  return (
    <Modal title="Profile backup" wide contentLabel="Backup details" onDismiss={close}>
      <div className="wt-form">
        <span>This file contains the cloud profile as of this review, including personal details, financial
          records, notes and import recovery copies. Device preferences and sign-in credentials are excluded.</span>
        <Checkbox checked={confirmed} onChange={setConfirmed}>
          I understand this file is unencrypted and will store it privately.
        </Checkbox>
        <Button disabled={!confirmed} onClick={download}>Download JSON</Button>
        <strong>Check a backup</strong>
        <span className="wt-caption">Compare a file with this snapshot on your device. No upload or restore occurs.</span>
        <input ref={picker} hidden type="file" accept=".json,application/json" aria-label="Backup file"
          onChange={event => { compare(event.target.files[0]); event.target.value = ""; }} />
        <Button variant="tonal" onClick={() => picker.current.click()}>Compare JSON</Button>
        {error && <span role="alert" className="wt-loss">{error}</span>}
        {report && <div role="status">
          <strong>{report.same ? "All profile fields match." : "The profiles differ. Check record details and settings."}</strong>
          <ul className="wt-delete-list">
            {report.rows.map(({ key, saved, current, same }) => (
              <li key={key}>{key} · {saved} in file · {current} in cloud · {same ? "same" : "changed"}</li>
            ))}
          </ul>
        </div>}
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
    {error && <span className="wt-loss" role="alert">{error}</span>}
    {prepared && <BackupDialog prepared={prepared} close={() => setPrepared(null)} />}
  </section>;
}
