import { parseEntryDate } from "../../utils/dateFilters";

export function ledgerId(id) {
  return typeof id === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id);
}

// Reserve one deterministic key for the compensating event.
export function transferId(id) {
  return ledgerId(id) && id.length <= 78 && !id.startsWith("r-");
}

export function calendarDay(day) {
  return typeof day === "string" && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(day) && Boolean(parseEntryDate({ date: day }));
}
