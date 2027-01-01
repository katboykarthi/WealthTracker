// Static UI rules that apply to every page. Run: npm run audit:ui
const fs = require("fs");
const path = require("path");
const src = path.resolve(__dirname, "..", "src");
const files = fs.readdirSync(src, { recursive: true })
  .map(f => f.split(path.sep).join("/"))
  .filter(f => /\.jsx?$/.test(f) && !/\.test\./.test(f));
const screen = f => /^(pages|features|workflow-ui)\//.test(f);
const rules = [
  ["page-shell: route pages render FinancePage", f => /^pages\/(\w+)\/(\1|AssetAllocation)\.jsx$/.test(f), s => !/<(FinancePage|CashRecords)\b/.test(s)],
  ["title: no hand-written <h1> (use FinancePage)", f => screen(f) && f !== "features/auth/EntryLayout.jsx", s => /<h1[\s>]/.test(s)],
  ["tabs: no hand-rolled toggle groups (use TabList or ChoiceGroup)", f => /^(pages|features)\//.test(f), s => /aria-pressed=|role="tablist"/.test(s)],
  ["tablist: no hand-rolled tablists in workflow-ui (use TabList)", f => /^workflow-ui\//.test(f), s => /role="tablist"/.test(s)],
  ["motion: GSAP only through design-system/motion", f => !f.startsWith("design-system/motion/"), s => /(from|import\()\s*["']gsap/.test(s)],
  ["numbers: no page-local count-up (use AnimatedValue)", screen, s => /useCountUp/.test(s)],
  ["color: no hex colours in components (use tokens)", screen, s => /["'`]#[0-9a-fA-F]{3,8}\b/.test(s)],
];
let count = 0;
for (const [name, applies, broken] of rules) {
  const bad = files.filter(f => applies(f) && broken(fs.readFileSync(path.join(src, f), "utf8")));
  count += bad.length;
  console.log((bad.length ? "FAIL " : "PASS ") + name);
  bad.forEach(f => console.log("     src/" + f));
}
process.exitCode = count ? 1 : 0;
