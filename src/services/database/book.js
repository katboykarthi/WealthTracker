import { repeatId } from "../../features/money/occurrences";
import { previewTransferCorrection } from "../../features/accounts/transferCorrection";
import { runTransaction, serverTimestamp } from "firebase/firestore";
import { readPlan, checkAssignments } from "../../features/money/plan";
import { bookPatch, emptyBook } from "../../features/accounts/book";
import { checkImportCapacity } from "./capacity";
import { equal } from "./equal";

export function saveBookEvent(db, ref, baseline, event, active, payment) {
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!active() || !snapshot.exists()) throw Error("Session or profile changed");
    const raw = snapshot.data();
    const saved = raw.accountBook === undefined ? emptyBook : raw.accountBook;
    if (event.kind === "correctTransfer") {
      if (payment || !equal(event.reviewed, baseline.accountBook)) {
        throw Object.assign(Error("Transfer review changed"), { code: "book-stale" });
      }
      const { accountBook } = previewTransferCorrection(baseline.accountBook, event.reversal, event.replacement);
      if (equal(saved, accountBook)) return { accountBook };
      if (!equal(saved, baseline.accountBook)) {
        throw Object.assign(Error("Account book changed"), { code: "book-stale" });
      }
      checkImportCapacity(ref.path ?? ref, raw, { accountBook });
      tx.update(ref, { accountBook, updatedAt: serverTimestamp() });
      return { accountBook };
    }
    let reviewed = raw;
    let rows;
    if (payment) {
      const { group } = event;
      if (event.kind !== "link" || !["incomes", "expenses"].includes(group) ||
          event.sourceId !== payment.id || baseline[group].some(row => row.id === payment.id)) {
        throw Error("Invalid payment link");
      }
      // Compare the full row on replay, including fields absent from the ledger.
      rows = [...baseline[group], payment];
      const retry = saved.events.some(item => item.id === event.id);
      if (!equal(raw[group] ?? [], retry ? rows : baseline[group])) {
        throw Object.assign(Error("Cash records changed"), { code: "book-stale" });
      }
      reviewed = { ...raw, [group]: rows };
    }
    const patch = bookPatch(reviewed, event);
    if (payment && patch.accountBook) patch[event.group] = rows;
    if (payment?.categoryId !== undefined && patch.accountBook) {
      checkAssignments(readPlan(raw.moneyPlan), event.group, [payment], []);
    }
    if (event.kind === "repeat" && patch.accountBook && readPlan(raw.moneyPlan).skips.some(row =>
      row.templateId === event.template && row.month === event.date.slice(0, 7))) {
      throw Object.assign(Error("This occurrence was skipped."), { code: "book-stale" });
    }
    // An acknowledged event may have been retried after a lost response.
    // Only accept this when the rest of the book is still the reviewed state.
    const expected = Object.keys(patch).length ? baseline.accountBook
      : { version: 1, events: [...baseline.accountBook.events, event] };
    if (!equal(saved, expected)) throw Object.assign(Error("Account book changed"), { code: "book-stale" });
    const output = { accountBook: patch.accountBook ?? saved };
    if (payment) output[event.group] = rows;
    if (event.kind === "repeat") {
      const key = saved.events.find(item => item.id === event.template).group;
      const rows = raw[key] ?? [];
      if (!equal(baseline[key], patch.accountBook ? rows : rows.slice(0, -1)) ||
          (!patch.accountBook && rows.at(-1)?.id !== repeatId(event))) {
        throw Object.assign(Error("Cash records changed"), { code: "book-stale" });
      }
      output[key] = patch[key] ?? rows;
    }
    if (patch.accountBook) {
      checkImportCapacity(ref.path ?? ref, raw, patch);
      tx.update(ref, { ...patch, updatedAt: serverTimestamp() });
    }
    return output;
  });
}
