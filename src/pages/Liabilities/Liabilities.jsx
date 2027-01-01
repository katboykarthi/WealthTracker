import { hasMatch } from "../../features/wealth/loanExpenseReview";
import { useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { EmptyState, FinancePage, Meter, Summary } from "../../design-system/components/Finance";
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

const sorts = recordSorts(recordedBalance);

export default function LiabilitiesPage({ matching, liabilities: loans, currency: primary, day, onAdd, onUpdate, onDelete }) {
  const [editor, setEditor] = useState(null);
  const [activity, setActivity] = useState(null);
  const [comparison, setComparison] = useState(null);
  const close = () => setEditor(null);
  const { rows: liabilities, currency, picker } = useCurrencyView(loans, primary);
  const { total, payments, principal } = debtSummary(liabilities);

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

  return (
    <FinancePage title="Liabilities" action={<Button icon="add" onClick={() => setEditor({})}>Add liability</Button>}>
      {picker}
      {currency !== primary && <span className="wt-caption">{currency} balances are excluded from {primary} net worth. New liabilities use {primary}.</span>}
      {liabilities.length === 0
        ? <EmptyState icon="card" title="No liabilities yet">Add loans or credit card balances to include them in your net worth.</EmptyState>
        : <>
            <Summary items={[
              { label: "Outstanding", icon: "card", tone: "error", value: formatBalance(total, currency) },
              { label: "Principal", icon: "wealth", tone: "neutral", value: formatBalance(principal, currency) },
              { label: "Monthly EMIs", icon: "calendar", tone: "neutral", value: formatBalance(payments, currency) },
            ]} />
            <span className="wt-caption">Net worth uses saved balances. Estimates assume on-time monthly payments at the stated rate, or 0% if blank.</span>
            {total === null && <span role="alert">Check missing, invalid or out-of-range liability values.</span>}
            <RecordBrowser key={currency} records={liabilities} label="liabilities" sorts={sorts} columns={columns}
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
