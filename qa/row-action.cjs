// Opens the single overflow (⋮) menu for a table/card row and selects an item.
async function rowAction(page, menuName, itemName) {
  await page.getByRole("button", { name: "Actions for " + menuName, exact: true }).click();
  await page.getByRole("menuitem", { name: itemName, exact: true }).click();
}

async function waitRowAction(page, menuName) {
  await page.getByRole("button", { name: "Actions for " + menuName, exact: true }).waitFor();
}

module.exports = { rowAction, waitRowAction };
