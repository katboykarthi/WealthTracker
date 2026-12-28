import { calendarDay, ledgerId } from "./identity";
import { cashUnit } from "../money/cashFlow";
import { frequencies, repeatId, scheduledMonth, weeklyDates, weekKey } from "../money/occurrences";
import { equal } from "../../services/database/equal";
import { parsePaise } from "../../utils/amounts";
import { accountLocale, quote, scales } from "./fx";

export function planMonthEnd(month) {
  return new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).toISOString().slice(0, 10);
}

export function recurringDate(start, month) {
  const target = month + start.slice(7);
  const end = planMonthEnd(month);
  return target > end ? end : target;
}

export function monthlyTemplates({ templates, posted, skippedWeeks }, month, currency) {
  return [...templates.values()].filter(row => row.currency === currency).map(row => {
    if (row.weekly) {
      const weeks = weeklyDates(row.date, month).map(date => {
        const key = weekKey(row.id, date);
        return { date, key, confirmed: posted.has(key), skipped: skippedWeeks.has(key) };
      });
      return { row, weeks, suggested: weeks.find(item => !item.confirmed && !item.skipped)?.date };
    }
    const confirmed = posted.has(row.id + month);
    const pending = !confirmed && scheduledMonth(row, month);
    return { row, confirmed, suggested: pending ? recurringDate(row.date, month) : null };
  }).sort((a, b) => (a.suggested ?? "last").localeCompare(b.suggested ?? "last"));
}

export function pendingTotals(templates) {
  const totals = { count: 0, incomes: 0, expenses: 0 };
  for (const { row, suggested, weeks } of templates) {
    if (!suggested) continue;
    const count = weeks ? weeks.filter(item => !item.confirmed && !item.skipped).length : 1;
    totals.count += count;
    totals[row.group] += row.value * count;
  }
  return totals;
}

export const types = ["Savings", "Current", "Cash", "Wallet", "Credit card", "Investment", "Brokerage",
  "Foreign currency", "Custom"];
export { scales };
export const emptyBook = Object.freeze({ version: 1, events: Object.freeze([]) });

function requireValue(condition, message = "Invalid account history.") {
  if (!condition) throw Object.assign(Error(message), { code: "book-invalid" });
}

function amount(value) {
  requireValue(Number.isSafeInteger(value) && !Object.is(value, -0), "Check the amount and currency precision.");
  return value;
}

function balanceOn(account, date) {
  return account.history.reduce((sum, item) => item.postingDate <= date ? amount(sum + item.delta) : sum, 0);
}

export function historyMonth(account, month) {
  const entries = account.history.filter(item => item.postingDate.startsWith(month + "-"));
  try {
    const opening = account.date.startsWith(month + "-")
      ? account.history[0].delta : balanceOn(account, month + "-00");
    let credits = 0;
    let debits = 0;
    for (const { event, delta } of entries) {
      if (event.kind === "open") continue;
      if (delta > 0) credits = amount(credits + delta);
      if (delta < 0) debits = amount(debits - delta);
    }
    const net = credits - debits;
    return { entries, opening, credits, debits, net, closing: amount(opening + net) };
  } catch {
    return { entries, opening: null, closing: null };
  }
}

export function accountStatement(account, month, describe) {
  const { entries, opening, closing, credits, debits, net } = historyMonth(account, month);
  let balance = amount(opening);
  // Backdated postings need a fresh running balance. Keep ledger order on the same day.
  const transactions = entries.filter(item => item.delta && item.event.kind !== "open")
    .sort((a, b) => a.postingDate.localeCompare(b.postingDate))
    .map(({ event, postingDate, delta }) => {
      balance = amount(balance + delta);
      return { date: postingDate, kind: event.kind, description: describe(event),
        amountMinor: delta, balanceMinor: balance };
    });
  requireValue(balance === closing);
  return { format: "wealthtracker-statement-v1", account: account.name, month,
    currency: account.currency, scale: scales[account.currency], openingMinor: opening,
    creditsMinor: credits, debitsMinor: debits, netMinor: net, closingMinor: closing, transactions };
}

