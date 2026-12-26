// Run after git fetch origin. Only public build assets are requested.
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");

function git(...args) {
  return execFileSync("git", args, { cwd: __dirname, maxBuffer: 16 * 1024 * 1024 });
}

async function check() {
  const revision = git("rev-parse", "origin/gh-pages").toString().trim();
  const main = git("rev-parse", "origin/main").toString().trim();
  assert.equal(git("log", "-1", "--format=%s", revision).toString().trim(), "deploy: " + main);
  const read = file => git("show", revision + ":" + file);
  const assets = Object.keys(JSON.parse(read("asset-manifest.json")).files);
  assert(assets.some(file => file.startsWith("static/js/main.")));
  const paths = ["index.html", "manifest.webmanifest", "shell-worker.js", "asset-manifest.json",
    ...assets.filter(file => file.startsWith("static/"))];
  for (const file of paths) {
    const expected = read(file);
    const response = await fetch("https://katboykarthi.github.io/WealthTracker/" + file, {
      redirect: "error", signal: AbortSignal.timeout(30000),
    });
    assert(response.ok, file + " returned " + response.status);
    assert(expected.equals(Buffer.from(await response.arrayBuffer())), file + " differs from Pages artifact");
  }
  console.log("Verified", paths.length, "live files for", main);
}

check().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
