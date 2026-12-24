import { equal } from "../../services/database/equal";
import { parseEntryDate } from "../../utils/dateFilters";

function checked(amount) {
  if (!Number.isSafeInteger(amount)) throw Error("Invalid or unsafe minor amount");
  return amount;
}

// All values must already be expressed in the same currency and scale.
// A positive difference means the statement closed above our calculation.
export function checkBalance(opening, closing, credits, debits) {
  if (checked(credits) < 0 || checked(debits) < 0) throw Error("Expected positive credit and debit totals");
  const expected = checked(checked(opening) + (credits - debits));
  const difference = checked(checked(closing) - expected);
  return { expected, difference, matches: difference === 0 };
}

function validId(id) {
  return Number.isSafeInteger(id) || (typeof id === "string" && id.trim() !== "");
}

function validDate(date) {
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && Boolean(parseEntryDate({ date }));
}

// Read-only ledger rehearsal. Callers must provide stable account IDs and
// explicit pairs. Statement nicknames and bank references are insufficient.
export function reconcileAccounts(accounts, entries) {
  const byId = new Map();
  const scales = new Map();
  const transfers = new Map();
  for (const account of accounts) {
    const { id, currency, scale, from, through } = account;
    if (!validId(id) || byId.has(id)) throw Error("Missing or repeated account ID");
    if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency) ||
        !Number.isInteger(scale) || scale < 0 || scale > 4 ||
        (scales.has(currency) && scales.get(currency) !== scale)) throw Error("Inconsistent currency or scale");
    if (!validDate(from) || !validDate(through) || through < from) throw Error("Invalid statement period");
    scales.set(currency, scale);
    byId.set(id, { account, events: new Map(), credits: 0, debits: 0 });
  }

  for (const entry of entries) {
    const { accountId, id, amountMinor, date, kind, currency, scale, transferId } = entry;
    const state = byId.get(accountId);
    if (!state || !validId(id)) throw Error("Unknown account or missing event ID");
    const { account, events } = state;
    if (events.has(id)) {
      if (!equal(events.get(id), entry)) throw Error("Changed event replay");
      continue;
    }
    if (currency !== account.currency || scale !== account.scale) throw Error("Posting unit mismatch");
    if (!validDate(date) || date < account.from || date > account.through) throw Error("Posting outside statement");
    if (!checked(amountMinor)) throw Error("Zero posting");
    if (kind === "transfer") {
      if (!validId(transferId)) throw Error("Missing transfer ID");
      const legs = transfers.get(transferId) || [];
      legs.push(entry);
      transfers.set(transferId, legs);
    } else if (transferId !== undefined ||
        (amountMinor > 0 ? !["income", "refund"].includes(kind) : kind !== "expense")) {
      throw Error("Invalid posting direction or kind");
    }
    events.set(id, entry);
    if (amountMinor > 0) state.credits = checked(state.credits + amountMinor);
    else state.debits = checked(state.debits - amountMinor);
  }

  const unpaired = [];
  for (const [id, legs] of transfers) {
    const [a, b] = legs;
    if (legs.length !== 2 || a.accountId === b.accountId || a.currency !== b.currency ||
        a.amountMinor !== -b.amountMinor) unpaired.push(id);
  }
  const balances = Array.from(byId.values(), ({ account, credits, debits, events }) => ({
    id: account.id, currency: account.currency, scale: account.scale, count: events.size, credits, debits,
    ...checkBalance(account.openingMinor, account.closingMinor, credits, debits),
  }));
  return { balances, unpaired, reconciled: balances.length > 0 && !unpaired.length && balances.every(row => row.matches) };
}
