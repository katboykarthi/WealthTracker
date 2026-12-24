import { useState } from "react";
import { Button, SelectField } from "../../design-system/components/Controls";
import { FinancePage } from "../../design-system/components/Finance";
import Icon from "../../design-system/Icon";
import ThemePicker from "../settings/appearance/ThemePicker";
import { parsePaise } from "../../utils/amounts";
import { reviewAccountMapping, sourceKey } from "./mapping";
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

function Row({ item, entry }) {
  const { group, row } = item;
  const incoming = group === "incomes";
  const kind = row.cashTreatment === "transfer" ? "Transfer" : row.cashTreatment === "refund" ? "Refund" :
    incoming ? "Income" : "Expense";
  const name = accounts.find(account => account.id === entry?.accountId)?.name;
  return (
    <li className="wt-account-row">
      <span className="wt-leading"><Icon name={kind === "Transfer" ? "money" : incoming ? "income" : "expense"} size={20} /></span>
      <span>{row.name}<span className="wt-caption"><bdi dir="auto">{Number(row.date.slice(-2))} Jan · {kind}</bdi></span></span>
      <span className="wt-account-name" data-pending={!entry}>{name || "Unassigned"}</span>
      <strong data-money=""><bdi dir="ltr">{incoming ? "+" : "−"}{money(parsePaise(row.amount))}</bdi></strong>
    </li>
  );
}

export default function AccountPreview() {
  const [choice, setChoice] = useState("");
  const trial = { group: "expenses", row: grocery, accountId: choice };
  const review = reviewAccountMapping(profile, accounts, choice ? [...decisions, trial] : decisions);
  const { balances } = review.report;
  const differences = balances.filter(balance => !balance.matches).length;
  const summary = review.ready ? "Both statements match" : review.issues.length ?
    "1 record needs an account" : differences + " statements differ";
  const rows = [trial, ...decisions];
  const entries = new Map(review.entries.map(entry => [entry.id, entry]));
  return (
    <main className="wt-account-review">
      <FinancePage title="Account review" action={<ThemePicker />}>
        <div className="wt-account-period">January 2026 · INR · Sample data</div>
        <section className="wt-account-trial" aria-label="Preview an account assignment">
          <div>
            <div role="status" aria-atomic="true"><h2><bdi>{summary}</bdi></h2></div>
            <p><bdi>Try assigning the ₹1,850 grocery expense to see how the balances change. Nothing is saved.</bdi></p>
          </div>
          <SelectField label="Account for groceries" value={choice} onChange={event => setChoice(event.target.value)}>
            <option value="">Unassigned</option>
            {accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
          </SelectField>
          <Button variant="tonal" icon="reset" onClick={() => setChoice("")}>Reset</Button>
        </section>
        <section className="wt-statements" aria-label="Statement balances">
          {accounts.map((account, index) => <Statement key={account.id} account={account} balance={balances[index]} />)}
        </section>
        <section className="wt-finance-section" aria-labelledby="mapping-title">
          <div className="wt-account-heading">
            <h2 id="mapping-title">Statement records</h2>
            <span><bdi>{review.entries.length} of {rows.length} assigned</bdi></span>
          </div>
          <ul className="wt-account-list">
            {rows.map(item => {
              const key = sourceKey(item.group, item.row);
              return <Row key={key} item={item} entry={entries.get(key)} />;
            })}
          </ul>
          <p className="wt-caption"><bdi>The two ₹5,000 entries form one transfer. It changes both account balances and stays out of income and spending.</bdi></p>
        </section>
      </FinancePage>
    </main>
  );
}
