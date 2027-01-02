import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, ChoiceGroup, SelectField, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { StateNotice } from "../../workflow-ui/shared/StateNotice";
import { StateView } from "../../workflow-ui/shared/StateView";
import { StatusPill } from "../../workflow-ui/shared/StatusPill";
import { formatMinorExact, mapGmailError, minorToExactInput } from "./gmailClient";

const STATUS_META = {
  pending: { label: "Pending review", icon: "pending", tone: "info" },
  approved: { label: "Approved", icon: "checkCircle", tone: "success" },
  rejected: { label: "Rejected", icon: "cancel", tone: "neutral" },
  duplicate_resolved: { label: "Skipped duplicate", icon: "compare", tone: "neutral" },
};

const TREATMENT_LABELS = {
  standard: "Standard",
  transfer: "Transfer (card bill)",
  refund: "Refund / reversal",
};

function candidateKindBadge(row) {
  if (row.sourceKind === "card_payment" || row.treatment === "transfer") {
    return { label: "Transfer", icon: "compare", tone: "info" };
  }
  if (row.sourceKind === "refund" || row.treatment === "refund") {
    return { label: "Refund", icon: "undo", tone: "success" };
  }
  return row.direction === "credit"
    ? { label: "Credit", icon: "income", tone: "success" }
    : { label: "Debit", icon: "expense", tone: "warning" };
}

