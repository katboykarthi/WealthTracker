// 100% synthetic fixtures for Phase 2 (P1 daily use) UI tests and offline visual QA.
// Contains no real account details, personal data, or live API identifiers.

export const P2_CATEGORIES = [
  { id: "cat-groceries", kind: "expense", name: "Groceries", entryCount: 14, totalLabel: "₹12,450.00", isSystem: false },
  { id: "cat-utilities", kind: "expense", name: "Utilities & internet", entryCount: 4, totalLabel: "₹3,820.00", isSystem: false },
  { id: "cat-transit", kind: "expense", name: "Transit & fuel", entryCount: 9, totalLabel: "₹4,100.00", isSystem: true },
  { id: "cat-legacy", kind: "expense", name: "Old Travel Bucket", entryCount: 0, archived: true },
  { id: "cat-salary", kind: "income", name: "Salary", entryCount: 12, totalLabel: "₹7,80,000.00", isSystem: true },
  { id: "cat-dividend", kind: "income", name: "Dividends", entryCount: 6, totalLabel: "₹14,200.00", isSystem: false },
];

export const P2_RULES = [
  { id: "rule-1", pattern: "Fresh Market", direction: "expense", categoryId: "cat-groceries", categoryName: "Groceries", matchCount: 8, enabled: true },
  { id: "rule-2", pattern: "City Metro", direction: "expense", categoryId: "cat-transit", categoryName: "Transit & fuel", matchCount: 5, ambiguousCount: 2, enabled: true },
  { id: "rule-3", pattern: "Old Vendor", direction: "expense", categoryId: "cat-utilities", categoryName: "Utilities & internet", matchCount: 0, enabled: false },
];

export const P2_RULE_PREVIEW = {
  ambiguousCount: 1,
  rows: [
    { id: "mp-1", description: "Fresh Market #14", date: "2026-12-22", currentCategoryLabel: "Uncategorized", amountLabel: "−₹1,850.00", amountTone: "error", selected: true },
    { id: "mp-2", description: "Fresh Market Transit Kiosk", date: "2026-12-19", currentCategoryLabel: "Transit & fuel", conflictReason: "Matches both Fresh Market and Transit rules.", ambiguous: true, amountLabel: "−₹240.00", amountTone: "error", selected: false },
  ],
};

export const P2_BUDGET_OVERALL = {
  status: "within",
  spentLabel: "₹20,370.00",
  limitLabel: "₹35,000.00",
  remainingLabel: "₹14,630.00",
  percent: 58,
};

export const P2_CATEGORY_BUDGETS = [
  { categoryId: "cat-groceries", categoryName: "Groceries", status: "exceeded", spentLabel: "₹12,450.00", limitLabel: "₹10,000.00", refundLabel: "₹350.00", percent: 100, entryCount: 14 },
  { categoryId: "cat-utilities", categoryName: "Utilities & internet", status: "near", spentLabel: "₹3,820.00", limitLabel: "₹4,500.00", percent: 85, entryCount: 4 },
  { categoryId: "cat-transit", categoryName: "Transit & fuel", status: "within", spentLabel: "₹4,100.00", limitLabel: "₹8,000.00", percent: 51, entryCount: 9 },
  { categoryId: "cat-misc", categoryName: "Uncategorized", status: "unset", spentLabel: "₹0.00", entryCount: 0 },
];

export const P2_BUDGET_DRILLDOWN = {
  categoryId: "cat-groceries",
  categoryName: "Groceries",
  totalLabel: "₹12,450.00",
  entries: [
    { id: "bd-1", name: "Fresh Market Co.", date: "2026-12-22", accountName: "Everyday Savings", treatmentLabel: "Expense", amountLabel: "−₹1,850.00", amountTone: "error" },
    { id: "bd-2", name: "Returned produce credit", date: "2026-12-20", accountName: "Everyday Savings", treatmentLabel: "Refund netted", amountLabel: "+₹350.00", amountTone: "success" },
  ],
};

export const P2_RECURRING = [
  { id: "rec-1", name: "Home fiber broadband", direction: "expense", status: "pending", cadenceLabel: "Monthly", categoryName: "Utilities & internet", dueDate: "2026-12-28", accountName: "Everyday Savings", amountLabel: "₹1,180.00" },
  { id: "rec-2", name: "Sample Employer Payroll", direction: "income", status: "confirmed", cadenceLabel: "Monthly", categoryName: "Salary", dueDate: "2026-12-01", accountName: "Everyday Savings", amountLabel: "₹65,000.00" },
  { id: "rec-3", name: "Annual cloud backup", direction: "expense", status: "stopped", cadenceLabel: "Yearly", categoryName: "Utilities & internet", dueDate: "2026-11-10", amountLabel: "₹1,999.00" },
];

export const P2_ACTIVITY_ROWS = [
  { id: "act-1", name: "Fresh Market Co.", kindLabel: "Expense", kindTone: "error", categoryName: "Groceries", dateLabel: "2026-12-22", accountName: "Everyday Savings", reference: "UTR9981", amountLabel: "−₹1,850.00", amountTone: "error" },
  { id: "act-2", name: "Monthly brokerage transfer", kindLabel: "Transfer", kindTone: "info", dateLabel: "2026-12-18", accountName: "Everyday Savings", amountLabel: "₹42,500.00", amountTone: "muted" },
  { id: "act-3", name: "Cash coffee snack", kindLabel: "Expense", kindTone: "error", unlinked: true, dateLabel: "2026-12-17", amountLabel: "−₹180.00", amountTone: "error" },
];

