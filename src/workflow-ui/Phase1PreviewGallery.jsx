import { useState } from "react";
import ThemePicker from "../features/settings/appearance/ThemePicker";
import { Button } from "../design-system/components/Controls";
import {
  AccountDetailPanel,
  AccountEditorForm,
  AccountListPanel,
  AutoPriceConsentCard,
  BackupRestoreReviewPanel,
  BalanceAdjustmentDialog,
  BankStatementUploadPanel,
  BrokerImportReviewPanel,
  HoldingQuoteCard,
  ImportHistoryPanel,
  ImportRowReviewList,
  ImportUndoConfirmDialog,
  RecoveryStatusBanner,
  TransactionEntryForm,
  TransferActionConfirmDialog,
  TransferForm,
  TransferHistoryList,
} from "./index";
import {
  SYNTHETIC_ACCOUNTS,
  SYNTHETIC_BACKUP_COMPARISON,
  SYNTHETIC_BROKER_ROWS,
  SYNTHETIC_CATEGORIES,
  SYNTHETIC_CURRENCY_TOTALS,
  SYNTHETIC_HISTORY,
  SYNTHETIC_IMPORT_BATCHES,
  SYNTHETIC_IMPORT_ROWS,
  SYNTHETIC_RESTORE_PLAN,
  SYNTHETIC_TRANSFERS,
} from "./fixtures/phase1Fixtures";
import "./preview.css";

