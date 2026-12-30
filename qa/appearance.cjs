const assert = require("node:assert/strict");
const path = require("node:path");
const { AxeBuilder } = require("@axe-core/playwright");

async function audit(page, name, errors, checks) {
  const report = await new AxeBuilder({ page }).analyze();
  checks[name] = report.violations.map(v => ({ rule: v.id, count: v.nodes.length }));
  for (const violation of report.violations) {
    errors.push(name + " " + violation.id + ": " + violation.nodes.map(n =>
      n.target + " " + n.failureSummary).join(", "));
  }
}

async function checkAppearance(page, width, out, errors) {
  const checks = {};
  const trigger = page.getByRole("button", { name: "Open theme settings" });
  const dialog = page.getByRole("dialog", { name: "Appearance" });
  const radio = name => dialog.getByRole("radio", { name, exact: true });
  const button = name => dialog.getByRole("button", { name, exact: true });
  const hex = dialog.getByRole("textbox", { name: /Hex color/ });
  const mode = () => page.locator("html").getAttribute("data-theme");
  const shot = name => page.screenshot({ path: path.join(out, width + "-" + name + ".png") });
  const bounds = async () => {
    await waitForDialogEntry(dialog);
    const box = await dialog.boundingBox();
    const size = page.viewportSize();
    assert(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width + 0.5 &&
      box.y + box.height <= size.height + 0.5, "Clipped dialog at " + size.width);
    if (size.width >= 1024) {
      assert(box.x + box.width >= size.width - 40 && box.y <= 120,
        "Expected Appearance popover anchored top-right at " + size.width);
    }
    const backdropBg = await dialog.evaluate(el => getComputedStyle(el, "::backdrop").backgroundColor);
    assert(backdropBg === "rgba(0, 0, 0, 0)" || backdropBg === "transparent",
      "Expected transparent popover backdrop, got " + backdropBg);
    const overflow = await dialog.evaluate(el => [el, ...el.querySelectorAll("*")].filter(
      n => n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 1 && n.tagName !== "INPUT"
    ).map(n => n.className));
    assert.deepEqual(overflow, [], "Content overflow at " + size.width + ": " + overflow);
  };
  await trigger.press("Enter");
  await dialog.waitFor();
  await bounds();
  assert(await button("Close").evaluate(el => el === document.activeElement));
  for (const name of ["Dark", "AMOLED", "Light"]) {
    await radio(name).check();
    assert.equal(await mode(), name.toLowerCase());
  }
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert(await trigger.evaluate(el => el === document.activeElement));
  assert.equal(await page.evaluate(() => localStorage.length), 0);

  if (![320, 390, 1440].includes(width)) return checks;
  await trigger.click();
  await radio("System").press("ArrowRight");
  assert(await radio("Light").isChecked());
  await radio("Light").press("ArrowRight");
  assert(await radio("Dark").isChecked());
  await radio("Lavender").check();
  await shot("Appearance-dark");
  await audit(page, "appearance-dark", errors, checks);
  await radio("AMOLED").check();
  await hex.fill("#oops");
  assert(await button("Apply").isDisabled());
  assert.equal(await hex.getAttribute("aria-invalid"), "true");
  await hex.fill("F5B905");
  assert(await radio("Custom").isChecked());
  await shot("Appearance-amoled");
  await audit(page, "appearance-amoled", errors, checks);
  await dialog.getByRole("switch").check();
  await bounds();
  await button("Apply").click();
  await page.reload();
  await trigger.waitFor();
  await page.locator(".wt-dashboard").waitFor();
  assert.equal(await mode(), "amoled");
  assert.equal(await page.locator("html").getAttribute("data-font"), "system");
  await shot("Dashboard-amoled");
  await audit(page, "dashboard-amoled", errors, checks);
  await trigger.click();
  assert.equal(await hex.inputValue(), "#f5b905");
  await button("Reset").click();
  assert(await radio("Dark").isChecked());
  assert(await radio("Sage").isChecked());
  assert.equal(await mode(), "dark");
  await radio("System").check();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForSelector('html[data-theme="dark"]');
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForSelector('html[data-theme="light"]');
  await button("Cancel").click();
  assert.equal(await mode(), "amoled");

  await trigger.click();
  await button("Reset").click();
  await radio("Light").check();
  const input = dialog.locator('input[type="file"]');
  await input.setInputFiles({ name: "bad.png", mimeType: "image/png", buffer: Buffer.from("invalid") });
  await dialog.getByRole("alert").waitFor();
  assert(await radio("Sage").isChecked());
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 8;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#3377cc";
    ctx.fillRect(0, 0, 8, 8);
    return canvas.toDataURL().split(",")[1];
  });
  await input.setInputFiles({ name: "swatch.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await dialog.locator('input[type="radio"][value="custom"]:checked').waitFor();
  assert.equal(await hex.inputValue(), "#3377cc");
  await hex.focus();
  await shot("Appearance-light");
  await audit(page, "appearance-light", errors, checks);
  await button("Apply").click();
  assert.equal(await page.evaluate(() => localStorage.getItem("wealthtracker.theme.customAccent")), "#3377cc");
  assert(await page.evaluate(() => Object.keys(localStorage).every(key =>
    key.startsWith("wealthtracker.theme.") && localStorage.getItem(key).length < 12)));

  if (width === 390) {
    await page.setViewportSize({ width: 844, height: 390 });
    await trigger.click();
    await bounds();
    await hex.focus();
    await shot("Appearance-landscape");
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await trigger.click();
  await button("Reset").click();
  await button("Apply").click();
  assert.equal(await mode(), "dark");
  await shot("Dashboard-dark");
  await audit(page, "dashboard-dark", errors, checks);
  await page.evaluate(() => localStorage.clear());
  return checks;
}

async function waitForDialogEntry(dialog) {
  // A visible sheet can still be translating up from below the viewport.
  await dialog.evaluate(el => Promise.all(el.getAnimations()
    .filter(animation => ["wt-sheet-in", "wt-dialog-in", "wt-popover-in"].includes(animation.animationName))
    .map(animation => animation.finished)));
}

module.exports = { checkAppearance, audit, waitForDialogEntry };
