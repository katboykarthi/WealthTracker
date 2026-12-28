// Load the database SDK and transaction handlers only for signed-in sessions.
import { getFirestore } from "firebase/firestore";
import { app } from "../../firebase";

export const db = getFirestore(app);
export { doc, runTransaction, serverTimestamp } from "firebase/firestore";
export { readTracker, writeChanges } from "./profile";
export { saveLoanMatch } from "./loanMatch";
export { saveMoneyPlan } from "./moneyPlan";
export { saveBookEvent } from "./book";
export { restoreProfile } from "./restore";
