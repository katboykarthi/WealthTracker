import assert from "node:assert/strict";
import test from "node:test";
import { verifySenderAndAuth } from "../src/alerts/authCheck.mjs";
import { legacyAmountToMinor, minorToDecimalString, parseMoneyToMinor } from "../src/alerts/money.mjs";
import { parseHdfcBankAlert } from "../src/alerts/parsers/hdfcBank.mjs";

test("parseMoneyToMinor and minorToDecimalString avoid floating point", () => {
  assert.deepEqual(parseMoneyToMinor("1,23,456.78", "INR"), { amountMinor: 12345678, currency: "INR", scale: 2 });
  assert.deepEqual(parseMoneyToMinor("Rs. 19.99", "INR"), { amountMinor: 1999, currency: "INR", scale: 2 });
  assert.deepEqual(parseMoneyToMinor("₹0.10", "INR"), { amountMinor: 10, currency: "INR", scale: 2 });
  assert.deepEqual(parseMoneyToMinor("$12.50", "USD"), { amountMinor: 1250, currency: "USD", scale: 2 });
  assert.equal(parseMoneyToMinor("10.125", "INR"), null); // never silently round
  assert.equal(parseMoneyToMinor("0.00", "INR"), null);
  assert.equal(minorToDecimalString(1999, 2), "19.99");
  assert.equal(minorToDecimalString(5, 2), "0.05");
  assert.deepEqual(legacyAmountToMinor("450.25", "INR"), { amountMinor: 45025, currency: "INR", scale: 2 });
});

test("verifySenderAndAuth enforces strict allowlist and aligned DKIM + DMARC pass", () => {
  const valid = verifySenderAndAuth({
    from: "HDFC Bank InstaAlerts <alerts@hdfcbank.net>",
    "authentication-results": "mx.google.com; dkim=pass header.i=@hdfcbank.net header.d=hdfcbank.net; dmarc=pass header.from=hdfcbank.net",
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.bankId, "hdfc");

  // Display-name spoofing
  assert.equal(verifySenderAndAuth({
    from: "HDFC Bank <alerts@evil.example>",
    "authentication-results": "mx.google.com; dkim=pass header.d=evil.example; dmarc=pass header.from=evil.example",
  }).outcome, "rejected_sender");

  // Missing Authentication-Results fails closed
  assert.equal(verifySenderAndAuth({
    from: "alerts@hdfcbank.net",
  }).outcome, "rejected_auth");

  // Misaligned DKIM domain fails closed
  assert.equal(verifySenderAndAuth({
    from: "alerts@hdfcbank.net",
    "authentication-results": "mx.google.com; dkim=pass header.d=spoof.example; dmarc=pass header.from=hdfcbank.net",
  }).outcome, "rejected_auth");

  // DMARC fail rejected
  assert.equal(verifySenderAndAuth({
    from: "alerts@hdfcbank.net",
    "authentication-results": "mx.google.com; dkim=pass header.d=hdfcbank.net; dmarc=fail header.from=hdfcbank.net",
  }).outcome, "rejected_auth");
});

test("parseHdfcBankAlert parses synthetic UPI debit, credit, refund, and card bill payment", () => {
  const debit = parseHdfcBankAlert({
    bankId: "hdfc",
    subject: "Alert : Update on your HDFC Bank Account",
    text: "Dear Customer, Rs.1,450.50 has been debited from account **1234 to VPA swiggy@icici on 01-01-27. UPI reference number 700123456789.",
    internalDateMs: Date.parse("2027-01-01T10:00:00Z"),
  });
  assert.equal(debit.parserId, "hdfc_bank_alert");
  assert.equal(debit.direction, "debit");
  assert.equal(debit.amountMinor, 145050);
  assert.equal(debit.accountHint, "XXXX1234");
  assert.equal(debit.date, "2027-01-01");
  assert.equal(debit.reference, "700123456789");
  assert.equal(debit.treatment, "standard");

  const refund = parseHdfcBankAlert({
    bankId: "hdfc",
    subject: "Refund credited to your HDFC Bank A/c",
    text: "Rs. 499.00 has been credited to your HDFC Bank A/c XX1234 from AMAZON REFUND on 02-01-2027. Ref No: REF99887766. Reversal completed.",
    internalDateMs: Date.parse("2027-01-02T10:00:00Z"),
  });
  assert.equal(refund.direction, "credit");
  assert.equal(refund.amountMinor, 49900);
  assert.equal(refund.treatment, "refund");
  assert.equal(refund.sourceKind, "refund");

  const billPay = parseHdfcBankAlert({
    bankId: "hdfc",
    subject: "HDFC Bank Account Debit Alert",
    text: "INR 25,000.00 has been debited from account XX1234 towards Credit Card Bill Payment on 02-01-2027. Ref No: CCBILL123456.",
    internalDateMs: Date.parse("2027-01-02T11:00:00Z"),
  });
  assert.equal(billPay.amountMinor, 2500000);
  assert.equal(billPay.treatment, "transfer");
  assert.equal(billPay.sourceKind, "card_payment");
});
