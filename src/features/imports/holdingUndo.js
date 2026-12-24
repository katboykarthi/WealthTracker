import { equal } from "../../services/database/equal";
import { linkedAsset } from "../goals/progress";
import { uniqueAssetIds } from "../wealth/identity";

// Keep just the latest step. A restored batch label can reappear in history,
// but its old recovery copies must never grow into a chain of snapshots.
function withoutUndo(asset) {
  if (!asset.holdingImport?.undo) return asset;
  const holdingImport = { ...asset.holdingImport };
  delete holdingImport.undo;
  return { ...asset, holdingImport };
}

export function withHoldingUndo(item, existing) {
  const undo = { version: 1, expected: item, previous: existing ? withoutUndo(existing) : null };
  return { ...item, holdingImport: { ...item.holdingImport, undo } };
}

function unavailable(asset, unique) {
  const { id, holdingImport: { undo, batchId } } = asset;
  if (undo?.version !== 1) return "No recovery data for this import.";
  if (!unique.has(id)) return "Missing or repeated holding ID.";
  if (!equal(withoutUndo(asset), undo.expected)) return "Changed since import. This holding will stay as it is.";
  const { previous } = undo;
  if (previous === null ? typeof id !== "string" || !id.startsWith(batchId + "/")
    : !previous || previous.id !== id || previous.typeId !== asset.typeId ||
      (previous.currency && previous.currency !== asset.currency) || previous.holdingImport?.undo) {
    return "Can’t verify the original holding.";
  }
  return "";
}

export function reviewHoldingUndo(assets, goals, batchId) {
  const unique = uniqueAssetIds(assets);
  const links = new Map();
  for (const goal of goals) {
    const asset = linkedAsset(goal, assets);
    if (!asset) continue;
    if (!links.has(asset)) links.set(asset, []);
    links.get(asset).push(goal);
  }
  return assets.filter(asset => batchId && asset.holdingImport?.batchId === batchId).map(asset => {
    const linked = links.get(asset) || [];
    return { asset, previous: asset.holdingImport.undo?.previous, linked, error: unavailable(asset, unique) };
  });
}

export function undoHoldingsPatch({ assets, goals }, { undoHoldings, selected, reviewedGoals }) {
  const chosen = new Set(selected);
  const rows = reviewHoldingUndo(assets, goals, undoHoldings).filter(row => chosen.has(row.asset));
  if (goals !== reviewedGoals || !chosen.size || chosen.size !== selected.length ||
      rows.length !== chosen.size || rows.some(row => row.error)) {
    throw Error("Review the current holdings and goals before undoing");
  }
  const restore = new Map(rows.map(row => [row.asset, row.previous]));
  const detached = new Set(rows.filter(row => !row.previous).flatMap(row => row.linked));
  // Include goals even if unchanged. A new link on another device must
  // invalidate the confirmation before any part of the undo is committed.
  return {
    assets: assets.flatMap(asset => restore.has(asset) ? restore.get(asset) ?? [] : asset),
    goals: detached.size ? goals.map(goal => detached.has(goal) ? { ...goal, linkedAssetDeleted: true } : goal) : goals,
  };
}
