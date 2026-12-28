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
assert(base > 0 && base < pie && base < trend, "Dashboard should defer both chart modules");
assert(pie < both && trend < both, "Dashboard charts should load independently");
console.log("Entry bytes", entry, "Additional Dashboard bytes", { base, pie, trend, both });
