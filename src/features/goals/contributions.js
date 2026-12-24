import { parsePaise } from "../../utils/amounts";
import { parseEntryDate } from "../../utils/dateFilters";
import { SECURITY_SETTINGS } from "../../constants";

export function localDay(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")].join("-");
}

export function canAdjust(goal, currency) {
  return currency === "INR" && (!goal.currency || goal.currency === currency) &&
    ["manual", "savings"].includes(goal.trackBy ?? "manual");
}

// Manual balances already include past contributions. Store the new balance
// for legacy readers and the change alongside it, never sum them on read.
export function adjustGoal(goal, { amount, direction, date, id, currency }, today = localDay()) {
  if (!canAdjust(goal, currency)) return { error: "Choose a manual or savings goal in INR." };
  const events = goal.savingsEvents === undefined ? [] : goal.savingsEvents;
  if (!Array.isArray(events) || events.some(event => !validEvent(event))) {
    return { error: "Review the saved contribution history before changing this balance." };
  }
  if (!id || typeof id !== "string" || events.some(event => event.id === id)) {
    return { error: "This change has already been recorded." };
  }
  if (!validDate(date) || date > today) return { error: "Choose a valid date up to today." };
  const balance = goal.manualCurrent ?? goal.current ?? 0;
  const before = typeof balance === "number" || typeof balance === "string" ? parsePaise(balance) : null;
  if (before === null) return { error: "Edit the goal to correct its current balance first." };
  const minor = typeof amount === "string" ? parsePaise(amount) : null;
  if (!minor || !["add", "withdraw"].includes(direction)) {
    return { error: "Enter a positive amount with up to two decimal places." };
  }
  const delta = direction === "add" ? minor : -minor;
  const after = before + delta;
  if (after < 0) return { error: "You can’t withdraw more than the current balance." };
  if (after > SECURITY_SETTINGS.MAX_VALUE * 100) return { error: "The resulting balance is too large." };
  const event = { id, date, currency, amountMinor: delta, balanceMinor: after };
  return { updated: { ...goal, current: after / 100, manualCurrent: after / 100, savingsEvents: [...events, event] } };
}

function validDate(date) {
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && Boolean(parseEntryDate({ date }));
}

export function validEvent(event) {
  return typeof event?.id === "string" && Boolean(event.id) && event.currency === "INR" &&
    validDate(event.date) && Number.isSafeInteger(event.amountMinor) && event.amountMinor !== 0 &&
    Number.isSafeInteger(event.balanceMinor) && event.balanceMinor >= 0;
}
