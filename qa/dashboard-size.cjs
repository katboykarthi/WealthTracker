// Build with npm run build -- --manifest and pass the build directory here.
// Measure production JavaScript dependencies, excluding service worker prefetch.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(process.argv[2]);
const graph = JSON.parse(fs.readFileSync(path.join(root, ".vite/manifest.json"), "utf8"));
const dashboard = "src/pages/Dashboard/Dashboard.jsx";
const allocation = "src/pages/Dashboard/AllocationChart.jsx";
const history = "src/design-system/components/TrendChart.jsx";

function bytes(entries) {
  const seen = new Set();
  function visit(key) {
    if (seen.has(key)) return 0;
    seen.add(key);
    const { file, imports = [] } = graph[key];
    return fs.statSync(path.join(root, file)).size + imports.reduce((sum, child) => sum + visit(child), 0);
  }
  return entries.reduce((sum, key) => sum + visit(key), 0);
}

const entry = bytes(["index.html"]);
const additional = (...charts) => bytes(["index.html", dashboard, ...charts]) - entry;
const base = additional();
const pie = additional(allocation);
const trend = additional(history);
const both = additional(allocation, history);
const cloud = "src/services/database/cloud.js";
assert(graph[cloud]?.isDynamicEntry && bytes(["index.html", cloud]) > entry, "Database should load after authentication");
const scripts = path.join(root, "static/js");
const chunks = fs.readdirSync(scripts).filter(file => file.endsWith(".js"));
assert.equal(chunks.filter(name => name.startsWith("spreadsheet.")).length, 1, "Share one spreadsheet parser");
for (const file of chunks) {
  assert(fs.statSync(path.join(scripts, file)).size <= 500000, file + " exceeds 500 kB");
}
assert(base > 0 && base < pie && base < trend, "Dashboard should defer both chart modules");
assert(pie < both && trend < both, "Dashboard charts should load independently");
console.log("Entry bytes", entry, "Additional Dashboard bytes", { base, pie, trend, both });