// Development/QA-only gallery using 100% synthetic data. No Firebase, math or network calls.
export default function Phase1PreviewGallery() {
  const [selectedAccountId, setSelectedAccountId] = useState("acc-everyday-inr");
  const [txDraft, setTxDraft] = useState({
    currency: "INR",
    amount: "1250.00",
    datePrecision: "day",
    paymentDate: "2026-12-26",
    month: "2026-12",
    name: "Corner Grocers",
    treatment: "standard",
    categoryId: "cat-groceries",
    accountId: "acc-everyday-inr",
    notes: "Synthetic weekly basket",
  });
  const [txMode, setTxMode] = useState("expense");
  const [showLegacyMonth, setShowLegacyMonth] = useState(false);
  const [accountDraft, setAccountDraft] = useState({
    name: "Reserve Checking",
    type: "current",
    group: "Northstar Bank",
    lastFour: "7741",
    currency: "INR",
    openingBalance: "25000.00",
    balanceDate: "2026-12-01",
    notes: "",
  });
  const [transferDraft, setTransferDraft] = useState({
    fromAccountId: "acc-everyday-inr",
    toAccountId: "acc-usd-broker",
    amount: "42500.00",
    date: "2026-12-26",
    receivedAmount: "500.00",
    exchangeRate: "0.011765",
    rateSource: "Bank confirmation",
    rateDate: "2026-12-26",
    note: "Monthly brokerage funding",
  });
  const [rows, setRows] = useState(SYNTHETIC_IMPORT_ROWS);
  const [brokerRows, setBrokerRows] = useState(SYNTHETIC_BROKER_ROWS);
  const [openDialog, setOpenDialog] = useState("");
  const [restoreConfirm, setRestoreConfirm] = useState("");
  const [privacyAck, setPrivacyAck] = useState(true);
  const [sessionKey, setSessionKey] = useState("");
  const [autoStatus, setAutoStatus] = useState("active");
  const [autoConsent, setAutoConsent] = useState(false);

  const activeAccount = SYNTHETIC_ACCOUNTS.find(a => a.id === selectedAccountId) || SYNTHETIC_ACCOUNTS[0];

  return (
    <main className="wt-p1-gallery">
      <header className="wt-p1-header">
        <div>
          <h1>WealthTracker V2 — Phase 1 UI Preview</h1>
          <span className="wt-caption">Synthetic fixtures only. Zero network requests or persistence.</span>
        </div>
        <ThemePicker />
      </header>

      <section className="wt-p1-section" id="sec-entry">
        <h2>A &amp; B. Transaction Entry, Account Selector &amp; Balance Preview</h2>
        <div className="wt-wf-actions" style={{ justifyContent: "flex-start" }}>
          <Button variant={txMode === "expense" ? "filled" : "tonal"} onClick={() => setTxMode("expense")}>Expense mode</Button>
          <Button variant={txMode === "income" ? "filled" : "tonal"} onClick={() => setTxMode("income")}>Income mode</Button>
          <Button variant="tonal" onClick={() => {
            const next = !showLegacyMonth;
            setShowLegacyMonth(next);
            setTxDraft(prev => ({ ...prev, datePrecision: next ? "month" : "day" }));
          }}>
            {showLegacyMonth ? "Switch to exact date" : "Preview month-only record"}
          </Button>
        </div>
        <TransactionEntryForm
          mode={txMode}
          draft={txDraft}
          accounts={SYNTHETIC_ACCOUNTS}
          categories={SYNTHETIC_CATEGORIES}
          onChangeField={(field, value) => setTxDraft(prev => ({ ...prev, [field]: value }))}
          onEnableExactDate={() => {
            setShowLegacyMonth(false);
            setTxDraft(prev => ({ ...prev, datePrecision: "day" }));
          }}
          onKeepUnlinked={() => setTxDraft(prev => ({ ...prev, accountId: "" }))}
          onCreateAccount={() => setOpenDialog("adjust")}
          onCreateCategory={() => {}}
          onSubmit={() => {}}
          onCancel={() => {}}
          balancePreview={txDraft.accountId ? {
            mode: "linked",
            accountLabel: activeAccount.name,
            accountMeta: activeAccount.group + " · " + activeAccount.currency,
            currency: activeAccount.currency,
            currentBalanceLabel: activeAccount.balanceLabel,
            amountLabel: (txMode === "income" ? "+" : "−") + (activeAccount.currency === "USD" ? "$" : activeAccount.currency === "EUR" ? "€" : "₹") + (txDraft.amount || "0.00"),
            amountTone: txMode === "income" ? "success" : "error",
            projectedBalanceLabel: txMode === "income" ? "₹85,770.50" : "₹83,270.50",
            projectedTone: "success",
            insufficientBalance: activeAccount.id === "acc-overdrawn-inr",
          } : null}
        />
      </section>

      <section className="wt-p1-section" id="sec-accounts">
        <h2>C. Account Management &amp; History</h2>
        <div className="wt-wf-actions" style={{ justifyContent: "flex-start" }}>
          <Button variant="tonal" onClick={() => setOpenDialog("adjust")}>Open balance adjustment dialog</Button>
        </div>
        <AccountListPanel
          accounts={SYNTHETIC_ACCOUNTS}
          currencyTotals={SYNTHETIC_CURRENCY_TOTALS}
          selectedId={selectedAccountId}
          onSelectAccount={setSelectedAccountId}
          onCreateAccount={() => {}}
          onCreateBankAccount={() => {}}
          onEditAccount={() => {}}
          onAdjustBalance={() => setOpenDialog("adjust")}
          onReconcile={() => {}}
          onTransfer={() => {}}
          onImportStatement={() => {}}
          onArchiveToggle={() => {}}
        />
        <AccountDetailPanel
          account={activeAccount}
          history={SYNTHETIC_HISTORY}
          onEdit={() => {}}
          onAdjustBalance={() => setOpenDialog("adjust")}
          onReconcile={() => {}}
          onTransfer={() => {}}
          onImportStatement={() => {}}
          onArchiveToggle={() => {}}
          onReverseEntry={() => {}}
          onLinkRecord={() => {}}
        />
        <AccountEditorForm
          draft={accountDraft}
          onChangeField={(field, value) => setAccountDraft(prev => ({ ...prev, [field]: value }))}
          onSubmit={() => {}}
          onCancel={() => {}}
        />
      </section>

      <section className="wt-p1-section" id="sec-transfers">
        <h2>D. Transfers &amp; Confirmation</h2>
        <div className="wt-wf-actions" style={{ justifyContent: "flex-start" }}>
          <Button variant="tonal" onClick={() => setOpenDialog("xfer-correct")}>Preview transfer correction dialog</Button>
          <Button variant="tonal" onClick={() => setOpenDialog("xfer-reverse")}>Preview transfer reversal dialog</Button>
        </div>
        <TransferForm
          accounts={SYNTHETIC_ACCOUNTS}
          draft={transferDraft}
          sourceCurrency="INR"
          destinationCurrency="USD"
          isCrossCurrency
          fxSummary={{
            quotedAmountLabel: "$500.00",
            differenceLabel: "$0.00",
            residualLabel: "$0.00",
          }}
          debitPreview={{
            mode: "linked",
            accountLabel: "Everyday Savings",
            currency: "INR",
            currentBalanceLabel: "₹84,520.50",
            amountLabel: "−₹42,500.00",
            amountTone: "error",
            projectedBalanceLabel: "₹42,020.50",
          }}
          creditPreview={{
            mode: "linked",
            accountLabel: "Global Brokerage Cash",
            currency: "USD",
            currentBalanceLabel: "$4,250.00",
            amountLabel: "+$500.00",
            amountTone: "success",
            projectedBalanceLabel: "$4,750.00",
          }}
          onChangeField={(field, value) => setTransferDraft(prev => ({ ...prev, [field]: value }))}
          onSubmit={() => setOpenDialog("xfer-correct")}
          onCancel={() => {}}
        />
        <TransferHistoryList
          transfers={SYNTHETIC_TRANSFERS}
          onCorrectTransfer={() => setOpenDialog("xfer-correct")}
          onReverseTransfer={() => setOpenDialog("xfer-reverse")}
          onCreateTransfer={() => {}}
        />
      </section>

      <section className="wt-p1-section" id="sec-imports">
        <h2>E. Import, Reconciliation &amp; Broker Review</h2>
        <BankStatementUploadPanel
          accounts={SYNTHETIC_ACCOUNTS}
          destinationAccountId="acc-everyday-inr"
          fileStatus="ready"
          fileName="synthetic-statement-dec.csv"
          onChangeDestinationAccount={() => {}}
          onChooseFiles={() => {}}
          onClearFile={() => {}}
          uploadPreview={{
            institution: "Northstar Bank",
            accountLabel: "Everyday Savings · INR",
            fileType: "CSV",
            reportType: "bank_statement",
            dateRange: "2026-12-01 – 2026-12-20",
            counts: { accepted: 2, skipped: 0, duplicate: 1, unresolved: 1 },
            status: "ready",
          }}
          columnMapping={{
            headers: ["Txn Date", "Narration", "Amount", "Dr/Cr", "Balance"],
            fields: [
              { id: "date", label: "Date", required: true },
              { id: "description", label: "Description", required: true },
              { id: "amount", label: "Amount", required: true },
            ],
            mapping: { date: "Txn Date", description: "Narration", amount: "Amount" },
            suggestions: {
              date: { ambiguous: false },
              amount: { ambiguous: true, reason: "Confirm whether Balance or Amount represents the movement." },
            },
            aiConsent: {
              provider: "On-device local model",
              redactedSample: "Txn Date | Narration | Amount | Dr/Cr\n2026-12-01 | SAMPLE STORE | 100.00 | Dr",
              consented: autoConsent,
              busy: false,
            },
            onChangeConsent: setAutoConsent,
            onChangeMapping: () => {},
            onRejectSuggestion: () => {},
            onRequestSuggestions: () => {},
            onDeclineAi: () => setAutoConsent(false),
          }}
          reconciliation={{
            state: "mismatch",
            openingLabel: "₹21,370.50",
            movementsLabel: "+₹63,800.00",
            calculatedLabel: "₹85,170.50",
            statementLabel: "₹84,520.50",
            differenceLabel: "−₹650.00",
            warnings: ["1 invalid row excluded from calculated closing balance."],
          }}
        />
        <ImportRowReviewList
          rows={rows}
          summary={{
            selectedCount: rows.filter(r => r.selected).length,
            incomeLabel: "+₹65,000.00",
            expenseLabel: "−₹1,200.00",
            projectedBalanceLabel: "₹1,48,320.50",
          }}
          onToggleRow={(id, checked) => setRows(prev => prev.map(r => r.id === id ? { ...r, selected: checked } : r))}
          onSelectEligiblePage={ids => setRows(prev => prev.map(r => ids.includes(r.id) ? { ...r, selected: true } : r))}
          onClearSelection={() => setRows(prev => prev.map(r => ({ ...r, selected: false })))}
          onConfirm={() => {}}
          onCancel={() => {}}
        />
        <BrokerImportReviewPanel
          fileKind="trade_book"
          brokerNickname="Atlas India"
          onChangeNickname={() => {}}
          chargesSummary={{ message: "Brokerage, STT and GST summed from contract note rows.", totalLabel: "₹18.40" }}
          rows={brokerRows}
          resultSummary={[{ id: "sum-1", name: "Sample Tech Ltd", sharesLabel: "0 → 3 shares", costLabel: "₹5,538.40" }]}
          onToggleRow={(id, checked) => setBrokerRows(prev => prev.map(r => r.id === id ? { ...r, selected: checked } : r))}
          onChangeListing={(id, value) => setBrokerRows(prev => prev.map(r => r.id === id ? { ...r, proposedListing: value } : r))}
          onConfirm={() => {}}
          onCancel={() => {}}
        />
        <div className="wt-wf-actions" style={{ justifyContent: "flex-start" }}>
          <Button variant="tonal" onClick={() => setOpenDialog("undo-import")}>Preview import undo dialog</Button>
        </div>
        <ImportHistoryPanel
          batches={SYNTHETIC_IMPORT_BATCHES}
          onManageLinks={() => {}}
          onRequestUndo={() => setOpenDialog("undo-import")}
        />
      </section>

      <section className="wt-p1-section" id="sec-pricing">
        <h2>F. Pricing, Backup &amp; Recovery States</h2>
        <AutoPriceConsentCard
          status={autoStatus}
          sessionKey={sessionKey}
          onChangeSessionKey={setSessionKey}
          onEnable={() => setAutoStatus("active")}
          onRefresh={() => setAutoStatus("loading")}
          onDisable={() => setAutoStatus("off")}
          missingListingsCount={1}
          failedCount={1}
          lastUpdatedLabel="26 Dec 2026, 21:45 IST"
          listings={[
            { code: "NSE:SAMPLETECH", paused: false, statusLabel: "Delayed · 26 Dec" },
            { code: "NASDAQ:DEMO", paused: true, statusLabel: "Paused" },
          ]}
          onToggleListing={() => {}}
        />
        <div className="wt-wf-grid-2">
          <HoldingQuoteCard
            holdingName="Sample Tech Ltd"
            quantityLabel="12 shares"
            valuationLabel="₹22,110.00"
            currencyLabel="INR"
            quoteLabel="₹1,842.50"
            freshness="delayed"
            source="Demo Feed"
            exchange="NSE"
            symbol="SAMPLETECH"
            quotedAt="26 Dec 2026, 15:15 IST"
            onRefresh={() => {}}
            onApplyOverride={() => {}}
          />
          <HoldingQuoteCard
            holdingName="Unmapped Holding"
            quantityLabel="4 shares"
            valuationLabel="—"
            currencyLabel="INR"
            quoteLabel=""
            freshness="ambiguous"
            offline
            error="Provider rate limit reached."
            onRefresh={() => {}}
            onApplyOverride={() => {}}
          />
        </div>
        <BackupRestoreReviewPanel
          stage="ready"
          privacyAcknowledged={privacyAck}
          onChangePrivacyAcknowledged={setPrivacyAck}
          downloaded
          comparison={SYNTHETIC_BACKUP_COMPARISON}
          restorePlan={SYNTHETIC_RESTORE_PLAN}
          recoveryVerified
          confirmationText={restoreConfirm}
          onChangeConfirmationText={setRestoreConfirm}
          onDownloadBackup={() => {}}
          onCompareFile={() => {}}
          onVerifyRecoveryFile={() => {}}
          onConfirmRestore={() => {}}
          onCancel={() => {}}
        />
        <RecoveryStatusBanner kind="sync_conflict" onRetry={() => {}} onReload={() => {}} />
        <RecoveryStatusBanner kind="save_unconfirmed" onRetry={() => {}} />
      </section>

      {openDialog === "adjust" && (
        <BalanceAdjustmentDialog
          account={activeAccount}
          draft={{ amount: "-250.00", date: "2026-12-26", reason: "Bank maintenance fee" }}
          balancePreview={{
            mode: "linked",
            accountLabel: activeAccount.name,
            currency: activeAccount.currency,
            currentBalanceLabel: activeAccount.balanceLabel,
            amountLabel: "−₹250.00",
            amountTone: "error",
            projectedBalanceLabel: "₹84,270.50",
          }}
          onChangeField={() => {}}
          onConfirm={() => setOpenDialog("")}
          onCancel={() => setOpenDialog("")}
        />
      )}

      {(openDialog === "xfer-correct" || openDialog === "xfer-reverse") && (
        <TransferActionConfirmDialog
          action={openDialog === "xfer-reverse" ? "reverse" : "correct"}
          original={SYNTHETIC_TRANSFERS[0]}
          proposed={{
            ...SYNTHETIC_TRANSFERS[0],
            debitAmountLabel: "−₹43,000.00",
            creditAmountLabel: "+$505.00",
          }}
          reversalDate="2026-12-26"
          onChangeReversalDate={() => {}}
          onConfirm={() => setOpenDialog("")}
          onCancel={() => setOpenDialog("")}
        />
      )}

      {openDialog === "undo-import" && (
        <ImportUndoConfirmDialog
          batch={SYNTHETIC_IMPORT_BATCHES[0]}
          affectedCountLabel="14 remaining entries"
          linkedPostingsLabel="Also reverses 4 active account postings today."
          affectedGoals={[{ id: "g1", message: "Emergency fund keeps its fallback balance." }]}
          onConfirm={() => setOpenDialog("")}
          onCancel={() => setOpenDialog("")}
        />
      )}
    </main>
  );
}
