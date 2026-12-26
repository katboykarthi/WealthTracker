// Test-only stand-in for trusted approval. The reviewer recomputes the
// complete dry run from the supplied fixtures, separate from the writer.
const assert = require("node:assert/strict");
const path = require("node:path");
const { doc, writeBatch } = require("firebase/firestore");

async function approve(client, outdir, owner, profile, accounts, decisions, { freezeLegacy = false, returnChoices } = {}) {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8189");
  assert.equal(process.env.GCLOUD_PROJECT, "demo-wealthtracker");
  const { cashManifest, dryRunCash } = require(path.join(outdir, "migration.cjs"));
  const reviewed = await dryRunCash(profile, accounts, decisions, returnChoices);
  const { header, pages, pending } = cashManifest(reviewed);
  if (freezeLegacy) header.freezeLegacy = true;
  const db = client("demo-reviewer", { cashReviewerFor: owner });
  const ref = doc(db, "profiles", owner, "manifests", reviewed.runId);
  const batch = writeBatch(db);
  batch.set(ref, header);
  const progress = doc(db, "profiles", owner, "checkpoints", reviewed.runId);
  batch.set(progress, { reviewId: header.reviewId, completed: 0, sequences: [], keys: [] });
  pending.forEach(page => batch.set(doc(progress, "pending", String(page.number)), page));
  pages.forEach((page, i) => batch.set(doc(ref, "pages", String(i)), page));
  await batch.commit();
  return { header, pages, pending };
}
module.exports = { approve };
