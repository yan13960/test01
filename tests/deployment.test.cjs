const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const dockerfile = fs.readFileSync(path.join(root, "Dockerfile"), "utf8");

test("the Docker build copies every local frontend asset referenced by the shell", () => {
  const assets = [...html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((asset) => !/^(?:https?:)?\/\//.test(asset));

  assert.ok(assets.includes("navigation.js"));
  for (const asset of assets) {
    assert.match(dockerfile, new RegExp(`\\b${asset.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`));
  }
});
