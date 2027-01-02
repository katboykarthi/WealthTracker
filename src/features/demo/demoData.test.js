/** @jest-environment node */
import { Blob as NodeBlob } from "buffer";
import { readBook } from "../accounts/book";
import { validTargets } from "../allocation/targets";
import { makeBackup } from "../backup/archive";
import { reviewRestore } from "../backup/restore";
import { readPlan } from "../money/plan";
import { loanMatches } from "../wealth/loanExpenseReview";
import { validLoanRates } from "../wealth/loanRates";
import { readTracker } from "../../services/database/profile";
import { profileSize } from "../../services/database/capacity";
import { validateDataIntegrity } from "../../utils/security";
import { buildDemoProfile } from "./demoData";

global.Blob = NodeBlob;

describe("buildDemoProfile", () => {
  test.each([
    "2027-01-02",
    "2027-03-01",
    "2026-08-31",
    "2024-02-29",
  ])("passes all domain validators and stays under 200 KiB for %s", async today => {
    const profile = buildDemoProfile(today);
    const tracker = readTracker(profile);
    expect(tracker.phase).toBe("app");
    expect(validateDataIntegrity(tracker.assets, tracker.liabilities)).toBe(true);
    expect(tracker.assets.length).toBeGreaterThanOrEqual(10);
    expect(tracker.liabilities.length).toBe(2);
    expect(tracker.liabilities.every(validLoanRates)).toBe(true);
    expect(() => loanMatches(tracker)).not.toThrow();
    expect(tracker.incomes.length).toBeGreaterThanOrEqual(8);
    expect(tracker.expenses.length).toBeGreaterThanOrEqual(30);
    expect(tracker.goals.length).toBe(4);
    expect(tracker.snapshots.length).toBe(12);

    const bookState = readBook(profile.accountBook);
    expect(bookState.accounts.size).toBe(5);
    expect(bookState.linked.size).toBe(2);
    expect(bookState.templates.size).toBe(2);
    expect(bookState.budgets.size).toBe(1);

    const plan = readPlan(profile.moneyPlan);
    expect(plan.categories.length).toBe(8);
    expect(plan.limits.length).toBe(4);
    expect(plan.rules.length).toBe(3);
    expect(plan.contributions.length).toBe(3);

    expect(validTargets(profile.allocationTargets)).toBe(true);

    const prepared = makeBackup("demo-local", profile);
    const text = await prepared.file.text();
    expect(() => reviewRestore(text, prepared)).not.toThrow();

    const bytes = profileSize("wealthtrackerUsers/demo-local", profile);
    expect(bytes).toBeLessThan(200 * 1024);

    // Ensure no real-looking email addresses exist in synthetic data.
    expect(JSON.stringify(profile)).not.toMatch(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  });
});
