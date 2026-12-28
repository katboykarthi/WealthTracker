import { useState } from "react";
import { RecurringSchedulePanel } from "../../workflow-ui/budgets-recurrence/RecurringSchedulePanel";
import { Button } from "../../design-system/components/Controls";
import { display, recurringDate } from "../accounts/book";
import { localDay } from "../wealth/calendar";
import { firstMissed, frequencies, scheduledMonth } from "./occurrences";

function Calendar({ month, items }) {
  const start = new Date(month + "-01T00:00:00Z");
  const offset = start.getUTCDay();
  start.setUTCMonth(start.getUTCMonth() + 1, 0);
  const end = start.getUTCDate();
  if (!Number.isFinite(end)) return null;
  const weeks = Math.ceil((offset + end) / 7);
  const dates = new Set(items.map(item => item.dueDate));
  return <table className="wt-schedule-month">
    <caption>{month} / Underlined dates have scheduled entries</caption>
    <thead><tr>{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day =>
      <th key={day} scope="col">{day}</th>)}</tr></thead>
    <tbody>{Array.from({ length: weeks }, (_, week) => <tr key={week}>
      {Array.from({ length: 7 }, (_, dow) => {
        const day = 1 + 7 * week + dow - offset;
        const scheduled = dates.has(month + "-" + String(day).padStart(2, "0"));
        return <td key={dow}>{day > 0 && day <= end && (scheduled
          ? <strong>{day}</strong> : day)}</td>;
      })}
    </tr>)}</tbody>
  </table>;
}

export function Schedule({ templates, state, skips, month, setMonth, open, skip, events, currency }) {
  const [expanded, setExpanded] = useState(false);
  const today = localDay();
  const items = [];
  const missed = [];
  for (const { row, confirmed, skipped } of templates) {
    const prior = firstMissed(row, state.posted, skips, today);
    if (prior) missed.push({ row, prior });
    if (!scheduledMonth(row, month)) continue;
    const dueDate = recurringDate(row.date, month);
    items.push({ id: row.id, name: row.name, dueDate, direction: row.group === "incomes" ? "income" : "expense",
      amountLabel: display(row.value, row.currency), cadenceLabel: frequencies.get(row.intervalMonths ?? 1),
      status: confirmed ? "confirmed" : skipped ? "skipped" : dueDate < today ? "overdue"
        : dueDate > today ? "upcoming" : "pending" });
  }
  for (const row of events) {
    if (row.kind === "template" && !state.templates.has(row.id) && row.currency === currency &&
        scheduledMonth(row, month)) {
      items.push({ id: row.id, name: row.name, status: "stopped", direction: row.group === "incomes" ? "income" : "expense",
        amountLabel: display(row.value, currency), cadenceLabel: frequencies.get(row.intervalMonths ?? 1) });
    }
  }
  if (!items.length && !templates.length) return null;
  return <>
    <Button variant="tonal" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Hide monthly calendar" : "Monthly calendar"}
    </Button>
    {expanded && <>
      {missed.length > 0 && <section aria-label="Missed months">
        <h3>Earliest missed month per template</h3>
        {missed.map(({ row, prior }) => <Button variant="text" key={row.id}
          onClick={() => setMonth(prior)}>Review {row.name} / {prior}</Button>)}
      </section>}
      <h3>Schedule for {month}</h3>
      <Calendar month={month} items={items} />
      <RecurringSchedulePanel items={items.sort((a, b) => (a.dueDate || "last").localeCompare(b.dueDate || "last"))}
        onConfirmPost={id => open("repeat", state.templates.get(id))}
        onStopTemplate={id => open("stop", state.templates.get(id))}
        onSkipOccurrence={id => skip(state.templates.get(id))} />
    </>}
  </>;
}
