const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const root = path.resolve(process.env.BUILD_PATH || "build");
const assets = JSON.parse(fs.readFileSync(path.join(root, "asset-manifest.json"), "utf8"));
const files = ["index.html", "manifest.webmanifest", "wallet-192.png", "wallet-512.png", "wallet-maskable.png"];
for (const url of Object.values(assets.files)) {
  const file = url.slice(url.indexOf("static/"));
  if (/^static\/(css|js|media)\/[\w.-]+\.(js|mjs|css|svg|png|woff2)$/.test(file)) files.push(file);
}
const worker = fs.readFileSync(path.join(__dirname, "shell-worker.js"), "utf8");
const version = createHash("sha256").update(worker);
for (const file of files) version.update(file).update(fs.readFileSync(path.join(root, file)));
const header = "const version = " + JSON.stringify(version.digest("hex").slice(0, 16)) +
  ";\nconst files = " + JSON.stringify([...new Set(files)]) + ";\n";
fs.writeFileSync(path.join(root, "shell-worker.js"), header + worker);
