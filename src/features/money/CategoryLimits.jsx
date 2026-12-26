import { Schedule } from "./Schedule";
import { useState } from "react";
import { CategoryBudgetPanel } from "../../workflow-ui/budgets-recurrence/CategoryBudgetPanel";
import { Button, TextField } from "../../design-system/components/Controls";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Modal } from "../../design-system/components/Modal";
import { display, minor } from "../accounts/book";
import { budgetRows, copyLimits } from "./budgets";

export function CategoryLimits({ cash, month, currency, templates, state, setMonth, open, events }) {
  const [detail, setDetail] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const rows = budgetRows(cash, month, currency);
  const [amount, setAmount] = useState("");
  const [carry, setCarry] = useState(false);
  const editing = dialog?.row;
  const disabled = editing && (editing.archived || !editing.categoryId);
  function start(options) {
    const limit = options.row?.limit;
    setAmount(limit ? display(limit.limitMinor, currency).split(" ")[1] : "");
    setError("");
    setCarry(false);
    setDialog({ ...options, cash });
  }
  let copies = [];
  let warning = "";
  if (dialog?.copy) {
    try {
      copies = copyLimits(dialog.cash, month, currency, carry);
      if (!copies.length) warning = "No active category limits to copy.";
    } catch (failure) {
      warning = failure.message;
    }
  }

  async function save(clear = false) {
    if (pending) return;
    setPending(true);
    try {
      if (["moneyPlan", "allIncomes", "allExpenses"].some(key => dialog.cash[key] !== cash[key])) {
        return setError("Records changed. Close and review again.");
      }
      let action;
      if (dialog.skip) action = { type: "skip", id: dialog.skip.id, month };
      else if (dialog.copy) action = { type: "setLimits", fromPrevious: true, rows: copies };
      else {
        const key = { month, currency, categoryId: editing.categoryId };
        if (clear) action = { type: "clearLimit", ...key };
        else {
          const limitMinor = minor(amount, currency);
          if (limitMinor <= 0) return setError("Enter a positive limit.");
          action = { type: "setLimits", rows: [{ ...key, limitMinor, carryMinor: 0 }] };
        }
      }
      await cash.savePlan(action);
      setDialog(null);
    } catch (failure) {
      setError(["book-invalid", "plan-stale", "plan-invalid"].includes(failure.code)
        ? failure.message : "Save unconfirmed. Retry or reload to verify.");
    } finally {
      setPending(false);
    }
  }

  return <>
    {cash.moneyPlan.categories.some(row => row.kind === "expense") && <>
      <CategoryBudgetPanel monthLabel={month} currency={currency}
        categoryBudgets={rows.filter(row => row.categoryId && !row.archived && row.spent !== null)}
        onEditCategoryLimit={id => start({ row: rows.find(row => row.categoryId === id) })}
        onCopyPreviousMonth={() => start({ copy: true })}
        onOpenDrilldown={setDetail} onCloseDrilldown={() => setDetail(null)}
        drilldown={rows.find(row => row.categoryId === detail)} />
      {rows.filter(row => row.archived || !row.categoryId || row.spent === null).map(row =>
        <div className="wt-finance-preview" key={row.categoryId}>
          <span>{row.categoryName} / {row.spentLabel} {row.limitLabel && " / " + row.limitLabel}</span>
          <Button variant="text" onClick={() => setDetail(row.categoryId)}>Review entries</Button>
        </div>)}
    </>}
    <Schedule {...{ templates, state, month, currency, setMonth, open, events }}
      skips={cash.moneyPlan.skips} skip={skip => start({ skip })} />
    {dialog && <Modal title={dialog.copy ? "Review category limits" : dialog.skip ? "Skip this month?" : editing.categoryName}
      onDismiss={pending ? undefined : () => setDialog(null)}>
      <p>{month} / {currency}</p>
      {dialog.skip ? <p>{dialog.skip.name} will be skipped for this month only. This cannot be undone.</p>
        : dialog.copy ? <>
          <Checkbox checked={carry} disabled={pending} onChange={setCarry}>Include unused base limits from last month</Checkbox>
          <p>Replace the limits below. Previous carry is excluded and refunds cannot add more than the base limit.</p>
          {copies.map(row => {
            const current = rows.find(item => item.categoryId === row.categoryId);
            return <p key={row.categoryId}>{current.categoryName} / {current.limitLabel || "No limit"} to{" "}
              {display(row.limitMinor + row.carryMinor, currency)} including {display(row.carryMinor, currency)} carried</p>;
          })}
          {warning && <p role="alert">{warning}</p>}
        </> : <>
          <TextField label="Category limit" inputMode="decimal" value={amount} disabled={pending}
            onChange={event => setAmount(event.target.value)} />
          {Boolean(editing.limit?.carryMinor) && <p>Saving replaces this month's carry with the entered limit.</p>}
          {editing.limit && <Button variant="text" disabled={pending} onClick={() => save(true)}>Clear limit</Button>}
        </>}
      {error && <p role="alert">{error}</p>}
      <Button disabled={pending} variant="text" onClick={() => setDialog(null)}>Cancel</Button>
      <Button disabled={pending || Boolean(warning) || Boolean(disabled)} onClick={() => save()}>
        {dialog.skip ? "Confirm skip" : dialog.copy ? "Apply limits" : "Save limit"}
      </Button>
    </Modal>}
  </>;
}
