import { runTransaction, serverTimestamp } from "firebase/firestore";
import { bookPatch, emptyBook } from "../../features/accounts/book";
import { checkImportCapacity } from "./capacity";
import { equal } from "./equal";

export function saveBookEvent(db, ref, baseline, event, active) {
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!active() || !snapshot.exists()) throw Error("Session or profile changed");
    const raw = snapshot.data();
    const saved = raw.accountBook === undefined ? emptyBook : raw.accountBook;
    const patch = bookPatch(raw, event);
    // An acknowledged event may have been retried after a lost response.
    // Only accept this when the rest of the book is still the reviewed state.
    const expected = Object.keys(patch).length ? baseline.accountBook
      : { version: 1, events: [...baseline.accountBook.events, event] };
    if (!equal(saved, expected)) throw Object.assign(Error("Account book changed"), { code: "book-stale" });
    const output = { accountBook: patch.accountBook ?? saved };
    if (event.kind === "repeat") {
      const key = saved.events.find(item => item.id === event.template).group;
      const rows = raw[key] ?? [];
      if (!equal(baseline[key], patch.accountBook ? rows : rows.slice(0, -1)) ||
          (!patch.accountBook && rows.at(-1)?.id !== "repeat-" + event.template + "-" + event.date.slice(0, 7))) {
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
