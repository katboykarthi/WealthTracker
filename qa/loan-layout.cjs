// Synthetic rendering of the real expense picker and its payment split.
const assert = require("node:assert/strict");
const path = require("node:path");
const { build } = require("esbuild");
const { chromium, firefox, webkit } = require("playwright");

async function run() {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: path.resolve(__dirname, ".."), loader: "jsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import "./src/styles/variables.css";
        import "./src/styles/globals.css";
        import { LoanExpenseReview } from "./src/workflow-ui/debt-history-goals/LoanExpenseReview";
        const row = { id: "example", name: "Example loan payment", date: "2026-01-02",
          amountLabel: "INR 120.00", accountLabel: "Example savings", reference: "Example-reference-12345" };
        createRoot(document.querySelector("main")).render(
          <LoanExpenseReview loanName="Sample loan" paymentDate={row.date}
            principalLabel="INR 100.00" interestLabel="INR 15.00" feeLabel="INR 5.00"
            totalLabel={row.amountLabel} candidates={[row]} />
        );
      `,
    },
    bundle: true, write: false, outdir: "out", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".svg": "dataurl", ".woff2": "dataurl" },
  });
  const source = suffix => outputFiles.find(file => file.path.endsWith(suffix)).text;
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch(engine === chromium ? { channel: process.env.QA_BROWSER || "chrome" } : {});
    try {
      const page = await browser.newPage();
      await page.setContent("<!doctype html><main></main>");
      await page.addStyleTag({ content: source(".css") });
      await page.addScriptTag({ content: source(".js") });
      await page.getByRole("radio").waitFor({ timeout: 5000 });
      for (const [width, dir, scale] of [[320, "ltr", 1], [390, "ltr", 1], [320, "rtl", 1],
        [320, "rtl", 2], [768, "ltr", 2], [1440, "ltr", 1]]) {
        await page.setViewportSize({ width, height: 900 });
        const layout = await page.evaluate(async ({ dir, scale }) => {
          document.documentElement.dir = dir;
          document.documentElement.style.fontSize = 16 * scale + "px";
          await document.fonts.ready;
          const targets = document.querySelectorAll("main,fieldset,legend,.wt-dhg-card,.wt-dhg-split,.wt-ler-option");
          const metrics = Array.from(document.querySelectorAll(".wt-dhg-metric"), el => el.getBoundingClientRect());
          return {
            overflow: Array.from(targets).filter(el => {
              const rect = el.getBoundingClientRect();
              return rect.left < -1 || rect.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1;
            }).map(el => el.className || el.tagName),
            columns: new Set(metrics.map(rect => rect.left)).size,
            rows: new Set(metrics.map(rect => rect.top)).size,
          };
        }, { dir, scale });
        assert.deepEqual(layout.overflow, [], engine.name() + " " + width + " " + dir + " " + scale + " " + layout.overflow);
        if (width === 390) assert.deepEqual([layout.columns, layout.rows], [2, 2]);
      }
      console.log(engine.name(), "passed six loan layouts");
    } finally {
      await browser.close();
    }
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
