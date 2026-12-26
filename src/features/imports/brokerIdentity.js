import { ledgerId } from "../accounts/identity";
import { invalidNickname } from "./history";

export const normalized = text => String(text ?? "").trim().replace(/\s+/g, " ").toLowerCase();
export const brokerKey = (account, reference) => JSON.stringify([normalized(account), reference]);
export const validReference = reference => typeof reference === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,79}$/.test(reference);

export function validBroker(meta) {
  return meta && Object.keys(meta).length === 4 && ledgerId(meta.batchId) &&
    typeof meta.account === "string" && meta.account === meta.account.trim() && !invalidNickname(meta.account) &&
    validReference(meta.reference) && typeof meta.importedAt === "string" &&
    Number.isFinite(Date.parse(meta.importedAt)) && new Date(meta.importedAt).toISOString() === meta.importedAt;
}
