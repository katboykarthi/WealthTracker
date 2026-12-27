import { validateContributions } from "../allocation/contributions";
import { calendarDay, ledgerId } from "../accounts/identity";
import { scales } from "../accounts/fx";

const none = Object.freeze([]);
export const emptyPlan = Object.freeze({ version: 1, categories: none, limits: none, rules: none, skips: none });

function check(ok, message = "Check the money plan before saving.") {
  if (!ok) throw Object.assign(Error(message), { code: "plan-invalid" });
}

function shape(row, fields) {
  check(row && typeof row === "object" && !Array.isArray(row) &&
    Object.keys(row).length === fields.length && fields.every(key => Object.hasOwn(row, key)));
}

function unique(set, key, message) {
  check(!set.has(key), message);
  set.add(key);
}

export function clean(value) {
  return typeof value === "string" ? value.normalize("NFKC").trim().replace(/\s+/gu, " ") : "";
}

function validText(text) {
  return Boolean(text) && clean(text) === text && text.length <= 80 && !/\p{Cc}/u.test(text);
}

export function categoryKind(group, treatment) {
  if (treatment === "transfer") return null;
  return group === "expenses" || treatment === "refund" ? "expense" : "income";
}

export function limitKey({ month, currency, categoryId }) {
  return JSON.stringify([month, currency, categoryId]);
}

export function readPlan(plan = emptyPlan) {
  const hasContributions = plan && Object.hasOwn(plan, "contributions");
  shape(plan, ["version", "categories", "limits", "rules", "skips", ...(hasContributions ? ["contributions"] : [])]);
  if (hasContributions) validateContributions(plan.contributions);
  check(plan.version === 1 && [plan.categories, plan.limits, plan.rules, plan.skips].every(Array.isArray));
  const categories = new Map();
  const names = new Set();
  for (const row of plan.categories) {
    shape(row, ["id", "kind", "name", "archived", "icon", "colorToken"]);
    check(ledgerId(row.id) && !categories.has(row.id) && ["income", "expense"].includes(row.kind) &&
      typeof row.archived === "boolean" && ledgerId(row.icon) && ledgerId(row.colorToken));
    check(validText(row.name), "Enter a category name of up to 80 characters.");
    unique(names, row.kind + "/" + row.name.toLowerCase(), "This category already exists. Check archived names too.");
    categories.set(row.id, row);
  }
  const limits = new Set();
  for (const row of plan.limits) {
    shape(row, ["categoryId", "currency", "month", "limitMinor", "carryMinor"]);
    check(categories.get(row.categoryId)?.kind === "expense" && typeof row.month === "string" && calendarDay(row.month + "-01") &&
      typeof row.currency === "string" && Object.hasOwn(scales, row.currency) && Number.isSafeInteger(row.limitMinor) && row.limitMinor > 0 &&
      Number.isSafeInteger(row.carryMinor) && row.carryMinor >= 0 && Number.isSafeInteger(row.limitMinor + row.carryMinor));
    unique(limits, limitKey(row));
  }
  const ids = new Set();
  const patterns = new Set();
  for (const row of plan.rules) {
    shape(row, ["id", "pattern", "direction", "categoryId", "priority", "enabled"]);
    check(ledgerId(row.id) && validText(row.pattern) && typeof row.enabled === "boolean" &&
      ["income", "expense"].includes(row.direction) && categories.get(row.categoryId)?.kind === row.direction &&
      Number.isSafeInteger(row.priority) && row.priority >= 0, "Check the rule text, direction and priority.");
    unique(ids, row.id);
    unique(patterns, JSON.stringify([row.categoryId, row.pattern.toLowerCase()]), "That rule already exists.");
  }
  const skipped = new Set();
  for (const row of plan.skips) {
    shape(row, ["templateId", "month"]);
    check(ledgerId(row.templateId) && typeof row.month === "string" && calendarDay(row.month + "-01"));
    unique(skipped, JSON.stringify([row.templateId, row.month]));
  }
  return plan;
}

export function changePlan(plan, action) {
  const { type, id } = action;
  const category = plan.categories.find(item => item.id === id);
  let patch;
  switch (type) {
    case "setContributions":
      check(["INR", "USD"].includes(action.currency) && Array.isArray(action.rows) &&
        action.rows.every(row => row?.currency === action.currency));
      patch = { contributions: [...(plan.contributions ?? []).filter(row => row.currency !== action.currency), ...action.rows] };
      break;
    case "create":
      patch = { categories: [...plan.categories, { id, kind: action.kind, name: clean(action.name), archived: false,
        icon: action.icon ?? "category", colorToken: action.colorToken ?? "primary" }] };
      break;
    case "rename":
    case "archive":
      check(category, "Category no longer available.");
      patch = { categories: plan.categories.map(item => item !== category ? item : type === "archive"
        ? { ...item, archived: action.archived }
        : { ...item, name: clean(action.name), icon: action.icon ?? item.icon, colorToken: action.colorToken ?? item.colorToken }) };
      break;
    case "setLimits": {
      const keys = new Set(action.rows.map(limitKey));
      check(action.rows.every(row => plan.categories.some(item => item.id === row.categoryId && !item.archived)));
      patch = { limits: [...plan.limits.filter(row => !keys.has(limitKey(row))), ...action.rows] };
      break;
    }
    case "clearLimit":
      patch = { limits: plan.limits.filter(row => limitKey(row) !== limitKey(action)) };
      break;
    case "saveRule": {
      const rule = { ...action.rule, pattern: clean(action.rule.pattern) };
      check(plan.categories.some(item => item.id === rule.categoryId && !item.archived));
      patch = { rules: [...plan.rules.filter(item => item.id !== rule.id), rule] };
      break;
    }
    case "deleteRule":
      patch = { rules: plan.rules.filter(item => item.id !== id) };
      break;
    case "skip":
      patch = { skips: [...plan.skips, { templateId: id, month: action.month }] };
      break;
    default:
      throw Error("Unknown plan action");
  }
  const next = readPlan({ ...plan, ...patch });
  // Older readers require exactly the original five keys. Never remove other currencies.
  if (type === "setContributions" && next.contributions.length === 0) delete next.contributions;
  return next;
}

// Existing archived assignments survive unrelated edits and backup recovery.
export function checkAssignments(plan, group, rows, previous = null) {
  const catalog = new Map(plan.categories.map(item => [item.id, item]));
  const old = new Map(previous?.map(item => [item?.id, item?.categoryId]));
  for (const row of rows) {
    if (row?.categoryId === undefined) continue;
    const category = catalog.get(row.categoryId);
    check(category && category.kind === categoryKind(group, row.cashTreatment) &&
      (!category.archived || !previous || old.get(row.id) === row.categoryId),
    "This category is unavailable for this entry. Review the latest categories.");
  }
}