export function statementPreview(account, date, closing) {
  const { currency } = account;
  const balance = balanceOn(account, date);
  const expected = display(balance, currency);
  if (!closing.trim()) return expected;
  const difference = amount(minor(closing, currency) - balance);
  if (!difference) return expected + ". Statement matches.";
  return expected + ". Statement is " + display(Math.abs(difference), currency) +
    (difference > 0 ? " higher." : " lower.");
}

export function minor(raw, currency) {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(raw).trim());
  const scale = scales[currency];
  requireValue(Number.isInteger(scale) && match && (match[3]?.length ?? 0) <= scale,
    "Enter an amount in " + currency + " with up to " + scale + " decimal places.");
  return amount(Number(match[1] + match[2] + (match[3] || "").padEnd(scale, "0")));
}

export function displayAccount(value, currency) {
  return display(value, currency, accountLocale(currency));
}

export function display(value, currency, groupingLocale) {
  const scale = scales[currency];
  const text = String(Math.abs(amount(value))).padStart(scale + 1, "0");
  const whole = scale ? text.slice(0, -scale) : text;
  // Group only the integer digits so the original minor units remain exact.
  const digits = groupingLocale ? Number(whole).toLocaleString(groupingLocale) : whole;
  return currency + " " + (value < 0 ? "−" : "") + digits + (scale ? "." + text.slice(-scale) : "");
}

function label(text, optional = false) {
  return typeof text === "string" && (optional || Boolean(text.trim())) && text.length <= 80;
}

function fields(row, expected) {
  return Object.keys(row).length === expected.length && expected.every(key => Object.hasOwn(row, key));
}

export function cashKey(group, id) {
  return JSON.stringify([group, id]);
}

// A typed source identity survives reordering. Ambiguous IDs and transfers
// cannot be linked by guessing. A changed source requires an explicit undo.
export function availableCash(profile, existingLinks) {
  const result = new Map();
  for (const group of ["incomes", "expenses"]) {
    for (const row of profile[group] ?? []) {
      if (!row || !(Number.isSafeInteger(row.id) || (typeof row.id === "string" && row.id.trim()))) continue;
      const key = cashKey(group, row.id);
      if (result.has(key)) {
        result.set(key, null);
        continue;
      }
      result.set(key, null);
      // Only readers validating an existing statement posting supply links.
      // A reporting exclusion must never make a new payment or loan link eligible.
      const postedTransfer = row.cashTreatment === "transfer" && existingLinks?.has(key) &&
        row.statement?.batchId && row.statement.account?.trim?.() && row.month === row.date?.slice?.(0, 7) &&
        cashUnit(row) === "INR";
      if (!calendarDay(row.date) || (!postedTransfer && ![undefined, "standard", ...(group === "incomes" ? ["refund"] : [])]
        .includes(row.cashTreatment))) continue;
      const currency = cashUnit(row);
      try {
        const value = minor(row.amount, currency);
        if (value > 0) result.set(key, { key, group, sourceId: row.id, date: row.date, currency,
          value: group === "incomes" ? value : -value, refund: row.cashTreatment === "refund" });
      } catch { /* Keep malformed amounts out of posting choices. */ }
    }
  }
  return result;
}

// Keep display data separate from the exact fields persisted in link events.
export function cashLabels(profile, sources) {
  const labels = new Map();
  for (const group of ["incomes", "expenses"]) {
    for (const row of profile[group] ?? []) {
      const key = cashKey(group, row?.id);
      if (!sources.get(key)) continue;
      const reference = row.statement?.reference;
      labels.set(key, [row.name, reference && "Ref " + reference].filter(Boolean).join(" / "));
    }
  }
  return labels;
}

export function earliestReversalDay(event) {
  return event.kind === "transfer" && event.creditDate > event.date ? event.creditDate : event.date;
}

export function tradeAmount(side, gross, fee) {
  requireValue(["buy", "sell"].includes(side) && amount(gross) > 0 && amount(fee) >= 0);
  return amount((side === "buy" ? -gross : gross) - fee);
}

