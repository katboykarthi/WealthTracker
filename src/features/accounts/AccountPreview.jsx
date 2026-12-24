import { useState } from "react";
import { Button, ChoiceGroup, SelectField } from "../../design-system/components/Controls";
import { FinancePage } from "../../design-system/components/Finance";
import Icon from "../../design-system/Icon";
import ThemePicker from "../settings/appearance/ThemePicker";
import { parsePaise } from "../../utils/amounts";
import { reviewAccountMapping, sourceKey } from "./mapping";
import { sampleHistory } from "./sampleHistory";
import "./account-preview.css";

// Development only. No auth, cloud repository or real statements.
const period = { currency: "INR", scale: 2, from: "2026-01-01", through: "2026-01-31" };
const accounts = [
  { ...period, id: "everyday", name: "Everyday", openingMinor: 4500000, closingMinor: 5490000, icon: "wallet" },
  { ...period, id: "reserve", name: "Rainy day", openingMinor: 8000000, closingMinor: 8500000, icon: "savings" },
];
const transfer = { cashTreatment: "transfer", date: "2026-01-18", id: "pair/1", amount: 5000, currency: "INR" };
const profile = {
  incomes: [
    { name: "Salary", id: 1, date: "2026-01-02", amount: 28500, currency: "INR" },
    { name: "Store refund", id: 2, date: "2026-01-14", amount: 250, currency: "INR", cashTreatment: "refund" },
    { ...transfer, name: "From Everyday" },
  ],
  expenses: [
    { name: "Rent", id: 1, date: "2026-01-03", amount: 12000, currency: "INR" },
    { ...transfer, name: "To Rainy day" },
    { name: "Groceries", id: 2, date: "2026-01-23", amount: 1850, currency: "INR" },
  ],
};
const [salary, refund, incoming] = profile.incomes;
const [rent, outgoing, grocery] = profile.expenses;
const decisions = [
  { group: "incomes", row: salary, accountId: "everyday" },
  { group: "expenses", row: rent, accountId: "everyday" },
  { group: "incomes", row: refund, accountId: "everyday" },
  { group: "expenses", row: outgoing, accountId: "everyday", transferId: "savings" },
  { group: "incomes", row: incoming, accountId: "reserve", transferId: "savings" },
];
const formatter = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });
const money = minor => formatter.format(minor / 100);
const accountOptions = accounts.map(({ id, name }) => ({ id, label: name }));
const dateLabel = new Intl.DateTimeFormat("en-IN", { month: "short", day: "numeric", timeZone: "UTC" });

