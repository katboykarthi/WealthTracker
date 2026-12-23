import { useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { EmptyState, FinancePage, Meter, Summary } from "../../design-system/components/Finance";
import { Modal } from "../../design-system/components/Modal";
import { RecordBrowser, recordSorts } from "../../design-system/components/Records";
import { useCurrencyView } from "../../features/wealth/CurrencyView";
import { debtSummary } from "../../features/wealth/valuation";
import LiabilityForm from "../../features/wealth/LiabilityForm";
import { formatBalance } from "../../utils/formatting";
import { recordedBalance, calcOutstanding, formatClosingIn } from "../../utils/liabilityCalc";

const sorts = recordSorts(recordedBalance);

export default function LiabilitiesPage({ liabilities: loans, currency: primary, onAdd, onUpdate, onDelete }) {
  const [editor, setEditor] = useState(null);
  const close = () => setEditor(null);
  const { rows: liabilities, currency, picker } = useCurrencyView(loans, primary);
  const { total, payments, principal } = debtSummary(liabilities);

  function save(loan) {
    if (editor.record) onUpdate(loan);
    else onAdd(loan);
    close();
  }

  const columns = [
    { label: "Liability", render: loan => <>{loan.name}
      <span className="wt-caption">{loan.label || "Liability"}</span>
      {loan.interest != null && <span className="wt-caption">{loan.interest}% p.a.</span>}</> },
    { label: "Principal", numeric: true, render: loan => formatBalance(loan.principal ?? recordedBalance(loan), currency) },
    { label: "Monthly EMI", numeric: true, render: loan => loan.emi ? formatBalance(loan.emi, currency) : "—" },
    { label: "Outstanding", numeric: true, render: loan => {
      const balance = recordedBalance(loan);
      return <>
        <span className={balance > 0 ? "wt-loss" : "wt-gain"}>{formatBalance(balance, currency)}</span>
        {loan.principal > 0 && balance <= loan.principal && (
          <Meter label={loan.name + " paid"} percent={Math.round(100 * (1 - balance / loan.principal))} suffix="% paid" />
        )}
      </>;
    } },
    { label: "EMI estimate", numeric: true, render: loan => loan.emi && loan.startDate && loan.principal
      ? formatBalance(calcOutstanding(loan), currency) : "—" },
    { label: "Schedule", render: loan => {
      const remaining = formatClosingIn(loan.endDate);
      return <>
        {loan.startDate && <span className="wt-caption">From {loan.startDate}</span>}
        {loan.endDate ? <>Until {loan.endDate}<span className="wt-caption">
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
              { label: "Principal", icon: "wealth", value: formatBalance(principal, currency) },
              { label: "Monthly EMIs", icon: "calendar", value: formatBalance(payments, currency) },
            ]} />
            <span className="wt-caption">Net worth uses saved balances. EMI estimates assume monthly payments and exclude interest.</span>
            {total === null && <span role="alert">Check missing, invalid or out-of-range liability values.</span>}
            <RecordBrowser key={currency} records={liabilities} label="liabilities" sorts={sorts} columns={columns}
              describe={loan => loan.name + " · " + formatBalance(recordedBalance(loan), currency) + " outstanding"}
              onEdit={record => setEditor({ record })} onDelete={onDelete} />
          </>}
      {editor && (
        <Modal wide title={editor.record ? "Edit liability" : "Add liability"} onDismiss={close}>
          <LiabilityForm record={editor.record} currency={primary} onSave={save} onCancel={close} />
        </Modal>
      )}
    </FinancePage>
  );
}
