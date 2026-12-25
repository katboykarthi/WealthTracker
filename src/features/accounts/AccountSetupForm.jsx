import { useState } from "react";
import { Button, ChoiceGroup, SelectField, TextField } from "../../design-system/components/Controls";
import "./account-setup.css";

const ACCOUNT_TYPES = [
  { id: "savings", label: "Savings", icon: "savings" },
  { id: "current", label: "Current", icon: "wealth" },
];

// Presentation only: account IDs, minor-unit parsing, duplicate checks and persistence belong to Codex.
export function AccountSetupForm({
  initial = {},
  currencies = ["INR", "USD"],
  editing = false,
  busy = false,
  error = "",
  fieldErrors = {},
  onSubmit,
  onCancel,
}) {
  const defaultCurrency = initial.currency || currencies[0] || "INR";
  const currencyOptions = currencies.includes(defaultCurrency) ? currencies : [defaultCurrency, ...currencies];
  const [bankName, setBankName] = useState(initial.bankName ?? "");
  const [nickname, setNickname] = useState(initial.nickname ?? "");
  const [accountType, setAccountType] = useState(initial.accountType === "current" ? "current" : "savings");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [openingBalance, setOpeningBalance] = useState(initial.openingBalance ?? "");
  const [balanceDate, setBalanceDate] = useState(initial.balanceDate ?? "");
  const [lastFour, setLastFour] = useState(initial.lastFour ?? "");

  function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    onSubmit?.({
      bankName: bankName.trim(),
      nickname: nickname.trim(),
      accountType,
      currency,
      openingBalance: String(openingBalance).trim(),
      balanceDate: balanceDate.trim(),
      lastFour: lastFour.trim(),
    });
  }

  return (
    <form className="wt-account-setup" onSubmit={handleSubmit} noValidate>
      <p className="wt-account-setup-privacy">
        Never enter internet banking passwords, PINs or OTPs. Add an optional nickname or last four digits to tell accounts at the same bank apart.
      </p>
      <ChoiceGroup label="Account type" options={ACCOUNT_TYPES} value={accountType}
        disabled={busy} onChange={setAccountType} />
      <div className="wt-account-setup-fields">
        <TextField label="Bank name" value={bankName} autoComplete="organization" maxLength={120}
          disabled={busy} error={fieldErrors.bankName}
          onChange={event => setBankName(event.target.value)} />
        <TextField label="Account nickname" value={nickname} autoComplete="off" maxLength={80}
          disabled={busy} error={fieldErrors.nickname}
          hint="Shown in imports and balances."
          onChange={event => setNickname(event.target.value)} />
        <SelectField label="Currency" value={currency} disabled={busy || editing}
          onChange={event => setCurrency(event.target.value)}>
          {currencyOptions.map(code => <option key={code} value={code}>{code}</option>)}
        </SelectField>
        <TextField label="Last four digits (optional)" value={lastFour} inputMode="numeric"
          autoComplete="off" maxLength={4} disabled={busy} error={fieldErrors.lastFour}
          hint="Only the last four digits."
          onChange={event => setLastFour(event.target.value)} />
        <TextField label={"Opening balance (" + currency + ")"} value={openingBalance} inputMode="decimal"
          autoComplete="off" disabled={busy || editing} error={fieldErrors.openingBalance}
          onChange={event => setOpeningBalance(event.target.value)} />
        <TextField label="Balance date" type="date" value={balanceDate}
          disabled={busy || editing} error={fieldErrors.balanceDate}
          onChange={event => setBalanceDate(event.target.value)} />
      </div>
      {error && <p className="wt-account-setup-error" role="alert">{error}</p>}
      <div className="wt-account-setup-actions">
        {onCancel && <Button variant="text" disabled={busy} onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={busy} aria-busy={busy}>
          {busy ? "Saving…" : editing ? "Save account" : "Add account"}
        </Button>
      </div>
    </form>
  );
}

export default AccountSetupForm;
