// These flags come from the same valuation projection as the summary.
export const holdingFilters = [
  { id: "plans", label: "Monthly plans", icon: "calendar", matches: row => Boolean(row.monthlyPlan) },
  { id: "review", label: "Price review", icon: "calendar", matches: row => row.review },
  { id: "estimated", label: "Estimated", icon: "timeline", matches: row => row.estimated },
  { id: "imported", label: "Imported", icon: "history", matches: row => Boolean(row.holdingImport) },
  { id: "invalid", label: "Missing value", matches: row => row.value == null },
];