export function readBook(book = emptyBook) {
  requireValue(book && fields(book, ["version", "events"]) && book.version === 1 && Array.isArray(book.events));
  const accounts = new Map();
  const events = new Map();
  const linked = new Map();
  const tradeLinks = new Map();
  const undone = new Set();
  const budgets = new Map();
  const templates = new Map();
  const posted = new Set();
  const skippedWeeks = new Set();
  for (const event of book.events) {
    requireValue(event && ledgerId(event.id) && !events.has(event.id) && calendarDay(event.date));
    const { id, kind, date, account, value, currency, group, name, type } = event;
    const exact = (...keys) => requireValue(fields(event, ["kind", "id", "date", ...keys]));
    const active = (key, postingDate = date) => {
      const row = accounts.get(key);
      requireValue(row && !row.archived && postingDate >= row.date, "Choose an active account open on this date.");
      return row;
    };
    function post(key, delta, postingDate = date) {
      const row = active(key, postingDate);
      row.balance = amount(row.balance + amount(delta));
      row.history.push({ event, postingDate, delta, balance: row.balance });
    }
    switch (kind) {
      case "open":
      case "edit": {
        requireValue(label(name) && label(group, true) && types.includes(type), "Check the account name, type and group.");
        requireValue(![...accounts.values()].some(row => (kind === "open" || row.id !== account) &&
          row.name.trim().toLowerCase() === name.trim().toLowerCase()), "Choose a distinct account name.");
        if (kind === "open") {
          exact("name", "group", "type", "value", "currency");
          requireValue(Object.hasOwn(scales, currency));
          accounts.set(id, { id, name, group, type, currency, date, archived: false, balance: 0, history: [] });
          post(id, value);
        } else {
          exact("name", "group", "type", "account");
          Object.assign(active(account), { name, group, type });
          post(account, 0);
        }
        break;
      }
      case "archive":
      case "reopen": {
        exact("account");
        const row = accounts.get(account);
        requireValue(row && row.archived === (kind === "reopen"));
        row.archived = false;
        post(account, 0);
        row.archived = kind === "archive";
        break;
      }
      case "transfer": {
        const dated = Object.hasOwn(event, "creditDate");
        const quoted = Object.hasOwn(event, "fx");
        exact("account", "to", "value", "received", "note", ...(dated ? ["creditDate"] : []), ...(quoted ? ["fx"] : []));
        const creditDate = dated ? event.creditDate : date;
        requireValue(calendarDay(creditDate), "Check the date the transfer was credited.");
        const source = active(account);
        const target = active(event.to, creditDate);
        requireValue(account !== event.to && amount(value) > 0 && amount(event.received) > 0 &&
          (source.currency !== target.currency || value === event.received) && label(event.note, true),
        "Choose two different accounts and positive amounts.");
        if (quoted) {
          const fx = event.fx;
          requireValue(fx && equal(fx, quote(value, source.currency, target.currency,
            fx.rate, fx.source, fx.date, earliestReversalDay(event))), "Check the saved exchange rate and rounding.");
        }
        post(account, -value);
        post(event.to, event.received, creditDate);
        break;
      }
      case "trade": {
        exact("account", "assetId", "name", "side", "grossMinor", "feeMinor", "value", "currency");
        requireValue((Number.isSafeInteger(event.assetId) ||
          (typeof event.assetId === "string" && event.assetId.trim())) &&
          typeof name === "string" && name.trim() && name.length <= 255 &&
          ["INR", "USD"].includes(currency) && active(account).currency === currency &&
          value === tradeAmount(event.side, event.grossMinor, event.feeMinor),
        "Check the stock trade and account currency.");
        post(account, value);
        tradeLinks.set(id, event);
        break;
      }
      case "adjust":
        exact("account", "value", "note");
        requireValue(label(event.note) && value !== 0, "Enter a nonzero adjustment and a reason.");
        post(account, value);
        break;
      case "check": {
        exact("account", "value");
        const row = active(account);
        const asOf = balanceOn(row, date);
        requireValue(amount(value) === asOf, "Statement differs. Balance on that day was " + display(asOf, row.currency) + ".");
        post(account, 0);
        break;
      }
      case "link": {
        exact("account", "group", "sourceId", "value", "currency", "refund", "key");
        const key = cashKey(group, event.sourceId);
        requireValue((Number.isSafeInteger(event.sourceId) || (typeof event.sourceId === "string" && event.sourceId.trim())) &&
          event.key === key && typeof event.refund === "boolean" && currency === active(account).currency &&
          (group === "incomes" ? value > 0 : group === "expenses" && !event.refund && value < 0) && !linked.has(key),
        "This record is already linked or does not match the account.");
        post(account, value);
        linked.set(key, event);
        break;
      }
      case "undo": {
        exact("original");
        const prior = events.get(event.original);
        requireValue(prior && ["adjust", "transfer", "link", "trade"].includes(prior.kind) && !undone.has(prior.id) &&
          date >= earliestReversalDay(prior), "This entry cannot be reversed on that date.");
        if (prior.kind === "transfer") {
          post(prior.account, prior.value);
          post(prior.to, -prior.received);
        } else post(prior.account, prior.value === 0 ? 0 : -prior.value);
        if (prior.kind === "link") linked.delete(prior.key);
        if (prior.kind === "trade") tradeLinks.delete(prior.id);
        undone.add(prior.id);
        break;
      }
      case "budget":
        exact("currency", "value");
        requireValue(Object.hasOwn(scales, currency) && amount(value) >= 0);
        budgets.set(currency + date.slice(0, 7), value);
        break;
      case "template":
        exact("currency", "value", "name", "group", ...(event.weekly === true ? ["weekly"]
          : Object.hasOwn(event, "intervalMonths") ? ["intervalMonths"] : []));
        if (Object.hasOwn(event, "intervalMonths")) {
          requireValue(event.intervalMonths > 1 && frequencies.has(event.intervalMonths), "Choose a supported frequency.");
        }
        requireValue(label(name) && ["incomes", "expenses"].includes(group) && scales[currency] === 2 &&
          amount(value) > 0 && parsePaise(value / 100) === value, "Enter a name and a valid positive amount.");
        templates.set(id, event);
        break;
      case "stop":
        exact("template");
        requireValue(templates.delete(event.template));
        break;
      case "skipWeek":
      case "repeat": {
        const template = templates.get(event.template);
        if (template?.weekly) {
          exact("template", ...(kind === "repeat" ? ["weekly"] : []));
          const key = weekKey(template.id, date);
          requireValue((kind === "skipWeek" || event.weekly === true) &&
            weeklyDates(template.date, date.slice(0, 7)).includes(date) &&
            !posted.has(key) && !skippedWeeks.has(key), "Choose a scheduled week that is still pending.");
          (kind === "repeat" ? posted : skippedWeeks).add(key);
          break;
        }
        exact("template");
        requireValue(kind === "repeat");
        const key = event.template + date.slice(0, 7);
        requireValue(template && date >= template.date && scheduledMonth(template, date) && !posted.has(key),
          "Choose a scheduled month that has not been posted.");
        posted.add(key);
        break;
      }
      default: requireValue(false);
    }
    events.set(id, event);
  }
  return { accounts, linked, tradeLinks, undone, budgets, templates, posted, skippedWeeks };
}

