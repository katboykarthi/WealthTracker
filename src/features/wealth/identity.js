export function validAssetId(id) {
  return typeof id === "string" ? Boolean(id.trim()) : Number.isFinite(id);
}

// A numeric ID and its string form are distinct records. Missing and repeated
// IDs can still be edited locally by reference, but cannot identify a link.
export function uniqueAssetIds(assets) {
  const seen = new Set();
  const unique = new Set();
  for (const { id } of assets) {
    if (!validAssetId(id)) continue;
    if (seen.has(id)) unique.delete(id);
    else unique.add(id);
    seen.add(id);
  }
  return unique;
}
