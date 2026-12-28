import { loanMatches } from "../../features/wealth/loanExpenseReview";
import { cashKey } from "../../features/accounts/book";
import { useEffect, useMemo, useRef, useState } from "react";
import { ImportHistoryPanel } from "../../workflow-ui/imports/ImportHistoryPanel";
import { Button, ChoiceGroup, FileInput, SelectField } from "../../design-system/components/Controls";
import { EmptyState, FinancePage } from "../../design-system/components/Finance";
import { Modal } from "../../design-system/components/Modal";
import { Records } from "../../design-system/components/Records";
import { readBook } from "../../features/accounts/book";
import { activeStatementLinks, canReceive } from "../../features/imports/statementPosting";
import { importHistory } from "../../features/imports/history";
import HoldingsReview from "../../features/imports/HoldingsReview";
import BrokerReview from "../../features/imports/BrokerReview";
import { brokerTemplate, parseBrokerFile } from "../../features/imports/broker";
import HoldingsUndo from "../../features/imports/HoldingsUndo";
import TradeUndo from "../../features/imports/TradeUndo";
import StatementLinkReview from "../../features/imports/StatementLinkReview";
import StatementReview from "../../features/imports/StatementReview";
import { BackupPanel } from "../../features/backup/BackupPanel";
import { parseHdfcStatementFile } from "../../services/hdfcImportService";
import { parseAngelOneHoldingsFile } from "../../services/angelOneImportService";
import { readImportFile } from "../../services/importFile";
import { actionTemplate, parseActions } from "../../features/imports/actions";
import ActionReview from "../../features/imports/ActionReview";
import { detectReport } from "../../features/imports/reports";
import ReportMapping from "../../features/imports/ReportMapping";
import LedgerReview from "../../features/imports/LedgerReview";
import "./import.css";

function FilePicker({ busy, choose, bank }) {
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);
  return (
    <div className="wt-import-picker" data-dragging={dragging}
      onDragOver={event => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files); }}>
      <FileInput accept={bank ? ".csv,.tsv,.xls,.xlsx,.pdf" : ".csv,.tsv,.xls,.xlsx"} hidden ref={input} aria-label="Import file"
        onFiles={choose} disabled={busy} />
      <Button icon="upload" disabled={busy} onClick={() => input.current.click()}>Choose file</Button>
      <span className="wt-caption">Or drop a CSV, TSV, XLS or XLSX file{bank && " or a text-based PDF"} here · up to 10 MB</span>
    </div>
  );
}