function EditApproveModal({ candidate, categories, busy, error, onDismiss, onSave }) {
  const [merchant, setMerchant] = useState(candidate.merchant || "");
  const [amount, setAmount] = useState(minorToExactInput(candidate.amountMinor, candidate.scale ?? 2));
  const [date, setDate] = useState(candidate.date || "");
  const [treatment, setTreatment] = useState(candidate.treatment || "standard");
  const [categoryId, setCategoryId] = useState(candidate.suggestedCategoryId || "");

  const categoryKind = candidate.direction === "credit" && treatment !== "refund" ? "income" : "expense";
  const compatibleCategories = useMemo(
    () => categories.filter(cat => cat.kind === categoryKind),
    [categories, categoryKind]
  );

  function submit(event) {
    event.preventDefault();
    onSave({
      merchant,
      amount,
      currency: candidate.currency,
      date,
      treatment,
      categoryId: treatment === "transfer" ? null : (categoryId || null),
    });
  }

  return (
    <Modal
      title="Edit and approve alert"
      onDismiss={busy ? undefined : onDismiss}
      actions={
        <div className="wt-gmail-actions">
          <Button variant="text" onClick={onDismiss} disabled={busy}>Cancel</Button>
          <Button type="submit" form="gmail-edit-approve-form" icon="check" loading={busy} disabled={busy}>
            Approve to ledger
          </Button>
        </div>
      }
    >
      <form id="gmail-edit-approve-form" className="wt-form" onSubmit={submit}>
        {error && <StateNotice tone="error" message={error} />}
        <TextField label="Merchant / description" value={merchant} onChange={e => setMerchant(e.target.value)} required />
        <div className="wt-gmail-edit-row">
          <TextField
            label={`Amount (${candidate.currency})`}
            value={amount}
            onChange={e => setAmount(e.target.value)}
            inputMode="decimal"
            required
          />
          <TextField label="Date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
        </div>
        <SelectField label="Include in reports as" value={treatment} onChange={e => setTreatment(e.target.value)}>
          <option value="standard">Standard {candidate.direction === "credit" ? "income" : "expense"}</option>
          <option value="transfer">Transfer (excluded from totals)</option>
          {candidate.direction === "credit" && <option value="refund">Refund / reversal (reduces spending)</option>}
        </SelectField>
        {treatment !== "transfer" && (
          <SelectField label="Category" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
            <option value="">Uncategorized</option>
            {compatibleCategories.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </SelectField>
        )}
        <span className="wt-caption">
          Source: <strong>{candidate.accountLabel} · {candidate.accountHint}</strong> · Tagged as <code>source: gmail</code> (excluded from AI assistant).
        </span>
      </form>
    </Modal>
  );
}

export default function GmailReviewPanel({ client, offline = false, onChanged }) {
  const [state, setState] = useState("loading");
  const [filter, setFilter] = useState("pending");
  const [candidates, setCandidates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [editing, setEditing] = useState(null);
  const [editError, setEditError] = useState("");

  const load = useCallback(async () => {
    if (!client) return;
    setState("loading");
    setError("");
    try {
      const data = await client.listCandidates();
      setCandidates(Array.isArray(data?.candidates) ? data.candidates : []);
      setCategories(Array.isArray(data?.categories) ? data.categories : []);
      setState("ready");
    } catch (err) {
      setError(mapGmailError(err?.code));
      setState("error");
    }
  }, [client]);

  useEffect(() => {
    if (!offline) load();
  }, [offline, load]);

  const counts = useMemo(() => ({
    pending: candidates.filter(c => c.status === "pending").length,
    duplicates: candidates.filter(c => c.status === "pending" && c.possibleDuplicateOf?.length > 0).length,
    reviewed: candidates.filter(c => c.status !== "pending").length,
  }), [candidates]);

  const visible = useMemo(() => {
    if (filter === "duplicates") return candidates.filter(c => c.status === "pending" && c.possibleDuplicateOf?.length > 0);
    if (filter === "reviewed") return candidates.filter(c => c.status !== "pending");
    return candidates.filter(c => c.status === "pending");
  }, [candidates, filter]);

  async function runAction(id, fn, successMessage) {
    if (!client || busyId || offline) return;
    setBusyId(id);
    setError("");
    setEditError("");
    try {
      await fn();
      setEditing(null);
      setBanner({ tone: "success", message: successMessage });
      await load();
      onChanged?.();
    } catch (err) {
      const msg = mapGmailError(err?.code);
      if (editing) setEditError(msg);
      else setError(msg);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="wt-gmail-review" aria-label="Review Gmail alerts">
      <div className="wt-gmail-header">
        <div className="wt-gmail-title-group">
          <h3>Alert review</h3>
          <span className="wt-caption">
            Only DKIM + DMARC verified emails from allowlisted HDFC and ICICI senders appear here. Nothing enters your ledger until you approve it.
          </span>
        </div>
        <Button variant="tonal" icon="refresh" onClick={load} disabled={offline || Boolean(busyId)}>
          Refresh alerts
        </Button>
      </div>

      <ChoiceGroup
        variant="tonal"
        label="Filter alerts"
        value={filter}
        onChange={setFilter}
        options={[
          { id: "pending", label: `Pending (${counts.pending})` },
          { id: "duplicates", label: `Duplicates (${counts.duplicates})` },
          { id: "reviewed", label: `Reviewed (${counts.reviewed})` },
        ]}
      />

      {banner && <StateNotice tone={banner.tone} message={banner.message} />}
      {error && <StateNotice tone="error" title="Review action failed" message={error} />}

      <StateView
        state={state === "ready" && visible.length === 0 ? "empty" : state}
        loadingLabel="Loading parsed alerts…"
        errorTitle="Alerts unavailable"
        errorMessage={error}
        onRetry={load}
        offline={offline}
        emptyIcon="checkCircle"
        emptyTitle={filter === "duplicates" ? "No duplicate alerts flagged" : filter === "reviewed" ? "No reviewed alerts yet" : "No alerts pending review"}
        emptyMessage={filter === "pending" ? "Sync Gmail to scan new HDFC Bank, HDFC RuPay CC, Millennia, or Amazon ICICI alerts." : "Switch filters to inspect other alerts."}
      >
        <ul className="wt-gmail-review-list" aria-label="Parsed Gmail alerts">
          {visible.map(row => {
            const kindBadge = candidateKindBadge(row);
            const statusBadge = STATUS_META[row.status] || STATUS_META.pending;
            const locked = offline || Boolean(busyId);
            const isPending = row.status === "pending";
            return (
              <li key={row.id} className="wt-gmail-review-card">
                <div className="wt-gmail-history-top">
                  <div className="wt-gmail-title-group">
                    <strong>{row.merchant}</strong>
                    <span className="wt-caption">
                      {[row.accountLabel, row.accountHint, row.date, row.reference ? `Ref ${row.reference}` : null].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  <strong className="money wt-gmail-amount">
                    {formatMinorExact(row.amountMinor, row.currency, row.scale ?? 2)}
                  </strong>
                </div>

                <div className="wt-gmail-pills">
                  <StatusPill label={kindBadge.label} icon={kindBadge.icon} tone={kindBadge.tone} />
                  {row.dkimPass && row.dmarcPass && <StatusPill label="DKIM & DMARC pass" icon="verified" tone="success" />}
                  {row.suggestedCategoryLabel && (
                    <StatusPill label={row.suggestedCategoryLabel} icon="category" tone="neutral" />
                  )}
                  {!isPending && <StatusPill label={statusBadge.label} icon={statusBadge.icon} tone={statusBadge.tone} />}
                </div>

                {row.possibleDuplicateOf?.length > 0 && isPending && (
                  <StateNotice
                    tone="warning"
                    icon="compare"
                    title="Possible duplicate detected"
                    message={`Matches ${row.possibleDuplicateOf[0].targetKind === "ledger" ? "an existing ledger entry" : "another pending alert"} (${row.possibleDuplicateOf[0].reasons.join(", ")}). Decide whether to skip or approve separately.`}
                  />
                )}

                {row.linkedOriginal && row.treatment === "refund" && (
                  <StateNotice
                    tone="info"
                    icon="link"
                    title="Linked to original debit"
                    message={`This refund/reversal links to ${row.linkedOriginal.targetKind === "ledger" ? "ledger entry" : "alert"} ${row.linkedOriginal.targetId}.`}
                  />
                )}

                {row.treatment !== "standard" && (
                  <span className="wt-caption">Report treatment: <strong>{TREATMENT_LABELS[row.treatment] || row.treatment}</strong></span>
                )}

                {isPending && (
                  <div className="wt-gmail-actions">
                    <Button
                      icon="check"
                      loading={busyId === row.id}
                      disabled={locked}
                      onClick={() => runAction(row.id, () => client.approveCandidate(row.id, {}), "Approved to ledger.")}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="tonal"
                      icon="edit"
                      disabled={locked}
                      onClick={() => { setEditError(""); setEditing(row); }}
                    >
                      Edit
                    </Button>
                    {row.possibleDuplicateOf?.length > 0 && (
                      <Button
                        variant="tonal"
                        icon="compare"
                        disabled={locked}
                        onClick={() => runAction(row.id, () => client.resolveDuplicate(row.id), "Marked as duplicate and skipped.")}
                      >
                        Skip duplicate
                      </Button>
                    )}
                    <Button
                      variant="text"
                      icon="cancel"
                      disabled={locked}
                      onClick={() => runAction(row.id, () => client.rejectCandidate(row.id), "Alert rejected.")}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </StateView>

      {editing && (
        <EditApproveModal
          candidate={editing}
          categories={categories}
          busy={busyId === editing.id}
          error={editError}
          onDismiss={() => setEditing(null)}
          onSave={edits => runAction(editing.id, () => client.approveCandidate(editing.id, edits), "Edited alert approved to ledger.")}
        />
      )}
    </div>
  );
}
