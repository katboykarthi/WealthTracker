const assert = require("node:assert/strict");
const path = require("node:path");
const { audit } = require("./appearance.cjs");

async function checkStatement(page, width, out, errors, checks) {
  await page.getByRole("button", { name: "Income & Expenses" }).click();
  const file = {
    name: "example.csv", mimeType: "text/csv",
    buffer: Buffer.from("Date,Narration,Amount,Ref No\n01/03/26,Cafe,-2.55,A\n02/03/26,Cafe,-3.99,B\n02/03/26,Refund,1.50,C\n31/02/26,Invalid,88.00,D")
  };
  const upload = () => page.locator('input[type="file"]').setInputFiles(file);
  const dialog = page.getByRole("dialog", { name: "Review statement" });
  const button = name => page.getByRole("button", { name, exact: true });
  await upload();
  await dialog.waitFor();
  assert.equal(await dialog.locator("input:checked").count(), 3);
  assert.equal(await dialog.locator("input:disabled").count(), 1);
  await dialog.getByText("₹6.54", { exact: true }).waitFor();
  assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.screenshot({ path: path.join(out, width + "-Statement.png") });
  await audit(page, "statement", errors, checks);
  await button("Cancel").click();
  await upload();
  await button("Import 3").click();
  await button("Undo").waitFor();
  await upload();
  await dialog.getByText(/3 possible duplicates/).waitFor();
  assert(await button("Import 0").isDisabled());
  await dialog.getByRole("textbox", { name: /Account nickname/ }).fill("Second account");
  assert(await button("Import 3").isEnabled());
  await button("Cancel").click();
  await button("Undo").click();
  await button("Undo import").click();
  await upload();
  await button("Import 3").waitFor();
  await button("Cancel").click();
}

module.exports = { checkStatement };
