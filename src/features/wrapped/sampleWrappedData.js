// Synthetic fixture only — never derived from any real account or statement.
export const SAMPLE_WRAPPED_2026 = {
  year: 2026,
  currency: "INR",
  hasEnoughData: true,
  netWorth: {
    startLabel: "₹12,40,000.00",
    endLabel: "₹16,85,500.00",
    changeLabel: "+₹4,45,500.00",
    changePctLabel: "+35.9%",
    direction: "up",
    points: [1240, 1275, 1320, 1300, 1390, 1425, 1480, 1510, 1555, 1590, 1640, 1685.5],
  },
  cashFlow: {
    incomeLabel: "₹14,20,000.00",
    expenseLabel: "₹8,66,200.00",
    netLabel: "+₹5,53,800.00",
    savingsRatePct: 39,
    incomeRatioPct: 62,
    topMonthLabel: "October 2026",
  },
  allocation: {
    topCategory: { label: "Mutual Funds", sharePct: 48 },
    shiftLabel: "Mutual Funds grew +6 pp while Cash declined -4 pp.",
    slices: [
      { label: "Mutual Funds", sharePct: 48, colorToken: "var(--md-sys-color-chart0)" },
      { label: "Stocks & Equity", sharePct: 31, colorToken: "var(--md-sys-color-chart1)" },
      { label: "Fixed Deposits", sharePct: 21, colorToken: "var(--md-sys-color-chart2)" },
    ],
  },
  topCategories: [
    { label: "Housing & Rent", amountLabel: "₹3,36,000.00", sharePct: 39 },
    { label: "Groceries & Dining", amountLabel: "₹1,64,500.00", sharePct: 19 },
    { label: "Travel & Transport", amountLabel: "₹95,200.00", sharePct: 11 },
  ],
  goals: {
    completedCount: 2,
    totalCount: 3,
    highlightLabel: "Emergency fund reached 100% in August 2026.",
  },
  streaks: {
    snapshotsSaved: 11,
    activeMonths: 12,
  },
};

export const SAMPLE_WRAPPED_EMPTY = {
  year: 2026,
  currency: "INR",
  hasEnoughData: false,
};