export const P2_OVERLAP_ACCOUNTS = [
  { id: "oa-1", name: "Everyday Savings", currency: "INR", balanceLabel: "₹84,520.50", inclusion: "excluded", mappedAssetId: "", isDefault: true, isReserve: true, excludeFromAllocation: false },
  { id: "oa-2", name: "Emergency Reserve Cash", currency: "INR", balanceLabel: "₹2,50,000.00", inclusion: "conflict", mappedAssetId: "ca-1", conflictMessage: "Both the account balance and cash asset 'Liquid Bank FD Cash' appear in net worth. Confirm one source.", isDefault: false, isReserve: true, excludeFromAllocation: true },
  { id: "oa-3", name: "Global Brokerage Cash", currency: "USD", balanceLabel: "$4,250.00", inclusion: "counted", mappedAssetId: "ca-2", isDefault: false, isReserve: false, excludeFromAllocation: false },
];

export const P2_CASH_ASSETS = [
  { id: "ca-1", name: "Liquid Bank FD Cash", currency: "INR" },
  { id: "ca-2", name: "USD Brokerage Sweep", currency: "USD" },
];

export const P2_HOLDING_GROUPS = [
  {
    id: "hg-1",
    name: "Sample Tech Ltd",
    listing: "NSE:SAMPLETECH",
    valuationSource: "market",
    quantityLabel: "15 shares",
    quotedAt: "26 Dec 2026, 15:15 IST",
    valueLabel: "₹27,637.50",
    gainLabel: "+₹3,420.00",
    gainTone: "success",
    canLogDividend: true,
    lots: [
      { lotId: "lot-1a", label: "Lot #1 · Atlas India", date: "2026-04-12", accountName: "Atlas India", quantityLabel: "10 shares", costLabel: "₹16,000.00", valueLabel: "₹18,425.00", valuationSource: "market" },
      { lotId: "lot-1b", label: "Lot #2 · Horizon Demat", date: "2026-09-03", accountName: "Horizon Demat", quantityLabel: "5 shares", costLabel: "₹8,217.50", valueLabel: "₹9,212.50", valuationSource: "stale" },
    ],
  },
  {
    id: "hg-2",
    name: "Civic Infra Bond",
    valuationSource: "manual",
    quantityLabel: "2 units",
    quotedAt: "15 Dec 2026",
    valueLabel: "₹20,000.00",
    canLogDividend: false,
    lots: [
      { lotId: "lot-2a", label: "Manual holding", date: "2025-12-01", quantityLabel: "2 units", costLabel: "₹20,000.00", valueLabel: "₹20,000.00", valuationSource: "manual" },
    ],
  },
];

export const P2_DEPOSITS = [
  {
    id: "dep-1",
    name: "Northstar 12-Month RD",
    metaLabel: "7.0% p.a. · Quarterly compounding · Matures 2027-06-01",
    status: "active",
    statusLabel: "Estimated",
    paidLabel: "₹30,000.00",
    maturityEstimateLabel: "₹62,280.00",
    slots: [
      { id: "s1", label: "Oct 26", status: "paid" },
      { id: "s2", label: "Nov 26", status: "missed" },
      { id: "s3", label: "Dec 26", status: "upcoming" },
    ],
  },
];

export const P2_SIP_PLAN = {
  monthLabel: "December 2026",
  plannedTotalLabel: "₹25,000.00",
  paidSeparatelyLabel: "₹15,000.00",
  allocations: [
    { id: "sip-1", name: "Sample Index Direct", percent: 60, plannedLabel: "₹15,000.00", paid: true },
    { id: "sip-2", name: "Sample Short Debt Fund", percent: 40, plannedLabel: "₹10,000.00", paid: false },
  ],
};

export const P2_DEBTS = [
  {
    id: "debt-1",
    name: "Home Mortgage Loan",
    metaLabel: "8.4% fixed · Due 5th monthly",
    status: "matched",
    outstandingLabel: "₹18,40,000.00",
    principalLabel: "₹18,420.00",
    chargesLabel: "₹12,880.00",
    warning: "Principal repayment is excluded from spending totals so it is not double-counted.",
  },
];

export const P2_RECEIVABLES = [
  {
    id: "rcv-1",
    borrower: "Family bridge loan",
    metaLabel: "Issued 2026-06-01 · 0% interest",
    status: "partial",
    remainingLabel: "₹15,000.00",
    interestLabel: "₹0.00",
  },
];

export const P2_HEALTH = {
  sufficient: true,
  liquidLabel: "₹3,34,520.50",
  monthlySpendLabel: "₹45,000.00",
  runwayLabel: "7.4 months",
};

export const P2_GOALS = [
  {
    id: "g-1",
    name: "Emergency Reserve",
    targetLabel: "₹4,50,000.00",
    deadline: "2027-12-31",
    status: "progressing",
    percent: 74,
    fundingLabel: "Emergency Reserve Cash (single link)",
    inflationLabel: "6.0% p.a.",
    returnLabel: "6.5% p.a.",
    stepUpLabel: "5% yearly",
    duplicateFundingWarning: "Confirm that this linked account is not also summed in a separate manual goal.",
  },
  {
    id: "g-2",
    name: "Home Upgrade Fund",
    targetLabel: "₹12,00,000.00",
    status: "unfunded",
    percent: 0,
    fundingLabel: "Unlinked",
  },
];
