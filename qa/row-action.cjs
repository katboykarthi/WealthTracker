// Opens the overflow (⋮) menu for a table row, or taps the compact mobile row to open its detail modal.
async function rowAction(page, menuName, itemName) {
  const menuBtn = page.getByRole("button", { name: "Actions for " + menuName, exact: true });
  const compactRow = page.locator(".wt-compact-list:visible .wt-compact-row-btn").filter({ hasText: menuName }).first();
  await menuBtn.or(compactRow).first().waitFor();
  if (await menuBtn.isVisible().catch(() => false)) {
    await menuBtn.click();
    await page.getByRole("menuitem", { name: itemName, exact: true }).click();
    return;
  }
  await compactRow.click();
  await page.getByRole("dialog").getByRole("button", { name: itemName, exact: true }).click();
}

async function waitRowAction(page, menuName) {
  const menuBtn = page.getByRole("button", { name: "Actions for " + menuName, exact: true });
  const compactRow = page.locator(".wt-compact-list:visible .wt-compact-row-btn").filter({ hasText: menuName }).first();
  await menuBtn.or(compactRow).first().waitFor();
}

module.exports = { rowAction, waitRowAction };
