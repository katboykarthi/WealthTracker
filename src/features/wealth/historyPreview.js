import { calendarDay, localDay } from "./calendar";
import { scales } from "../accounts/fx";
import { parsePaise } from "../../utils/amounts";

function snapshotDay(row) {
  const stamp = row.timestamp || row.createdAt || row.dateTime;
  if (!stamp && calendarDay(row.date)) return row.date;
  const date = new Date(stamp || row.date);
  return Number.isFinite(date.getTime()) ? localDay(date) : null;
}

// Review only. No holding-level inference, snapshot insertion or replacement.
export function historyPreview(draft, snapshots, primary, today = localDay()) {
  const { currency, date } = draft;
  const fieldErrors = {};
  if (!calendarDay(date) || date >= today) fieldErrors.date = "Choose a date before today.";
  if (typeof currency !== "string" || scales[currency] !== 2) fieldErrors.currency = "Choose a two-decimal currency.";
  const assetsMinor = parsePaise(draft.assets);
  const unknown = draft.liabilitiesUnknown === true;
  const liabilitiesMinor = unknown ? null : parsePaise(draft.liabilities);
  if (assetsMinor === null) fieldErrors.assets = "Enter a nonnegative total with up to two decimals.";
  if (!unknown && liabilitiesMinor === null) fieldErrors.liabilities = "Enter a total or mark liabilities unknown.";
  const source = typeof draft.source === "string" ? draft.source.trim() : "";
  if (!source || source.length > 120 || /\p{Cc}/u.test(source)) fieldErrors.source = "Describe the source in 1 to 120 characters.";
  const sameDayCount = fieldErrors.date || fieldErrors.currency ? 0 : snapshots.filter(row =>
    (row.currency || primary) === currency && snapshotDay(row) === date).length;
  const preview = Object.keys(fieldErrors).length ? null : {
    date, currency, source, assetsMinor, liabilitiesMinor,
    netMinor: unknown ? null : assetsMinor - liabilitiesMinor,
  };
  return { fieldErrors, sameDayCount, preview };
}

export function pastSnapshot(id, preview) {
  const { date, currency, source, assetsMinor, liabilitiesMinor, netMinor } = preview;
  return { id, date, currency, source, assetsMinor, liabilitiesMinor, historical: true,
    value: netMinor === null ? null : netMinor / 100 };
}

export function validPastSnapshot(row) {
  const { date, currency, source, assetsMinor, liabilitiesMinor, value } = row;
  const valid = amount => Number.isSafeInteger(amount) && amount >= 0 && parsePaise(amount / 100) === amount;
  return Object.keys(row).length === 8 && row.historical === true && typeof row.id === "string" &&
    Boolean(row.id.trim()) && Boolean(calendarDay(date)) && typeof currency === "string" && scales[currency] === 2 &&
    typeof source === "string" && source.length > 0 && source.length <= 120 && source === source.trim() &&
    !/\p{Cc}/u.test(source) && valid(assetsMinor) &&
    (liabilitiesMinor === null ? value === null : valid(liabilitiesMinor) && value === (assetsMinor - liabilitiesMinor) / 100);
}