export function matchesSource(event, sources) {
  const { account, id, kind, ...source } = event;
  return equal(sources.get(event.key), source);
}

// A new payment uses the same signed amounts and typed keys as a later link.
export function paymentLink(group, entry, account, id) {
  const source = availableCash({ [group]: [entry] }).get(cashKey(group, entry.id));
  requireValue(source, "Check the payment amount, date and currency.");
  return { ...source, kind: "link", account, id };
}

export function bookPatch(profile, event) {
  requireValue(event.kind !== "trade", "Save stock cash entries together with the trade.");
  const book = profile.accountBook === undefined ? emptyBook : profile.accountBook;
  const before = readBook(book);
  const existing = book.events.find(item => item.id === event.id);
  if (existing && equal(existing, event)) return {};
  const accountBook = { version: 1, events: [...book.events, event] };
  readBook(accountBook);
  const patch = { accountBook };
  if (event.kind === "link") requireValue(matchesSource(event, availableCash(profile)), "The cash record changed. Refresh first.");
  if (event.kind === "repeat") {
    const template = before.templates.get(event.template);
    const rows = profile[template.group] ?? [];
    const month = event.date.slice(0, 7);
    const id = repeatId(event);
    requireValue(!rows.some(row => row.id === id));
    patch[template.group] = [...rows, { id, name: template.name, currency: template.currency,
      amount: template.value / 100, month, date: event.date }];
  }
  return patch;
}