function Assignment({ label, value, onChange }) {
  return (
    <SelectField label={label} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">Unassigned</option>
      {accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
    </SelectField>
  );
}

function eventName(entry, labels) {
  if (entry.kind === "correction") return "Refund correction";
  if (entry.kind === "reversal") return "Transfer reversal";
  if (!entry.otherAccountId) return labels.get(entry.id);
  const name = accounts.find(account => account.id === entry.otherAccountId).name;
  return (entry.amountMinor > 0 ? "From " : "To ") + name;
}

function AccountHistory({ report }) {
  const [selected, setSelected] = useState("everyday");
  const result = report.balances.find(item => item.id === selected);
  return (
    <section className="wt-finance-section" aria-labelledby="history-title">
      <div className="wt-account-heading">
        <h2 id="history-title">Account history</h2>
        <span><bdi dir="ltr">1 Jan – 3 Feb 2026</bdi></span>
      </div>
      <p className="wt-caption"><bdi>In February, the store reversed the refund. A separate ₹750 transfer was also reversed.
        Each row shows the balance after the change.</bdi></p>
      <div className="wt-history-summary">
        <ChoiceGroup label="Show history for" value={selected} onChange={setSelected} options={accountOptions} />
        <div aria-live="polite" aria-atomic="true">
          <span className="wt-caption">Balance on 3 Feb</span>
          <strong data-money=""><bdi dir="ltr">{money(result.balanceMinor)}</bdi></strong>
        </div>
      </div>
      <ol className="wt-account-list" aria-label={accounts.find(item => item.id === selected).name + " history"}>
        <li className="wt-history-row">
          <span>Opening balance<span className="wt-caption"><time dir="ltr" dateTime={result.openedOn}>1 Jan</time></span></span>
          <strong data-money=""><bdi dir="ltr">{money(result.openingMinor)}</bdi></strong>
        </li>
        {result.entries.map(entry => (
          <li className="wt-history-row" key={entry.revision}>
            <span>{eventName(entry, report.labels)}
              <span className="wt-caption"><time dir="ltr" dateTime={entry.date}>{dateLabel.format(new Date(entry.date))}</time></span>
            </span>
            <span className="wt-history-amount" data-money="">
              <strong><bdi dir="ltr">{entry.amountMinor > 0 ? "+" : "−"}{money(Math.abs(entry.amountMinor))}</bdi></strong>
              <span className="wt-caption"><bdi dir="ltr">Balance {money(entry.balanceMinor)}</bdi></span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Statement({ account, balance }) {
  const { expected, difference, matches } = balance;
  return (
    <article className="wt-statement" aria-label={account.name}>
      <header>
        <span className="wt-leading"><Icon name={account.icon} /></span>
        <h2>{account.name}</h2>
        <span className="wt-statement-state" data-match={matches}>
          <Icon name={matches ? "check" : "search"} size={17} />
          {matches ? "Matched" : "Check balance"}
        </span>
      </header>
      <dl>
        <div><dt>Opening balance</dt><dd data-money="" dir="ltr">{money(account.openingMinor)}</dd></div>
        <div><dt>Calculated balance</dt><dd data-money="" dir="ltr">{money(expected)}</dd></div>
        <div><dt>Statement balance</dt><dd data-money="" dir="ltr">{money(account.closingMinor)}</dd></div>
      </dl>
      <p className="wt-statement-difference" data-match={matches}>
        {matches ? "Balances agree" :
          "Calculated balance is " + money(Math.abs(difference)) + (difference < 0 ? " above" : " below") + " the statement"}
      </p>
    </article>
  );
}

function Row({ item, entry, changed }) {
  const { group, row } = item;
  const incoming = group === "incomes";
  const kind = row.cashTreatment === "transfer" ? "Transfer" : row.cashTreatment === "refund" ? "Refund" :
    incoming ? "Income" : "Expense";
  const name = accounts.find(account => account.id === entry?.accountId)?.name;
  return (
    <li className="wt-account-row">
      <span className="wt-leading"><Icon name={kind === "Transfer" ? "money" : incoming ? "income" : "expense"} size={20} /></span>
      <span>{row.name}<span className="wt-caption"><bdi dir="auto">{Number(row.date.slice(-2))} Jan · {kind}</bdi></span></span>
      <span className="wt-account-name" data-pending={!entry}>{name || (changed ? "Review change" : "Unassigned")}</span>
      <strong data-money=""><bdi dir="ltr">{incoming ? "+" : "−"}{money(parsePaise(row.amount))}</bdi></strong>
    </li>
  );
}

export default function AccountPreview() {
  const [choice, setChoice] = useState("");
  const [updated, setUpdated] = useState(false);
  const [refundAccount, setRefundAccount] = useState("");
  const currentRefund = updated ? { ...refund, amount: 300 } : refund;
  const records = updated ? { ...profile, incomes: [salary, currentRefund, incoming] } : profile;
  const statements = updated ? [{ ...accounts[0], closingMinor: 5495000 }, accounts[1]] : accounts;
  const trial = { group: "expenses", row: grocery, accountId: choice };
  // Preserve the original decision until the changed row is explicitly reviewed.
  const assignments = decisions.map(item => item.row === refund && updated && refundAccount
    ? { ...item, row: currentRefund, accountId: refundAccount } : item);
  if (choice) assignments.push(trial);
  const review = reviewAccountMapping(records, statements, assignments);
  const { balances } = review.report;
  const differences = balances.filter(balance => !balance.matches).length;
  const pending = review.issues.length;
  const summary = review.ready ? "Both statements match" : pending ?
    (pending === 1 ? "1 record needs an account" : pending + " records need accounts") : differences + " statements differ";
  const rows = [trial, ...decisions.map(item => item.row === refund ? { ...item, row: currentRefund } : item)];
  const entries = new Map(review.entries.map(entry => [entry.id, entry]));
  function reset() {
    setChoice("");
    setUpdated(false);
    setRefundAccount("");
  }
  return (
    <main className="wt-account-review">
      <FinancePage title="Account review" action={<ThemePicker />}>
        <div className="wt-account-period">
          <span>January 2026 · INR · Sample data</span>
          <Button variant="tonal" onClick={() => { setUpdated(!updated); setRefundAccount(""); }}>
            {updated ? "Use original statement" : "Try updated refund"}
          </Button>
        </div>
        <section className="wt-account-trial" aria-label="Preview an account assignment">
          <div className="wt-account-instructions">
            <div role="status" aria-atomic="true">
              <h2><bdi>{summary}</bdi></h2>
              {updated && <p><bdi>The refund changed from ₹250 to ₹300. The Everyday statement rose by ₹50.
                {!refundAccount && " Choose an account for the updated refund."}</bdi></p>}
            </div>
            <p><bdi>{review.ready ? "See the running balances in account history below." :
              "Match both statements to see account history."} Nothing is saved.</bdi></p>
          </div>
          <div className="wt-account-fields">
            <Assignment label="Account for groceries" value={choice} onChange={setChoice} />
            {updated && <Assignment label="Account for refund" value={refundAccount} onChange={setRefundAccount} />}
            <Button variant="tonal" icon="reset" onClick={reset}>Reset</Button>
          </div>
        </section>
        <section className="wt-statements" aria-label="Statement balances">
          {statements.map((account, index) => <Statement key={account.id} account={account} balance={balances[index]} />)}
        </section>
        {review.ready && <AccountHistory report={sampleHistory(review, statements, rows)} />}
        <section className="wt-finance-section" aria-labelledby="mapping-title">
          <div className="wt-account-heading">
            <h2 id="mapping-title">Statement records</h2>
            <span><bdi>{review.entries.length} of {rows.length} assigned</bdi></span>
          </div>
          <ul className="wt-account-list">
            {rows.map(item => {
              const key = sourceKey(item.group, item.row);
              return <Row key={key} item={item} entry={entries.get(key)} changed={updated && item.row === currentRefund} />;
            })}
          </ul>
          <p className="wt-caption"><bdi>The two ₹5,000 entries form one transfer. It changes both account balances and stays out of income and spending.</bdi></p>
        </section>
      </FinancePage>
    </main>
  );
}
