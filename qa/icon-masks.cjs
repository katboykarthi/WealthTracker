// Run independently with real symbol assets in all three Playwright engines.
const { build } = require("esbuild");
const { chromium, firefox, webkit } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");

async function run() {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: path.resolve(__dirname, ".."),
      loader: "jsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import Icon from "./src/design-system/Icon";
        const invalid = ["constructor", "__proto__", undefined, "missing"];
        createRoot(document.body).render(<>
          <Icon name="help" /><Icon name="wallet" />
          <Icon name="overview" /><Icon name="overview" filled />
          {invalid.map((name, i) => <Icon key={i} name={name} filled />)}
        </>);
      `,
    },
    define: { "process.env.NODE_ENV": '"production"' },
    jsx: "automatic", loader: { ".svg": "dataurl" }, write: false, bundle: true,
  });
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch(engine === chromium ? { channel: process.env.QA_BROWSER || "chrome" } : {});
    try {
      const page = await browser.newPage();
      await page.addScriptTag({ content: outputFiles[0].text });
      await page.waitForSelector("span:nth-child(8)");
      const icons = await page.locator("span").evaluateAll(nodes => nodes.map(node => ({
        image: getComputedStyle(node).maskImage,
        hidden: node.getAttribute("aria-hidden"),
        width: node.offsetWidth,
      })));
      assert.equal(icons.length, 8);
      for (const icon of icons) {
        assert(icon.image.includes("data:image/svg"), "Expected a bundled SVG mask");
        assert.equal(icon.hidden, "true");
        assert.equal(icon.width, 24);
      }
      const [help, wallet, outline, filled, ...fallbacks] = icons.map(icon => icon.image);
      assert.equal(new Set([help, wallet, outline, filled]).size, 4);
      assert(fallbacks.every(image => image === help), "Invalid names must show help");
      if (engine === chromium) {
        await page.addStyleTag({ content: "body { color: #eee; background: #111; }" });
        for (const colorScheme of ["light", "dark"]) {
          await page.emulateMedia({ forcedColors: "active", colorScheme });
          const colors = await page.evaluate(() => ({
            active: matchMedia("(forced-colors: active)").matches,
            ink: getComputedStyle(document.body).color,
            paper: getComputedStyle(document.body).backgroundColor,
            masks: Array.from(document.querySelectorAll("span"), node => getComputedStyle(node).backgroundColor),
          }));
          assert(colors.active);
          assert.notEqual(colors.ink, colors.paper);
          assert.deepEqual([...new Set(colors.masks)], [colors.ink], "Masks must use the forced foreground");
        }
      }
      console.log(engine.name(), "passed eight icon cases");
    } finally {
      await browser.close();
    }
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
