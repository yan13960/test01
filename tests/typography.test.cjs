const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const css = fs.readFileSync(path.join(__dirname, "..", "glass.css"), "utf8");
const readability = css.slice(css.indexOf("/* Readability layer:"));

test("the interface uses a Chinese-first sans-serif font stack and readable base size", () => {
  assert.match(css, /"Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC"/);
  assert.match(css, /html\s*\{[^}]*font-size:\s*16px/s);
  assert.match(css, /body\s*\{[^}]*font-size:\s*16px[^}]*line-height:\s*1\.55/s);
});

test("navigation, body copy, tables and form controls use readable font sizes", () => {
  assert.match(readability, /\.breadcrumbs\s*\{[^}]*font-size:\s*14px/s);
  assert.match(readability, /\.page-heading p\s*\{[^}]*font-size:\s*15px[^}]*line-height:\s*1\.7/s);
  assert.match(readability, /\.task-table td,\s*\.generic-table td\s*\{[^}]*font-size:\s*14px[^}]*line-height:\s*1\.6/s);
  assert.match(readability, /\.filter-label,\s*\.filter-count,\s*\.filter-option,\s*\.filter-option small\s*\{[^}]*font-size:\s*13px/s);
  assert.match(readability, /\.field-label\s*\{[^}]*font-size:\s*14px/s);
  assert.match(readability, /\.field-label input, \.field-label select\s*\{[^}]*font-size:\s*15px/s);
});

test("the readability layer does not reintroduce very small text", () => {
  const sizes = [...readability.matchAll(/font-size:\s*([\d.]+)px/g)].map((match) => Number(match[1]));
  assert.ok(sizes.length > 0);
  assert.ok(Math.min(...sizes) >= 11, `expected readable fonts, found ${Math.min(...sizes)}px`);
});
