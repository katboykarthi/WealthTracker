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

const count = integer.nonnegative();
const portfolio = z.strictObject({
  format: z.literal("wealthtracker-portfolio-v1"), day: z.iso.date(), currency: z.enum(["INR", "USD"]),
  scale: z.literal(2), holdings: integer.positive(), totalMinor: count, covered: count, coveredMinor: count,
  costMinor: count, gainMinor: integer, trackedStocks: count, realizedMinor: integer,
  reviewCount: count, estimatedCount: count,
}).refine(row => row.covered <= row.holdings && row.trackedStocks <= row.holdings &&
  row.reviewCount <= row.holdings && row.estimatedCount <= row.holdings &&
  row.coveredMinor <= row.totalMinor && row.gainMinor === row.coveredMinor - row.costMinor &&
  (row.covered !== row.holdings || row.coveredMinor === row.totalMinor) &&
  (row.covered > 0 || (row.coveredMinor === 0 && row.costMinor === 0)) &&
  (row.trackedStocks > 0 || row.realizedMinor === 0));

export function readReport(path, scope = "monthly:read") {
  if (scope !== "monthly:read" && scope !== "portfolio:read") throw Error("Invalid scope");
  if (!path || !isAbsolute(path)) throw Error("Select an absolute path");
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size > 4096) throw Error("Invalid report");
  const validator = scope === "portfolio:read" ? portfolio : schema;
  return Object.freeze(validator.parse(JSON.parse(readFileSync(path, "utf8"))));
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
