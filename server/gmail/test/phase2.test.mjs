import assert from "node:assert/strict";
import test from "node:test";
import crypto from "node:crypto";
import { createLogger } from "../src/logger.mjs";
import { createInMemoryStore } from "../src/store.mjs";
import { createAlertProcessor } from "../src/alerts/pipeline.mjs";
import { createReviewService } from "../src/reviewService.mjs";
import { categorizeMerchant } from "../src/alerts/categorize.mjs";
import { extractPlainText } from "../src/alerts/text.mjs";

function makeMessage({ id, from, auth, subject, body, mimeType = "text/plain", dateMs = Date.parse("2027-01-02T10:00:00Z") }) {
  return {
    id,
    historyId: "h-1",
    internalDateMs: dateMs,
    headers: {
      from,
      subject,
      ...(auth ? { "authentication-results": auth } : {}),
    },
    payload: {
      mimeType,
      body: { data: Buffer.from(body, "utf8").toString("base64url") },
    },
    attachments: [],
  };
}

const HDFC_AUTH = "mx.google.com; dkim=pass header.d=hdfcbank.net; dmarc=pass header.from=hdfcbank.net";
const ICICI_AUTH = "mx.google.com; dkim=pass header.d=icicibank.com; dmarc=pass header.from=icicibank.com";

test("extractPlainText safely strips HTML and ignores scripts", () => {
  const html = "<html><head><style>body{color:red}</style><script>alert(1)</script></head><body><p>Rs. 500.00 debited</p><br/>at Swiggy</body></html>";
  const text = extractPlainText({ mimeType: "text/html", body: { data: Buffer.from(html, "utf8").toString("base64url") } });
  assert.equal(text.includes("alert(1)"), false);
  assert.equal(text.includes("color:red"), false);
  assert.match(text, /Rs\. 500\.00 debited/);
  assert.match(text, /Swiggy/);
});

test("categorizeMerchant prefers user moneyPlan.rules by priority then built-in fallback", () => {
  const plan = {
    categories: [
      { id: "cat-food", name: "Dining Out", kind: "expense", archived: false },
      { id: "cat-work", name: "Work Meals", kind: "expense", archived: false },
    ],
    rules: [
      { id: "r1", pattern: "swiggy", direction: "expense", categoryId: "cat-food", priority: 1, enabled: true },
      { id: "r2", pattern: "swiggy corp", direction: "expense", categoryId: "cat-work", priority: 5, enabled: true },
    ],
  };
  assert.deepEqual(
    categorizeMerchant({ merchant: "Swiggy Corp Lunch", direction: "debit", treatment: "standard" }, plan),
    { suggestedCategoryId: "cat-work", suggestedCategoryLabel: "Work Meals", categorySource: "rule" }
  );
  assert.deepEqual(
    categorizeMerchant({ merchant: "Amazon Pay Marketplace", direction: "debit", treatment: "standard" }, plan),
    { suggestedCategoryId: null, suggestedCategoryLabel: "Shopping", categorySource: "builtin" }
  );
  assert.deepEqual(
    categorizeMerchant({ merchant: "CC Bill Payment", direction: "debit", treatment: "transfer" }, plan),
    { suggestedCategoryId: null, suggestedCategoryLabel: null, categorySource: "none" }
  );
});

