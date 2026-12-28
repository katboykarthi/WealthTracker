import { useMemo, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { Records } from "../../design-system/components/Records";
import { formatBalance } from "../../utils/formatting";
import { paymentSchedule } from "./amortization";
import { loanReminder } from "./loanReminder";
import { localDay } from "./calendar";

export function LoanPreview({ schedule, currency }) {
  const money = amount => formatBalance(amount, currency);
  return (
    <div className="wt-finance-preview">
      <div>Estimated balance today <strong className="money">{money(schedule.outstanding)}</strong></div>
      <div>Final payment date <strong>{schedule.endDate}</strong></div>
      <div>Total interest <strong className="money">{money(schedule.totalInterest)}</strong></div>
      <div>{schedule.rows.length} {schedule.rows.length === 1 ? "payment" : "payments"} in total
        <strong className="money">{money(schedule.totalPayments)}</strong></div>
      <span className="wt-caption">{schedule.datedRates
        ? "Rates are weighted by calendar days. Changes on a due date apply to the next period. " +
          (schedule.openingDays ? "Payments through " + (schedule.lastExplicitDate || schedule.rows[0].date) +
            " use actual days over 365. Later payments use the weighted annual rate divided by 12."
            : "Each monthly payment uses the weighted annual rate divided by 12.")
        : schedule.lastExplicitDate
        ? "Payments through " + schedule.lastExplicitDate + " use actual days over 365 at each due month's rate. Later payments use the annual rate divided by 12."
        : schedule.openingDays
        ? "First EMI on " + schedule.rows[0].date + " uses the due month's annual rate for " +
          schedule.openingDays + (schedule.openingDays === 1 ? " calendar day" : " calendar days") +
          " over 365. Later payments use the annual rate divided by 12."
        : "Each payment uses the annual rate for its due month divided by 12. Payments start one month after the start date."}
        {" "}Fees and extra payments are excluded.</span>
    </div>
  );
}

export default function LoanSchedule({ loan, day = localDay(), currency }) {
  const [open, setOpen] = useState(false);
  const schedule = useMemo(() => paymentSchedule(loan, day), [loan, day]);
  if (schedule.error) return <span className="wt-caption">{schedule.error}</span>;
  const reminder = loanReminder(loan, schedule, day);
  const money = amount => formatBalance(amount, currency);
  return <>
    <span>{money(schedule.outstanding)}</span>
    {reminder && <span className="wt-caption">{reminder.review || <>
      <strong>{reminder.days === 0 ? "Scheduled today" : reminder.days === 1 ? "Scheduled tomorrow" : "Next scheduled EMI"}</strong>
      {" · "}{reminder.date} · {money(reminder.payment)}
      {reminder.recorded && " · Payment recorded for this date. Check Activity."}
    </>}</span>}
    <div><Button variant="text" aria-label={"Schedule for " + loan.name} onClick={() => setOpen(true)}>Schedule</Button></div>
    {open && (
      <Modal title="Estimated payments" wide="table" contentLabel="Payment schedule" onDismiss={() => setOpen(false)}
        actions={<Button onClick={() => setOpen(false)}>Done</Button>}>
        <div className="wt-form">
          <strong>{loan.name} · {loan.rateChanges && "Starting at "}{loan.interest || 0}% p.a.</strong>
          <LoanPreview schedule={schedule} currency={currency} />
          <Records rows={schedule.rows} rowKey={row => row.date} label={schedule.lastExplicitDate ? "Scheduled payments" : "Monthly payments"} columns={[
            { label: "Due date", render: row => row.date },
            ...(schedule.lastExplicitDate ? [{ label: "Period", render: row => row.days
              ? row.days + (row.days === 1 ? " day" : " days") : "Monthly" }] : []),
            ...(loan.rateChanges ? [{ label: "Annual rate", numeric: !schedule.datedRates, render: row => row.rateParts
              ? row.rateParts.map((part, index) => <div key={index}>{part.annualRate}% for {part.days} {part.days === 1 ? "day" : "days"}</div>)
              : row.annualRate + "%" }] : []),
            { label: "Payment", numeric: true, render: row => money(row.payment) },
            { label: "Interest", numeric: true, render: row => money(row.interest) },
            { label: "Principal", numeric: true, render: row => money(row.principal) },
            { label: "Balance", numeric: true, render: row => money(row.balance) },
          ]} />
        </div>
      </Modal>
    )}
  </>;
}
