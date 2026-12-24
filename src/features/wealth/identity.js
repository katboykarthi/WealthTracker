// A numeric ID and its string form are distinct records. Missing and repeated
// IDs can still be edited locally by reference, but cannot identify a link.
export function uniqueAssetIds(assets) {
  const seen = new Set();
  const unique = new Set();
  for (const { id } of assets) {
    if (!(typeof id === "string" && id.trim()) && !Number.isFinite(id)) continue;
    if (seen.has(id)) unique.delete(id);
    else unique.add(id);
    seen.add(id);
  }
  return unique;
}