test("Phase 2 pipeline parses all 4 banks/cards, blocks spoofed/unauthenticated emails, flags duplicates, links refunds, and marks card payments as transfers", async () => {
  const store = createInMemoryStore({
    initialTrackerDocs: {
      u1: {
        phase: "app",
        assets: [],
        liabilities: [],
        incomes: [],
        expenses: [
          {
            id: "manual-exp-1",
            name: "Existing Swiggy",
            currency: "INR",
            amount: "450.00",
            date: "2027-01-01",
            statement: { account: "XXXX1234", reference: "700111222333" },
          },
        ],
        goals: [],
        snapshots: [],
        moneyPlan: { version: 1, categories: [{ id: "c-food", name: "Food", kind: "expense", archived: false }], limits: [], rules: [{ id: "r1", pattern: "swiggy", direction: "expense", categoryId: "c-food", priority: 10, enabled: true }], skips: [] },
      },
    },
  });
  const processAlert = createAlertProcessor({ store });
  const logger = createLogger(() => {});
  const review = createReviewService({ store, logger });
  const uid = "u1";

  const hash = s => crypto.createHash("sha256").update(s).digest("hex");

  // 1. Spoofed sender rejected
  const spoofed = await processAlert({
    uid,
    messageIdHash: hash("m-spoof"),
    message: makeMessage({
      id: "m-spoof",
      from: "HDFC Bank <alerts@phish.example>",
      auth: "mx.google.com; dkim=pass header.d=phish.example; dmarc=pass header.from=phish.example",
      subject: "HDFC Alert",
      body: "Rs. 999.00 has been debited from account XX1234 to Evil on 01-01-2027.",
    }),
  });
  assert.equal(spoofed.outcome, "rejected_sender");

  // 2. Failed DMARC rejected
  const badDmarc = await processAlert({
    uid,
    messageIdHash: hash("m-dmarc"),
    message: makeMessage({
      id: "m-dmarc",
      from: "alerts@hdfcbank.net",
      auth: "mx.google.com; dkim=pass header.d=hdfcbank.net; dmarc=fail header.from=hdfcbank.net",
      subject: "HDFC Alert",
      body: "Rs. 999.00 has been debited from account XX1234 to Test on 01-01-2027.",
    }),
  });
  assert.equal(badDmarc.outcome, "rejected_auth");

  // 3. HDFC Bank debit matching existing ledger entry -> flagged as possible duplicate
  const hdfcBank = await processAlert({
    uid,
    messageIdHash: hash("m-hdfc-bank"),
    message: makeMessage({
      id: "m-hdfc-bank",
      from: "alerts@hdfcbank.net",
      auth: HDFC_AUTH,
      subject: "Alert : Update on your HDFC Bank Account",
      body: "Rs. 450.00 has been debited from account XX1234 to Swiggy on 01-01-2027. UPI Ref No: 700111222333.",
    }),
  });
  assert.equal(hdfcBank.outcome, "accepted");
  assert.equal(hdfcBank.parserId, "hdfc_bank_alert");

  // 4. Exact duplicate resend (different Gmail messageId, same fingerprint) -> skipped
  const hdfcDup = await processAlert({
    uid,
    messageIdHash: hash("m-hdfc-bank-resend"),
    message: makeMessage({
      id: "m-hdfc-bank-resend",
      from: "alerts@hdfcbank.net",
      auth: HDFC_AUTH,
      subject: "Alert : Update on your HDFC Bank Account",
      body: "Rs. 450.00 has been debited from account XX1234 to Swiggy on 01-01-2027. UPI Ref No: 700111222333.",
    }),
  });
  assert.equal(hdfcDup.outcome, "duplicate");

  // 5. HDFC RuPay CC spend + bill payment (transfer)
  const rupay = await processAlert({
    uid,
    messageIdHash: hash("m-rupay"),
    message: makeMessage({
      id: "m-rupay",
      from: "alerts@hdfcbank.net",
      auth: HDFC_AUTH,
      subject: "Transaction alert for HDFC Bank RuPay Credit Card",
      body: "Rs. 320.25 has been spent on your HDFC Bank RuPay Credit Card ending 5678 at Zomato on 02-01-2027. UPI Ref No: RUPAY12345.",
    }),
  });
  assert.equal(rupay.parserId, "hdfc_rupay_cc_alert");

  const rupayPay = await processAlert({
    uid,
    messageIdHash: hash("m-rupay-pay"),
    message: makeMessage({
      id: "m-rupay-pay",
      from: "alerts@hdfcbank.net",
      auth: HDFC_AUTH,
      subject: "Payment received on HDFC Bank RuPay Credit Card",
      body: "Payment of Rs. 5,000.00 has been received towards your HDFC Bank RuPay Credit Card ending 5678 on 02-01-2027. Ref No: PAY5678.",
    }),
  });
  assert.equal(rupayPay.parserId, "hdfc_rupay_cc_alert");

  // 6. HDFC Millennia CC spend + HDFC Millennia DC spend
  const milCc = await processAlert({
    uid,
    messageIdHash: hash("m-mil-cc"),
    message: makeMessage({
      id: "m-mil-cc",
      from: "alerts@hdfcbank.net",
      auth: HDFC_AUTH,
      subject: "HDFC Bank Millennia Credit Card Alert",
      body: "Rs. 1,999.00 has been spent on your HDFC Bank Millennia Credit Card ending 4321 at Flipkart on 01-01-2027. Ref No: MILCC999.",
    }),
  });
  assert.equal(milCc.parserId, "hdfc_millennia_cc_alert");

  const milDc = await processAlert({
    uid,
    messageIdHash: hash("m-mil-dc"),
    message: makeMessage({
      id: "m-mil-dc",
      from: "alerts@hdfcbank.net",
      auth: HDFC_AUTH,
      subject: "HDFC Bank Millennia Debit Card Alert",
      body: "Rs. 800.00 has been debited on your HDFC Bank Millennia Debit Card ending 8765 at Apollo Pharmacy on 02-01-2027. Ref No: MILDC111.",
    }),
  });
  assert.equal(milDc.parserId, "hdfc_millennia_dc_alert");

  // 7. Amazon Pay ICICI CC spend + partial refund linked to original
  const icici = await processAlert({
    uid,
    messageIdHash: hash("m-icici"),
    message: makeMessage({
      id: "m-icici",
      from: "credit_cards@icicibank.com",
      auth: ICICI_AUTH,
      subject: "Transaction alert for your ICICI Bank Credit Card",
      body: "Dear Customer, a transaction of INR 2,500.00 has been made on your Amazon Pay ICICI Bank Credit Card XX9001 on Jan 01, 2027. Info: AMAZON RETAIL. Ref No: AMZ555666.",
    }),
  });
  assert.equal(icici.parserId, "amazon_icici_cc_alert");

  const iciciRefund = await processAlert({
    uid,
    messageIdHash: hash("m-icici-refund"),
    message: makeMessage({
      id: "m-icici-refund",
      from: "credit_cards@icicibank.com",
      auth: ICICI_AUTH,
      subject: "Refund received on Amazon Pay ICICI Credit Card",
      body: "INR 500.00 has been refunded to your Amazon Pay ICICI Bank Credit Card XX9001 on Jan 02, 2027. Ref No: AMZ555666.",
    }),
  });
  assert.equal(iciciRefund.parserId, "amazon_icici_cc_alert");

  // Inspect staged candidates
  const { candidates } = await review.listCandidates({ uid });
  assert.equal(candidates.length, 7);

  // Confirm raw email bodies are never stored
  const serialized = JSON.stringify(candidates);
  assert.equal(serialized.includes("Dear Customer"), false);
  assert.equal(serialized.includes("base64"), false);

  const bankCand = candidates.find(c => c.parserId === "hdfc_bank_alert");
  assert.equal(bankCand.possibleDuplicateOf.length, 1);
  assert.equal(bankCand.possibleDuplicateOf[0].targetKind, "ledger");
  assert.equal(bankCand.suggestedCategoryId, "c-food");

  const billPayCand = candidates.find(c => c.sourceKind === "card_payment");
  assert.equal(billPayCand.treatment, "transfer");

  const refundCand = candidates.find(c => c.sourceKind === "refund");
  const iciciSpendCand = candidates.find(c => c.parserId === "amazon_icici_cc_alert" && c.direction === "debit");
  assert.equal(refundCand.treatment, "refund");
  assert.equal(refundCand.linkedOriginal.targetId, iciciSpendCand.id);

  // Nothing entered ledger before approval!
  assert.equal((await store.getTrackerDoc(uid)).expenses.length, 1);
  assert.equal((await store.getTrackerDoc(uid)).incomes.length, 0);

  // Approve RuPay spend with edit -> exact decimal string + integer minor units + source: "gmail"
  const rupayCand = candidates.find(c => c.parserId === "hdfc_rupay_cc_alert" && c.direction === "debit");
  await review.approveCandidate({
    uid,
    candidateId: rupayCand.id,
    edits: { merchant: "Zomato Dinner", amount: "320.25", date: "2027-01-02" },
  });

  // Skip duplicate HDFC bank alert
  await review.resolveDuplicate({ uid, candidateId: bankCand.id });

  // Reject Millennia DC alert
  const dcCand = candidates.find(c => c.parserId === "hdfc_millennia_dc_alert");
  await review.rejectCandidate({ uid, candidateId: dcCand.id });

  // Approve bill payment transfer
  await review.approveCandidate({ uid, candidateId: billPayCand.id });

  const afterDoc = await store.getTrackerDoc(uid);
  const approvedExpense = afterDoc.expenses.find(r => r.source === "gmail");
  assert.equal(approvedExpense.name, "Zomato Dinner");
  assert.equal(approvedExpense.amountMinor, 32025);
  assert.equal(approvedExpense.amount, "320.25");
  assert.equal(typeof approvedExpense.amount, "string");
  assert.equal(approvedExpense.source, "gmail");

  const approvedTransfer = afterDoc.incomes.find(r => r.source === "gmail");
  assert.equal(approvedTransfer.cashTreatment, "transfer");
  assert.equal(approvedTransfer.amountMinor, 500000);
  assert.equal(approvedTransfer.amount, "5000.00");
});
