function textCell(value) {
  // Quoting alone does not stop spreadsheet formulas.
  const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function statementCsv(report) {
  const { month, account, currency, scale, openingMinor, closingMinor, transactions } = report;
  function money(value) {
    const digits = String(Math.abs(value)).padStart(scale + 1, "0");
    return (value < 0 ? "-" : "") + (scale ? digits.slice(0, -scale) + "." + digits.slice(-scale) : digits);
  }
  const prefix = [month, textCell(account), currency];
  const lines = [
    "Month,Account,Currency,Date,Type,Description,Debit,Credit,Balance",
    [...prefix, "", "Opening balance", "", "", "", money(openingMinor)].join(","),
  ];
  for (const { date, kind, description, amountMinor, balanceMinor } of transactions) {
    lines.push([...prefix, date, kind, textCell(description),
      amountMinor < 0 ? money(-amountMinor) : "", amountMinor > 0 ? money(amountMinor) : "",
      money(balanceMinor)].join(","));
  }
  lines.push([...prefix, "", "Closing balance", "", "", "", money(closingMinor)].join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