function History({ matchedKeys, batches, incomes, expenses, onUndo, assets, goals, book, onImport, setStatus, busy }) {
  const [cards, setCards] = useState(false);
  const [linkBatch, setLinkBatch] = useState(null);
  const [undo, setUndo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const matched = undo?.kind === "statement" && expenses.some(row =>
    row.statement?.batchId === undo.id && matchedKeys.has(cashKey("expenses", row.id)));
  const links = useMemo(() => {
    if (undo?.kind !== "statement") return [];
    try { return activeStatementLinks({ accountBook: book, incomes, expenses }, undo.id); }
    catch { return null; }
  }, [book, incomes, expenses, undo]);
  const current = undo && batches.find(batch => batch.kind === "statement" && batch.id === undo.id);
  return (
    <section className="wt-finance-section">
      {batches.length > 0 && <Button variant="tonal" onClick={() => setCards(!cards)}>
        {cards ? "Show history table" : "Show history cards"}
      </Button>}
      {cards && batches.length > 0 ? <ImportHistoryPanel disabled={busy || saving}
        batches={batches.map(row => ({
          ...row, source: row, importedAtLabel: row.importedAt ? new Date(row.importedAt).toLocaleString() : "",
          canUndo: row.kind !== "holdings" || Boolean(row.hasRecovery),
        }))}
        onManageLinks={row => { setStatus(""); setLinkBatch(row.source); }}
        onRequestUndo={row => { setStatus(""); setProblem(""); setUndo(row.source); }} /> : <>
      <h2>Import history</h2>
      {batches.length ? <>
        <span className="wt-caption">Counts include remaining entries only. Each holding shows its latest import. Older imports may lack recovery data.</span>
        <Records rows={batches} label="Import history" rowKey={row => row.kind + "/" + row.id} columns={[
          { label: "Account", render: row => row.account },
          { label: "Import", render: row => row.kind === "statement" ? "Statement" : row.kind === "trades" ? "Stock trades" : "Holdings" },
          { label: "Imported", render: row => row.importedAt ? new Date(row.importedAt).toLocaleString() : "Date unavailable" },
          { label: "Records", numeric: true, render: row => row.count },
          { label: "Action", render: row => <div className="wt-form-actions">
            {row.kind === "statement" && <Button variant="tonal" disabled={busy}
              onClick={() => { setStatus(""); setLinkBatch(row); }}>Manage links</Button>}
            {row.kind !== "holdings" || row.hasRecovery ?
            <Button variant="tonal" disabled={busy} onClick={() => { setStatus(""); setProblem(""); setUndo(row); }}>
              {row.kind === "statement" ? "Undo" : "Review undo"}
            </Button> : "No undo"}
          </div> },
        ]} />
      </> : <EmptyState icon="history" title="No imports yet">Reviewed entries will appear here.</EmptyState>}
      </>}
      {linkBatch && <StatementLinkReview batch={linkBatch} incomes={incomes} expenses={expenses} book={book}
        onDismiss={() => setLinkBatch(null)} onConfirm={async (request, count) => {
          await onImport(request);
          setLinkBatch(null);
          setStatus((request.linkStatement.reverse ? "Reversed " : "Linked ") + count +
            (count === 1 ? " account posting." : " account postings."));
        }} />}
      {undo?.kind === "trades" && <TradeUndo batch={undo} assets={assets} goals={goals} book={book}
        close={() => setUndo(null)} confirm={async batch => {
          await onImport(batch);
          setUndo(null);
          setStatus("Stock import undone.");
        }} />}
      {undo?.kind === "holdings" && <HoldingsUndo batch={undo} assets={assets} goals={goals}
        onDismiss={() => setUndo(null)} onConfirm={async (batch, count) => {
          await onImport(batch);
          setUndo(null);
          setStatus("Undid " + count + (count === 1 ? " holding change." : " holding changes."));
        }} />}
      {undo?.kind === "statement" && <Modal title="Undo statement import?" onDismiss={saving ? undefined : () => setUndo(null)} actions={
        <>
          <Button variant="text" disabled={saving} onClick={() => setUndo(null)}>Cancel</Button>
          <Button variant="danger" disabled={saving || matched || !links || current !== undo} onClick={async () => {
            setSaving(true);
            try {
              if (links.length) await onImport({ undoStatement: undo.id, reviewedBook: book });
              else onUndo(undo.id);
              setUndo(null);
            } catch {
              setProblem("Undo was not confirmed. Check for archived accounts or changes on another device.");
            } finally { setSaving(false); }
          }}>Undo import</Button>
        </>
      }>
        {matched && <p role="alert">Remove loan payment matches in Liabilities before undoing this import.</p>}
        {!links && <p role="alert">Cannot verify account links.</p>}
        {links?.length > 0 && <p>This also reverses {links.length} active account postings today.</p>}
        {problem && <p role="alert">{problem}</p>}
        {current !== undo ? "These entries changed. Close and review the current batch." :
          "Remove all " + undo.count + " remaining entries from this " + undo.account +
          " import, including any you edited? Other batches and manual entries will stay unchanged."}
      </Modal>}
    </section>
  );
}

export default function ImportPage({ liabilities, initialAccountId, assets, goals, incomes, expenses, book, onImport, onUndoStatement, prepareBackup, onViewCash }) {
  const [kind, setKind] = useState(initialAccountId ? "money" : "wealth");
  const [targetId, setTargetId] = useState(initialAccountId || "");
  const target = useMemo(() => {
    if (!targetId) return null;
    try {
      const account = readBook(book).accounts.get(targetId);
      return canReceive(account) ? account : null;
    } catch { return null; }
  }, [book, targetId]);
  const [sources, setSources] = useState({ wealth: "broker", money: initialAccountId ? "mapped" : "bank" });
  const [mode, setMode] = useState("update");
  const [upload, setUpload] = useState(null);
  const [lastActions, setLastActions] = useState(null);
  const [undoActions, setUndoActions] = useState(false);
  const mapped = sources[kind] === "mapped";
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const request = useRef(0);
  useEffect(() => () => { request.current++; }, []);
  const wealth = kind === "wealth";
  const standard = sources[kind] === "standard";
  const trades = sources[kind] === "trades";
  const actions = sources[kind] === "actions";
  const batches = useMemo(() => importHistory(incomes, expenses, assets), [incomes, expenses, assets]);

  async function choose(files) {
    if (busy || !files.length) return;
    setStatus("");
    if (files.length !== 1) return setError("Choose one file at a time.");
    const file = files[0];
    const pdf = !wealth && /\.pdf$/i.test(file.name);
    if (pdf && file.size > 10 * 1024 * 1024) return setError("Choose a PDF up to 10 MB.");
    const id = ++request.current;
    setError("");
    setBusy(true);
    try {
      if (pdf) {
        const { readStatementPdf } = await import("../../features/imports/readStatementPdf");
        const rows = await readStatementPdf(file);
        if (id === request.current) setReview({ rows, wealth: false, standard: true });
        return;
      }
      if (actions) {
        const data = await readImportFile(file);
        if (id !== request.current) return;
        try {
          const rows = parseActions(data);
          if (rows.length) setReview({ actions: true, rows, wealth: true });
          else setError("No actions found in this file.");
        } catch (error) { setError(error.message); }
        return;
      }
      if (mapped) {
        const data = await readImportFile(file);
        if (id !== request.current) return;
        setUpload({ ...data, ...detectReport(data.rows, !wealth), bank: !wealth, type: file.name.split(".").pop().toUpperCase() });
        return;
      }
      const rows = trades ? await parseBrokerFile(file) : wealth
        ? await parseAngelOneHoldingsFile(file, standard)
        : await parseHdfcStatementFile(file);
      if (id !== request.current) return;
      if (rows.length) setReview({ rows, wealth, standard, mode, trades });
      else setError("No entries found in this file.");
    } catch (err) {
      if (pdf && id === request.current) {
        setError(err.code === "pdf-statement" ? err.message : err.name === "PasswordException"
          ? "Locked PDF. Use an unlocked export or a spreadsheet."
          : "Cannot read this PDF. Use a text-based INR statement or export CSV or Excel.");
      } else if (id === request.current) setError(err.code === "broker-header" ? err.message : err.name === "ChunkLoadError"
        ? "Spreadsheet tools unavailable. Reconnect and try again."
        : "Check the file type, size and headers." + (trades ? " Choose up to 2,000 trades."
          : wealth ? " Choose up to 2,000 holdings." : ""));
    } finally {
      if (id === request.current) setBusy(false);
    }
  }

  async function finish(batch, count) {
    await onImport(batch);
    if (review?.actions) setLastActions({ account: "Corporate actions", count, actions: batch });
    setReview(null);
    setTargetId("");
    const message = "Saved " + count + (count === 1 ? " record." : " records.");
    setStatus(batch.incomeEntries && onViewCash
      ? { message, income: batch.incomeEntries.length, expenses: batch.expenseEntries.length }
      : message);
  }

  return (
    <FinancePage title="Import">
      <div className="wt-import-options">
        <Button variant={wealth ? "filled" : "tonal"} aria-pressed={wealth} disabled={busy} icon="wallet"
          onClick={() => { setKind("wealth"); setTargetId(""); setError(""); }}>Assets</Button>
        <Button variant={wealth ? "tonal" : "filled"} aria-pressed={!wealth} disabled={busy} icon="money"
          onClick={() => { setKind("money"); setError(""); }}>Income &amp; Expenses</Button>
      </div>
      <section className="wt-finance-panel">
        <h2>{mapped ? (wealth ? "Angel One reports" : "Map bank statement") : actions ? "Corporate actions" : trades ? "Broker trades" : wealth ? "Holdings report" : "Bank statement"}</h2>
        <div className="wt-form-row">
          <SelectField label="Source" disabled={busy} value={sources[kind]} onChange={event => {
            setSources({ ...sources, [kind]: event.target.value });
            setError("");
          }}>
            {wealth ? <option value="broker">Angel One</option> : <option value="bank">HDFC Bank</option>}
            {wealth && <option value="trades">Stock trades</option>}
            {wealth && <option value="actions">Corporate actions</option>}
            <option value="mapped">{wealth ? "Angel One reports" : "Map bank statement"}</option>
            <option value="standard">Standard import</option>
          </SelectField>
          {wealth && !trades && !mapped && !actions && <ChoiceGroup label="Import mode" value={mode} disabled={busy} onChange={setMode}
            options={[{ id: "update", label: "Update matches" }, { id: "append", label: "Append" }]} />}
        </div>
        <span className="wt-caption">
          {mapped ? (wealth ? "Map an INR equity trade book, update a holdings snapshot or inspect a cash ledger. Use one brokerage account per file."
            : "Map INR statement columns and review the date format and debit convention before selecting entries.")
            : actions ? "Match existing INR or USD stocks by name, symbol or listing. Use YYYY-MM-DD, Split or Bonus, and counts per original shares. Repeat the current market price for each action. Leave Net Cash blank to retain fractions."
            : trades ? "Use Trade ID, Date, Stock, Currency, Side, Shares, Price and Fees. Use one account per file and one unique ID per execution."
            : wealth
            ? mode === "update"
              ? "Review matches by ISIN or name before updating. Ambiguous matches are blocked."
              : "Add separate holdings. Existing holdings stay unchanged."
            : "Review income, expenses, possible duplicates and transfers before adding entries."}
        </span>
        {actions && <a className="wt-button" data-variant="tonal" download="wealthtracker-actions.csv"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(actionTemplate)}>Download actions template</a>}
        {trades && <span className="wt-caption">Use YYYY-MM-DD, INR or USD, Buy or Sell (B or S) and 0 for no fees.
          Trades run in date order and then file order on the same day. Existing holdings match by name or symbol.</span>}
        {trades && <a className="wt-button" data-variant="tonal" download="wealthtracker-stock-trades.csv"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(brokerTemplate)}>Download CSV template</a>}
        {standard && <span className="wt-caption">{wealth
          ? "Use Name and Value in INR. Optional columns include Type, ISIN, Quantity and Avg Price. Missing types go to Other."
          : "Use Date, Narration and Amount in INR. Enter expenses as negative amounts. Use YYYY-MM-DD dates."}</span>}
        {!wealth && targetId && <div className="wt-finance-preview">
          {target ? <div>Destination <strong>{target.name} · {target.group || target.type} · INR</strong></div>
            : <span role="alert">The selected account is unavailable. Choose another in review.</span>}
          <Button variant="text" disabled={busy} onClick={() => setTargetId("")}>Clear destination</Button>
        </div>}
        {!wealth && <span className="wt-caption">PDFs use fixed columns and day-first or ISO dates. Each page needs a text table with headings. Use CSV or Excel for manual mapping.</span>}
        <FilePicker busy={busy} choose={choose} bank={!wealth} />
        <span className="wt-caption">The file stays on this device. Selected entries and account nicknames sync with your tracker.</span>
        {(busy || status) && <div role="status">{busy ? "Reading file…" : status.message ?? status}</div>}
        {!busy && status.message && <div className="wt-form-actions">
          {status.income > 0 && <Button variant="tonal" onClick={() => onViewCash("income")}>View income</Button>}
          {status.expenses > 0 && <Button variant="tonal" onClick={() => onViewCash("expenses")}>View expenses</Button>}
        </div>}
        {lastActions && <Button variant="tonal" disabled={busy} onClick={() => setUndoActions(true)}>Review undo of latest actions</Button>}
        {error && <div role="alert">{error}</div>}
      </section>
      <History matchedKeys={loanMatches({ liabilities, expenses })} batches={batches} incomes={incomes} expenses={expenses} onUndo={onUndoStatement} assets={assets} goals={goals} book={book}
        busy={busy} onImport={onImport} setStatus={setStatus} />
      {prepareBackup && <BackupPanel prepare={prepareBackup} />}
      {undoActions && <TradeUndo batch={lastActions} assets={assets} goals={goals} book={book}
        close={() => setUndoActions(false)} confirm={async batch => {
          await onImport(batch);
          setUndoActions(false);
          setLastActions(null);
          setStatus("Corporate actions undone.");
        }} />}
      {upload && <ReportMapping file={upload} onDismiss={() => setUpload(null)}
        onReview={next => { setUpload(null); setReview(next); }} />}
      {review?.ledger && <LedgerReview rows={review.rows} onDismiss={() => setReview(null)} />}
      {review?.trades && <BrokerReview rows={review.rows} assets={assets} book={book} onDismiss={() => setReview(null)} onConfirm={finish} />}
      {review?.actions && <ActionReview rows={review.rows} assets={assets} book={book} onDismiss={() => setReview(null)} onConfirm={finish} />}
      {review?.wealth && !review.ledger && !review.trades && !review.actions && <HoldingsReview rows={review.rows} mode={review.mode} standard={review.standard}
        assets={assets} onDismiss={() => setReview(null)}
        onConfirm={finish} />}
      {review && !review.wealth && <StatementReview initialAccountId={targetId} book={book} rows={review.rows} standard={review.standard}
        incomes={incomes} expenses={expenses} onDismiss={() => setReview(null)}
        onConfirm={finish} />}
    </FinancePage>
  );
}
