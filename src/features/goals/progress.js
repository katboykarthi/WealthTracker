import { validAssetId } from "../wealth/identity";

// Selects used to save string IDs, even when the asset has a numeric ID.
// Prefer the original type and only fall back to an unambiguous string match.
export function linkCandidates(goal, assets) {
  const id = goal?.linkedAssetId;
  if (goal?.trackBy !== "asset" || goal.linkedAssetDeleted || !validAssetId(id)) return [];
  const exact = assets.filter(asset => asset.id === id);
  if (exact.length) return exact;
  return assets.filter(asset => validAssetId(asset.id) && String(asset.id) === String(id));
}

export function linkedAsset(goal, assets) {
  const matches = linkCandidates(goal, assets);
  return matches.length === 1 ? matches[0] : null;
}

// Removing one of several possible matches must not activate a different
// holding on the next read. Keep the fallback until the user chooses a link.
export function linkChanged(goal, before, after) {
  const prior = linkCandidates(goal, before);
  if (!prior.length) return false;
  const next = linkCandidates(goal, after);
  return prior.length !== next.length || prior[0].id !== next[0].id;
}

export function eligibleAsset(asset, currency) {
  return asset?.value != null && Number.isFinite(Number(asset.value)) && Number(asset.value) >= 0 &&
    (!asset.currency || asset.currency === currency);
}

export function goalProgress(goal, assets, currency = "INR") {
  // Resolve identity first so a different holding cannot become the match
  // just because the exact one was filtered out of the portfolio.
  const linked = linkedAsset(goal, assets);
  const asset = eligibleAsset(linked, currency) ? linked : null;
  const current = Number(asset?.value ?? goal.manualCurrent ?? goal.current ?? 0);
  const target = Number(goal.target);
  const percent = target > 0 ? Math.max(0, Math.min(100, current / target * 100)) : 0;
  const remaining = Math.max(0, target - current);
  const status = percent >= 100 ? "Achieved" : percent >= 60 ? "On track" : percent >= 25 ? "In progress" : "Just started";
  return { asset, current, percent, remaining, status };
}

export function daysUntil(date, today = new Date()) {
  if (!date) return null;
  const target = Date.parse(date);
  if (!Number.isFinite(target)) return null;
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.ceil((target - start) / 86400000);
}

export function goalDeadline(months, today = new Date()) {
  const last = new Date(Date.UTC(today.getFullYear(), today.getMonth() + months + 1, 0));
  last.setUTCDate(Math.min(today.getDate(), last.getUTCDate()));
  return last.toISOString().slice(0, 10);
}
