// Presentation-only metadata mapping account types to licensed Material Symbols Rounded names.
export const ACCOUNT_TYPE_META = {
  savings: { label: "Savings", icon: "savings" },
  current: { label: "Current", icon: "wealth" },
  checking: { label: "Current", icon: "wealth" },
  cash: { label: "Cash", icon: "payments" },
  wallet: { label: "Wallet", icon: "wallet" },
  credit_card: { label: "Credit card", icon: "card" },
  "credit card": { label: "Credit card", icon: "card" },
  investment: { label: "Investment", icon: "timeline" },
  brokerage: { label: "Brokerage", icon: "bonds" },
  foreign_currency: { label: "Foreign currency", icon: "compare" },
  other: { label: "Other account", icon: "wallet" },
};

export function getAccountTypeMeta(type, customLabel) {
  const key = String(type || "other").trim().toLowerCase();
  const base = ACCOUNT_TYPE_META[key] || { label: customLabel || type || "Account", icon: "wallet" };
  return customLabel ? { ...base, label: customLabel } : base;
}

export function formatAccountMeta(account, { includeArchived = true } = {}) {
  if (!account) return "";
  const typeMeta = getAccountTypeMeta(account.type, account.typeLabel);
  return [
    typeMeta.label,
    account.group,
    account.lastFour ? "•••• " + account.lastFour : "",
    account.currency,
    includeArchived && account.archived ? "Archived" : "",
  ].filter(Boolean).join(" · ");
}
