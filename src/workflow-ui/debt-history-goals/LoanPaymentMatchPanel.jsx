import { Button } from "../../design-system/components/Controls";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./debt-history-goals.css";

// Presentation only: principal/interest/fee splits and duplicate expense protection belong to Core.
export function LoanPaymentMatchPanel({
  debts = [],
  receivables = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  onMatchPayment,
  onRecordRepayment,
}) {
  const locked = disabled || offline || readOnly;

  return (
    <section className="wt-wf-surface wt-dhg-panel" aria-label="Loans and receivables">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Debt &amp; money lent</h2>
          <span className="wt-caption">
            Loans owed and money lent are kept separate. Principal repayments reduce balances without double-counting spending or income.
          </span>
        </div>
      </div>

      <StateView
        state={state === "ready" && debts.length === 0 && receivables.length === 0 ? "empty" : state}
        loadingLabel="Loading loans and receivables…"
        errorTitle="Loans unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="bonds"
        emptyTitle="No loans or receivables"
        emptyMessage="Add a debt owed or money lent to track principal, interest and matched payments."
      >
        {debts.length > 0 && (
          <div className="wt-wf-grid-single" role="region" aria-label="Debts owed">
            <h3 className="wt-wf-group-title">Debts owed ({debts.length})</h3>
            <ul className="wt-wf-group wt-wf-reset-list">
              {debts.map(debt => (
                <li key={debt.id}>
                  <article className="wt-dhg-card">
                    <div className="wt-wf-surface-header">
                      <div className="wt-wf-heading-block">
                        <strong>{debt.name}</strong>
                        <span className="wt-caption">{debt.metaLabel}</span>
                      </div>
                      <StatusPill
                        label={debt.status === "closed" ? "Closed" : debt.status === "matched" ? "Matched" : "Scheduled"}
                        icon={debt.status === "closed" ? "checkCircle" : "pending"}
                        tone={debt.status === "closed" ? "success" : "info"}
                      />
                    </div>
                    <div className="wt-dhg-split">
                      <div className="wt-dhg-metric">
                        <span className="wt-caption">Outstanding</span>
                        <strong><MoneyValue value={debt.outstandingLabel} tone="error" wrap /></strong>
                      </div>
                      <div className="wt-dhg-metric">
                        <span className="wt-caption">Principal split</span>
                        <strong><MoneyValue value={debt.principalLabel} wrap /></strong>
                      </div>
                      <div className="wt-dhg-metric">
                        <span className="wt-caption">Interest &amp; fees</span>
                        <strong><MoneyValue value={debt.chargesLabel} wrap /></strong>
                      </div>
                    </div>
                    {debt.warning && <StateNotice tone="warning" icon="warning" message={debt.warning} />}
                    {!readOnly && onMatchPayment && debt.status !== "closed" && (
                      <div className="wt-wf-actions">
                        <Button variant="tonal" icon="link" disabled={locked} onClick={() => onMatchPayment(debt.id)}>
                          Match statement payment
                        </Button>
                      </div>
                    )}
                  </article>
                </li>
              ))}
            </ul>
          </div>
        )}

        {receivables.length > 0 && (
          <div className="wt-wf-grid-single" role="region" aria-label="Money lent">
            <h3 className="wt-wf-group-title">Money lent ({receivables.length})</h3>
            <ul className="wt-wf-group wt-wf-reset-list">
              {receivables.map(item => (
                <li key={item.id}>
                  <article className="wt-dhg-card">
                    <div className="wt-wf-surface-header">
                      <div className="wt-wf-heading-block">
                        <strong>{item.borrower}</strong>
                        <span className="wt-caption">{item.metaLabel}</span>
                      </div>
                      <StatusPill
                        label={item.status === "settled" ? "Settled" : item.status === "partial" ? "Partial" : "Open"}
                        icon={item.status === "settled" ? "checkCircle" : "pending"}
                        tone={item.status === "settled" ? "success" : "info"}
                      />
                    </div>
                    <div className="wt-dhg-split">
                      <div className="wt-dhg-metric">
                        <span className="wt-caption">Remaining principal</span>
                        <strong><MoneyValue value={item.remainingLabel} wrap /></strong>
                      </div>
                      <div className="wt-dhg-metric">
                        <span className="wt-caption">Interest received</span>
                        <strong><MoneyValue value={item.interestLabel} tone="success" wrap /></strong>
                      </div>
                    </div>
                    {!readOnly && onRecordRepayment && item.status !== "settled" && (
                      <div className="wt-wf-actions">
                        <Button variant="tonal" icon="income" disabled={locked} onClick={() => onRecordRepayment(item.id)}>
                          Record repayment
                        </Button>
                      </div>
                    )}
                  </article>
                </li>
              ))}
            </ul>
          </div>
        )}
      </StateView>
    </section>
  );
}

export default LoanPaymentMatchPanel;
