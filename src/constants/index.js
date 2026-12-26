// Application Constants

export const CURRENCIES = [
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "USD", symbol: "USD ", name: "US Dollar" },
];

export const ASSET_TYPES = [
  { id: "stocks", label: "Stocks & Equity", icon: "up", color: "#22c55e" },
  { id: "mutual_funds", label: "Mutual Funds", icon: "wealth", color: "#3b82f6" },
  { id: "real_estate", label: "Real Estate", icon: "home", color: "#f97316" },
  { id: "gold", label: "Gold & Silver", icon: "metal", color: "#eab308" },
  { id: "fd", label: "FD & RD", icon: "savings", color: "#8b5cf6" },
  { id: "bonds", label: "Bonds", icon: "bonds", color: "#06b6d4" },
  { id: "crypto", label: "Crypto", icon: "coin", color: "#f59e0b" },
  { id: "epf", label: "EPF / PPF / NPS", icon: "shield", color: "#10b981" },
  { id: "cash", label: "Cash & Savings", icon: "wallet", color: "#64748b" },
  { id: "other", label: "Other", icon: "box", color: "#94a3b8" },
];

export const LIABILITY_TYPES = [
  { id: "home_loan", label: "Home Loan", icon: "🏠" },
  { id: "car_loan", label: "Car Loan", icon: "🚗" },
  { id: "personal_loan", label: "Personal Loan", icon: "💳" },
  { id: "credit_card", label: "Credit Card", icon: "💳" },
  { id: "education_loan", label: "Education Loan", icon: "🎓" },
  { id: "other", label: "Other Debt", icon: "📋" },
];

export const NAV_ITEMS = [
  { section: "Overview", items: [{ id: "dashboard", label: "Dashboard", icon: "⊞" }] },
  {
    section: "Wealth",
    items: [
      { id: "assets", label: "Assets", icon: "🏛" },
      { id: "liabilities", label: "Liabilities", icon: "💳" },
      { id: "networth", label: "Net Worth", icon: "📈" },
    ],
  },
  {
    section: "Money",
    items: [
      { id: "income", label: "Income", icon: "💼" },
      { id: "expenses", label: "Expenses", icon: "🛒" },
      { id: "insights", label: "Insights", icon: "📊" },
      { id: "accounts", label: "Accounts", icon: "wallet" },
    ],
  },

  {
    section: "Plan",
    items: [
      { id: "goals", label: "Goals", icon: "🎯" },
      { id: "allocation", label: "Allocation", icon: "🕐" },
    ],
  },
  {
    section: "Tools",
    items: [
      { id: "import", label: "Import", icon: "📥" },
    ],
  },
];

export const GOAL_ICONS = ["🎯", "🏠", "🚗", "✈️", "🎓", "💍", "🌏", "💼", "🏖️"];

export const SECURITY_SETTINGS = {
  MAX_INPUT_LENGTH: 255,
  MIN_VALUE: 0,
  MAX_VALUE: 999999999999,
  ALLOWED_CURRENCIES: CURRENCIES.map(item => item.code),
  SESSION_TIMEOUT: 30 * 60 * 1000, // 30 minutes
};
