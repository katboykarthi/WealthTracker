import { equal } from "../../services/database/equal";
import { reviewDestinations } from "./returnBook";
import { calendarDay } from "./identity";
import { reviewAccountMapping, sourceKey, transferFromPair } from "./mapping";

// Keep metadata in memory. Sort map keys so a Firestore round trip does not
// look like an edit. Preserve arrays, timestamps and scalar types exactly.
function canonical(value) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value) && !Object.is(value, -0)) return value;
  if (Array.isArray(value)) return ["array", value.map(canonical)];
  if (value && typeof value.toMillis === "function" && typeof value.toDate === "function") {
    return ["time", value.seconds, value.nanoseconds];
  }
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return ["map", Object.keys(value).sort().map(key => [key, canonical(value[key])])];
  }
  throw Error("Unsupported legacy source value");
}

async function digest(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

function documentKey(id) {
  const [array, unit, rawId] = JSON.parse(id);
  const typed = typeof rawId === "number" ? "n-" : "s-";
  return digest(array + "-" + unit + "-" + typed + rawId);
}

function indexRows(profile) {
  const records = new Map();
  for (const group of ["incomes", "expenses"]) {
    if (!Array.isArray(profile?.[group])) return null;
    for (const [index, row] of profile[group].entries()) {
      const id = sourceKey(group, row);
      if (!id || records.has(id)) return null;
      records.set(id, { index, content: JSON.stringify(canonical(row)) });
    }
  }
  return records;
}

// A position is just a lookup hint for rules at commit time. It never
// identifies a posting, including when rows have moved since review.
function positions(records, profile) {
  const latest = indexRows(profile);
  if (!latest || latest.size !== records.size) return null;
  for (const [id, record] of records) {
    if (latest.get(id)?.content !== record.content) return null;
  }
  return new Map(Array.from(latest, ([id, row]) => [id, row.index]));
}

function checked(value) {
  if (!Number.isSafeInteger(value)) throw Error("Unsafe cash migration amount");
  return value;
}

function totals(rows) {
  const sum = { count: rows.length, income: 0, expense: 0, refund: 0, transferIn: 0, transferOut: 0 };
  for (const { amountMinor, kind, currency, scale } of rows) {
    if (currency !== "INR" || scale !== 2 || !["income", "expense", "refund", "transfer"].includes(kind)) {
      throw Error("Unexpected migration unit or kind");
    }
    const field = kind === "transfer" ? (amountMinor < 0 ? "transferOut" : "transferIn") : kind;
    sum[field] = checked(sum[field] + Math.abs(checked(amountMinor)));
  }
  return sum;
}

// Recover only the decisions already committed. Revalidate these against the
// statement and explicitly review any remaining rows before resuming.
export async function recoverCashDecisions(profile, stored) {
  const records = indexRows(profile);
  const pending = new Map(stored.map(({ key, data }) => [key, data]));
  if (!records || pending.size !== stored.length) throw Error("Ambiguous cash sources");
  const recovered = [];
  const issues = [];
  for (const [id, { content }] of records) {
    const key = await documentKey(id);
    if (!pending.has(key)) continue;
    const { version, accountId, transferId } = pending.get(key);
    pending.delete(key);
    if (await digest(content) !== version) {
      issues.push({ key, reason: "source-changed" });
      continue;
    }
    recovered.push({ id, accountId, transferId });
  }
  for (const key of pending.keys()) issues.push({ key, reason: "source-missing" });
  const latest = positions(records, profile);
  if (!latest) throw Error("Cash sources changed during recovery");
  const decisions = recovered.map(({ id, accountId, transferId }) => {
    const [group] = JSON.parse(id);
    return { group, row: profile[group][latest.get(id)], accountId, ...(transferId && { transferId }) };
  });
  return { decisions, issues };
}

// The shadow accounts must start at the independently supplied opening
// balances. Order by posting day and typed key, independent of input order.
export async function dryRunCash(profile, accounts, decisions, returnChoices) {
  const review = reviewAccountMapping(profile, accounts, decisions);
  if (!review.ready) return { ready: false, review, steps: [] };
  const records = indexRows(profile);
  // Scope a rehearsal to this set of typed IDs. Retrying the same rows
  // under different transfer IDs must not bypass a rollback in progress.
  const runIdentity = JSON.stringify([...records.keys()].sort());
  const through = review.entries.reduce((latest, entry) => entry.date > latest ? entry.date : latest, "");
  const balances = new Map();
  const revisions = new Map();
  const openings = new Map();
  const statements = [];
  for (const account of accounts) {
    const openedOn = account.openedOn ?? account.from;
    if (!calendarDay(openedOn) || openedOn > account.from) throw Error("Invalid shadow opening date");
    balances.set(account.id, account.openingMinor);
    revisions.set(account.id, 0);
    openings.set(account.id, { openedOn, openingMinor: account.openingMinor });
    const { id, from, through, openingMinor, closingMinor } = account;
    statements.push({ id, from, through, openedOn, openingMinor, closingMinor });
  }
  const pairs = new Map();
  const groups = [];
  for (const entry of review.entries) {
    if (!entry.transferId) groups.push([entry]);
    else {
      if (!pairs.has(entry.transferId)) pairs.set(entry.transferId, []);
      const pair = pairs.get(entry.transferId);
      if (entry.amountMinor < 0) pair.unshift(entry);
      else pair.push(entry);
    }
  }
  groups.push(...pairs.values());
  groups.sort(([a], [b]) => a.date === b.date ? (a.id < b.id ? -1 : 1) : (a.date < b.date ? -1 : 1));
  const runId = await digest(runIdentity);
  const steps = [];
  for (const group of groups) {
    const transferId = group[0].transferId ?? null;
    const transfer = transferId ? transferFromPair(group, transferId, revisions) : null;
    const links = [];
    for (const entry of group) {
      const { id, accountId, ...posting } = entry;
      const key = await documentKey(id);
      const version = await digest(records.get(id).content);
      const revision = revisions.get(accountId);
      const balanceMinor = balances.get(accountId);
      links.push(Object.freeze({ key, source: id, before: Object.freeze({ ...openings.get(accountId), balanceMinor }),
        data: Object.freeze({ ...posting, accountId, transferId, revision, version, runId, through, sequence: steps.length }) }));
      balances.set(accountId, checked(balanceMinor + posting.amountMinor));
      revisions.set(accountId, revision + 1);
    }
    steps.push(Object.freeze({ transfer: transfer && Object.freeze(transfer), links: Object.freeze(links) }));
  }
  // The run ID identifies the source set across retries. Its separate review
  // ID binds the exact decisions, versions, statement periods and balances.
  statements.sort((a, b) => a.id < b.id ? -1 : 1);
  const approved = steps.map(step => step.links.map(({ key, data }) => [key, data]));
  const destinations = returnChoices === undefined ? undefined :
    reviewDestinations(profile.accountBook, statements, returnChoices);
  const reviewId = await digest(JSON.stringify(destinations
    ? ["cash-v2", statements, approved, destinations] : ["cash-v1", statements, approved]));
  return Object.freeze({ ready: true, runId, reviewId, review, steps: Object.freeze(steps), locate: current => positions(records, current),
    ...(destinations && { destinations }), statements: Object.freeze(statements.map(row => Object.freeze(row))),
    totals: Object.freeze(totals(review.entries)) });
}

// Sealed in one batch by the isolated reviewer fixture. Optional recovery
// destinations include only the approved IDs and requested opening entries.
export const stepsPerPage = 50;

export function cashManifest(plan) {
  if (!plan.ready || !plan.steps.length) throw Error("Nothing reviewed for migration");
  const header = { reviewId: plan.reviewId, stepCount: plan.steps.length, sourceCount: plan.totals.count };
  if (plan.destinations) header.destinations = plan.destinations;
  const pages = [];
  for (const [i, step] of plan.steps.entries()) {
    if (i % stepsPerPage === 0) pages.push({ reviewId: plan.reviewId, entries: {} });
    for (const { key, data, before } of step.links) {
      pages[pages.length - 1].entries[key] = { posting: data, before };
    }
  }
  const pending = pages.map((_, number) => {
    const start = number * stepsPerPage;
    return { number, sequences: Array.from({ length: Math.min(stepsPerPage, header.stepCount - start) }, (_, i) => start + i) };
  });
  return { header, pages, pending };
}

export function sameLink(saved, expected) {
  if (!saved) return false;
  const { index, createdAt, ...posting } = saved;
  return Number.isSafeInteger(index) && index >= 0 && Boolean(createdAt) && equal(posting, expected);
}

// Compare every source even if a missing credit and debit cancel each other.
export function compareCashLinks(plan, stored) {
  if (!plan.ready) throw Error("Unresolved cash migration");
  const pending = new Map(plan.steps.flatMap(step => step.links.map(link => [link.key, link.data])));
  const extra = [];
  const changed = [];
  for (const { key, data } of stored) {
    if (!pending.has(key)) extra.push(key);
    else if (!sameLink(data, pending.get(key))) changed.push(key);
    pending.delete(key);
  }
  const actual = totals(stored.map(row => row.data));
  const missing = [...pending.keys()];
  const matches = !extra.length && !changed.length && !missing.length && equal(plan.totals, actual);
  return { matches, missing, changed, extra, expected: plan.totals, actual };
}

// Compare all immutable receipts at the audit boundary, away from routine
// restarts. A missing debit and credit can leave the totals unchanged.
export function auditCashProgress(plan, stored, checkpoint) {
  const { missing, changed, extra } = compareCashLinks(plan, stored);
  if (changed.length || extra.length || checkpoint?.reviewId !== plan.reviewId) return false;
  const absent = new Set(missing);
  let completed = 0;
  for (const { links } of plan.steps) {
    const count = links.filter(link => absent.has(link.key)).length;
    if (!count) completed++;
    else if (count !== links.length) return false;
  }
  return completed === checkpoint.completed;
}

// Only the current page can change in a single transaction. Keep consecutive
// independent postings together without crossing a page or splitting a pair.
export function pendingCashGroups(plan, pages, budget) {
  if (!Number.isSafeInteger(budget) || budget <= 0) throw Error("Invalid cash batch");
  const groups = [];
  let previous = -1;
  let lastPage = -1;
  for (const { number, sequences } of pages) {
    if (!Number.isSafeInteger(number) || number <= lastPage || !Array.isArray(sequences) || !sequences.length) {
      throw Error("Invalid pending page");
    }
    lastPage = number;
    let last;
    for (const sequence of sequences) {
      if (!Number.isSafeInteger(sequence) || sequence <= previous || sequence >= plan.steps.length ||
          Math.floor(sequence / stepsPerPage) !== number) throw Error("Invalid pending sequence");
      previous = sequence;
      if (!budget) continue;
      const step = plan.steps[sequence];
      if (!step.transfer && last?.length === 1 && !last[0].transfer &&
          last[0].links[0].data.accountId !== step.links[0].data.accountId) {
        last.push(step);
      } else {
        last = [step];
        groups.push(last);
      }
      budget--;
    }
  }
  return groups;
}
