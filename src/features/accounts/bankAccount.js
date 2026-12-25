import { display, minor, scales } from "./book";
import { calendarDay } from "./identity";

// Keep version 1 events readable by existing clients. The account ID is the
// only identity. The group is a display label, never an import match key.
const prefix = "Bank · ";
const suffix = " · •••• ";
const accountTypes = { savings: "Savings", current: "Current" };

export function bankDetails(row) {
  if (!row || !["Savings", "Current"].includes(row.type) || !row.group.startsWith(prefix)) return null;
  const [bankName, lastFour = "", ...extra] = row.group.slice(prefix.length).split(suffix);
  if (!bankName || extra.length || (lastFour && !/^\d{4}$/.test(lastFour))) return null;
  return { bankName, lastFour, nickname: row.name, accountType: row.type.toLowerCase(),
    currency: row.currency, balanceDate: row.date,
    openingBalance: display(row.history[0].delta, row.currency).split(" ")[1].replace("−", "-") };
}

export function bankEvent(input, today, account = null) {
  const errors = {};
  const { bankName, nickname, lastFour, accountType, currency, openingBalance, balanceDate } = input;
  const group = prefix + bankName + (lastFour ? suffix + lastFour : "");
  const sensitive = /(?:\d[ -]?){6}/;
  if (!bankName || group.length > 80 || bankName.includes("••••") || sensitive.test(bankName)) {
    errors.bankName = "Enter a shorter bank name without account numbers.";
  }
  if (nickname.length > 80 || sensitive.test(nickname)) errors.nickname = "Use a short nickname without account numbers.";
  if (lastFour && !/^\d{4}$/.test(lastFour)) errors.lastFour = "Enter exactly four digits or leave blank.";
  if (!Object.hasOwn(accountTypes, accountType) || !Object.hasOwn(scales, currency)) {
    return { errors, error: "Choose a supported account type and currency." };
  }
  const data = { name: nickname || bankName + (lastFour ? " •••• " + lastFour : ""), group,
    type: accountTypes[accountType] };
  if (account) {
    if (!bankDetails(account) || currency !== account.currency) return { errors, error: "Check the original account." };
    Object.assign(data, { kind: "edit", date: today, account: account.id });
  } else {
    if (!calendarDay(balanceDate) || balanceDate > today) errors.balanceDate = "Choose a valid date no later than today.";
    try {
      Object.assign(data, { kind: "open", date: balanceDate, currency, value: minor(openingBalance, currency) });
    } catch (error) { errors.openingBalance = error.message; }
  }
  return Object.keys(errors).length ? { errors, error: "Check the highlighted fields." } : { data, errors };
}
