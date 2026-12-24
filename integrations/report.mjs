import { readFileSync, lstatSync } from "node:fs";
import { isAbsolute } from "node:path";
import { z } from "zod";

const integer = z.number().int().safe();
const schema = z.strictObject({
  format: z.literal("wealthtracker-month-v1"),
  month: z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/),
  currency: z.enum(["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD"]),
  scale: z.literal(2),
  incomeMinor: integer.nonnegative(), expenseMinor: integer, netMinor: integer,
  budgetMinor: integer.positive().nullable(),
}).refine(row => row.netMinor === row.incomeMinor - row.expenseMinor);

export function readReport(path) {
  if (!path || !isAbsolute(path)) throw Error("Select an absolute path");
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size > 4096) throw Error("Invalid report");
  return Object.freeze(schema.parse(JSON.parse(readFileSync(path, "utf8"))));
}

export function allowRequests(now = Date.now) {
  let attempts = [];
  return () => {
    const time = now();
    attempts = attempts.filter(value => time - value < 60000);
    if (attempts.length >= 12) return false;
    attempts.push(time);
    return true;
  };
}
