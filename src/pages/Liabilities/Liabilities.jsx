import { hasMatch } from "../../features/wealth/loanExpenseReview";
import { useMemo, useState } from "react";
import { Button, Progress } from "../../design-system/components/Controls";
import { EmptyState, FinancePage, Meter } from "../../design-system/components/Finance";
import { Modal } from "../../design-system/components/Modal";
import { RecordBrowser, recordSorts } from "../../design-system/components/Records";
import { useCurrencyView } from "../../features/wealth/CurrencyView";
import { debtSummary } from "../../features/wealth/valuation";
import LiabilityForm from "../../features/wealth/LiabilityForm";
import { formatBalance } from "../../utils/formatting";
import { recordedBalance, formatClosingIn } from "../../utils/liabilityCalc";
import LoanSchedule from "../../features/wealth/LoanSchedule";
import PaymentDialog from "../../features/wealth/PaymentDialog";
import PrepaymentDialog from "../../features/wealth/PrepaymentDialog";
import { scales } from "../../features/accounts/book";
import "../../features/money/money-compact.css";

const sorts = recordSorts(recordedBalance);

function loanInitial(name) {
  const match = String(name || "").trim().match(/[A-Za-z0-9]/);
  return match ? match[0].toUpperCase() : "L";
}

export default function LiabilitiesPage({ matching, liabilities: loans, currency: primary, day, onAdd, onUpdate, onDelete }) {
  const [editor, setEditor] = useState(null);
  const [detail, setDetail] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [activity, setActivity] = useState(null);
  const [comparison, setComparison] = useState(null);
  const close = () => setEditor(null);
  const { rows: liabilities, currency, picker } = useCurrencyView(loans, primary);
  const { total, payments, principal } = debtSummary(liabilities);

  const overallPaidPct = useMemo(() => {
    if (total === null || principal === null || principal <= 0 || total > principal) return null;
    return Math.max(0, Math.min(100, Math.round(100 * (1 - total / principal))));
  }, [total, principal]);

  function save(loan) {
    if (editor.record) onUpdate(loan, editor.record);
    else onAdd(loan);
    close();
  }

  const columns = [
    { label: "Liability", render: loan => <>{loan.name}
      <span className="wt-caption">{loan.label || "Liability"}</span>
      {loan.interest != null && <span className="wt-caption">{loan.rateChanges && "Variable · starts at "}{loan.interest}% p.a.</span>}</> },
    { label: "Principal", numeric: true, render: loan => formatBalance(loan.principal ?? recordedBalance(loan), currency) },
    { label: "Monthly EMI", numeric: true, render: loan => loan.emi ? formatBalance(loan.emi, currency) : "—" },
    { label: "Outstanding", numeric: true, render: loan => {
      const balance = recordedBalance(loan);
      return <>
        <span className={balance > 0 ? "wt-loss" : "wt-gain"}>{formatBalance(balance, currency)}</span>
        {hasMatch(loan) && <span className="wt-caption">Unmatch expenses in Activity before deleting.</span>}
        {balance !== null && loan.principal > 0 && balance <= loan.principal && (
          <Meter label={loan.name + " paid"} percent={Math.round(100 * (1 - balance / loan.principal))} suffix="% paid" />
        )}
      </>;
    } },
    { label: "EMI estimate", numeric: true, render: loan => Number(loan.emi) > 0 && loan.startDate && loan.principal
      ? <LoanSchedule loan={loan} day={day} currency={currency} /> : "—" },
    { label: "Term", render: loan => {
      const remaining = formatClosingIn(loan.endDate);
      return <>
        {loan.startDate && <span className="wt-caption">From {loan.startDate}</span>}
        {loan.endDate ? <>{loan.endDateEstimated ? "Estimated end" : "Until"} {loan.endDate}<span className="wt-caption">
          {remaining === "CLOSED" ? "End month reached" : remaining + " left"}
        </span></> : "No end date"}
      </>;
    } },
  ];

  const renderCompactRow = loan => {
    const balance = recordedBalance(loan);
    const pctPaid = balance !== null && loan.principal > 0 && balance <= loan.principal
      ? Math.round(100 * (1 - balance / loan.principal)) : null;
    const remaining = formatClosingIn(loan.endDate);
    const meta = [
      loan.interest != null && `${loan.interest}%`,
      pctPaid != null && `${pctPaid}% paid`,
      loan.endDate && (remaining === "CLOSED" ? "End reached" : `${remaining} left`),
    ].filter(Boolean).join(" · ") || (loan.label || "Liability");
    return (
      <>
        <span className="wt-compact-avatar" data-tone="expense" aria-hidden="true">{loanInitial(loan.name)}</span>
        <span className="wt-compact-main">
          <span className="wt-compact-name">{loan.name}</span>
          <span className="wt-compact-meta">{meta}</span>
          {pctPaid != null && (
            <span className="wt-compact-progress">
              <Progress label={loan.name + " paid"} value={pctPaid} />
            </span>
          )}
        </span>
        <span className="wt-compact-right">
          <span className="wt-compact-stack">
            <strong className={"money " + (balance > 0 ? "wt-loss" : "wt-gain")}>{formatBalance(balance, currency)}</strong>
            {loan.emi ? <span className="wt-compact-sub money">EMI {formatBalance(loan.emi, currency)}</span> : null}
          </span>
          <span className="wt-compact-chevron" aria-hidden="true">›</span>
        </span>
      </>
    );
  };

  const detailBalance = detail ? recordedBalance(detail) : null;
  const detailPctPaid = detail && detailBalance !== null && detail.principal > 0 && detailBalance <= detail.principal
    ? Math.round(100 * (1 - detailBalance / detail.principal)) : null;
  const detailRemaining = detail ? formatClosingIn(detail.endDate) : null;

  return (
    <FinancePage title="Liabilities" hideTitle action={<Button icon="add" onClick={() => setEditor({})}>Add liability</Button>}>
      {picker}
      {currency !== primary && <span className="wt-caption">{currency} balances are excluded from {primary} net worth. New liabilities use {primary}.</span>}
      {liabilities.length === 0
        ? <EmptyState icon="card" title="No liabilities yet">Add loans or credit card balances to include them in your net worth.</EmptyState>
        : <>
            <section className="wt-money-hero" aria-label="Liabilities summary">
              <div className="wt-money-hero-summary">
                <span className="wt-money-hero-label">Outstanding</span>
                <p className={"wt-money-hero-value money " + (total > 0 ? "wt-loss" : total === 0 ? "wt-gain" : "")}>
                  {formatBalance(total, currency)}
                </p>
                <span className="wt-money-hero-meta">
                  {liabilities.length} {liabilities.length === 1 ? "liability" : "liabilities"}
                  {overallPaidPct != null ? ` · ${overallPaidPct}% repaid` : ""}
                </span>
              </div>
              <div className="wt-compact-kpis-2">
                <div className="wt-insights-kpi">
                  <span className="wt-insights-kpi-label">Principal</span>
                  <strong className="wt-insights-kpi-value money">{formatBalance(principal, currency)}</strong>
                </div>
                <div className="wt-insights-kpi">
                  <span className="wt-insights-kpi-label">Monthly EMIs</span>
                  <strong className="wt-insights-kpi-value money">{formatBalance(payments, currency)}</strong>
                </div>
              </div>
              {overallPaidPct != null && (
                <Progress label="Overall loan repayment progress" value={overallPaidPct} milestones />
              )}
              <div className="wt-money-notices">
                <span className="wt-caption">Net worth uses saved balances. Estimates assume on-time monthly payments at the stated rate, or 0% if blank.</span>
                {total === null && <span role="alert">Check missing, invalid or out-of-range liability values.</span>}
              </div>
            </section>
            <RecordBrowser key={currency} records={liabilities} label="liabilities" sorts={sorts} columns={columns}
              compactFilters toolbarTitle="Loans & balances" compactRows renderCompactRow={renderCompactRow}
              onOpenDetail={row => setDetail(row)}
              getSearchText={loan => [loan.name, loan.label].filter(Boolean).join(" ")}
              rowKey={row => liabilities.indexOf(row)} selectionKey={row => row}
              describe={loan => loan.name + " · " + formatBalance(recordedBalance(loan), currency) + " outstanding"}
              canDelete={loan => !hasMatch(loan)}
              rowActions={loan => {
                const balance = recordedBalance(loan);
                return [
                  ...(balance !== null && scales[currency] === 2
                    ? [{ id: "activity", label: "Activity", icon: "history", onSelect: () => setActivity(loan) }]
                    : []),
                  ...(balance > 0 && scales[currency] === 2 && Number(loan.emi) > 0 && loan.interest != null && loan.interest !== ""
                    ? [{ id: "compare", label: "Compare prepayment", icon: "compare", onSelect: () => setComparison(loan) }]
                    : []),
                ];
              }}
              onEdit={record => setEditor({ record })} onDelete={onDelete} />
          </>}
      {detail && (
        <Modal title={detail.name} onDismiss={() => setDetail(null)}>
          <p className={"wt-detail-amount money " + (detailBalance > 0 ? "wt-loss" : "wt-gain")}>
            {formatBalance(detailBalance, currency)}
          </p>
          {detailPctPaid != null && (
            <Meter label={detail.name + " paid"} percent={detailPctPaid} suffix="% paid" milestones />
          )}
          <dl className="wt-detail-dl">
            <div className="wt-detail-row"><dt>Type</dt><dd>{detail.label || "Liability"}</dd></div>
            <div className="wt-detail-row"><dt>Principal</dt><dd className="money">{formatBalance(detail.principal ?? detailBalance, currency)}</dd></div>
            {detail.emi ? <div className="wt-detail-row"><dt>Monthly EMI</dt><dd className="money">{formatBalance(detail.emi, currency)}</dd></div> : null}
            {detail.interest != null && (
              <div className="wt-detail-row">
                <dt>Interest</dt>
                <dd>{detail.rateChanges ? `Variable · starts at ${detail.interest}% p.a.` : `${detail.interest}% p.a.`}</dd>
              </div>
            )}
            {detail.startDate && <div className="wt-detail-row"><dt>Started</dt><dd>{detail.startDate}</dd></div>}
            {detail.endDate && (
              <div className="wt-detail-row">
                <dt>{detail.endDateEstimated ? "Estimated end" : "End date"}</dt>
                <dd>{detail.endDate} ({detailRemaining === "CLOSED" ? "End month reached" : `${detailRemaining} left`})</dd>
              </div>
            )}
          </dl>
          {Number(detail.emi) > 0 && detail.startDate && detail.principal && (
            <details className="wt-money-accordion">
              <summary><span>EMI schedule &amp; estimate</span></summary>
              <div className="wt-money-accordion-body">
                <LoanSchedule loan={detail} day={day} currency={currency} />
              </div>
            </details>
          )}
          {hasMatch(detail) && (
            <span className="wt-caption">Unmatch expenses in Activity before deleting.</span>
          )}
          <div className="wt-detail-actions">
            {detailBalance !== null && scales[currency] === 2 && (
              <Button variant="tonal" onClick={() => { setDetail(null); setActivity(detail); }}>Activity</Button>
            )}
            {detailBalance > 0 && scales[currency] === 2 && Number(detail.emi) > 0 && detail.interest != null && detail.interest !== "" && (
              <Button variant="tonal" onClick={() => { setDetail(null); setComparison(detail); }}>Compare prepayment</Button>
            )}
            <Button variant="tonal" onClick={() => { setDetail(null); setEditor({ record: detail }); }}>Edit</Button>
            <Button variant="danger" disabled={hasMatch(detail)} onClick={() => {
              const target = detail;
              setDetail(null);
              setDeleteTarget(target);
            }}>Delete</Button>
          </div>
        </Modal>
      )}
      {deleteTarget && (
        <Modal title="Delete liability?" onDismiss={() => setDeleteTarget(null)} actions={
          <>
            <Button variant="text" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" disabled={hasMatch(deleteTarget)} onClick={() => {
              onDelete(deleteTarget);
              setDeleteTarget(null);
            }}>Delete</Button>
          </>
        }>
          <span>{deleteTarget.name} · {formatBalance(recordedBalance(deleteTarget), currency)} outstanding</span>
        </Modal>
      )}
      {activity && <PaymentDialog matching={matching && { ...matching, liabilities: loans }} loan={activity} today={day} close={() => setActivity(null)} save={onUpdate} />}
      {comparison && <PrepaymentDialog loan={comparison} day={day} close={() => setComparison(null)} />}
      {editor && (
        <Modal wide title={editor.record ? "Edit liability" : "Add liability"} onDismiss={close}>
          <LiabilityForm record={editor.record} currency={primary} day={day} onSave={save} onCancel={close} />
        </Modal>
      )}
    </FinancePage>
  );
}
