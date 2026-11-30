const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");
const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
const technical = fs.readFileSync(path.join(root, "docs", "技术方案.md"), "utf8");

test("documentation records the runnable frontend and backend test commands", () => {
  assert.match(readme, /Node\.js 20\+/);
  assert.match(readme, /npm test/);
  assert.match(readme, /mvn test/);
  assert.doesNotMatch(readme, /当前 Docker Engine 服务停止/);
});

test("technical design distinguishes current implementation from future evolution", () => {
  assert.match(technical, /当前实现与演进建议/);
  assert.match(technical, /原生 HTML \/ CSS \/ JavaScript/);
  assert.match(technical, /work_items/);
  assert.match(technical, /PostgreSQL 17/);
  assert.doesNotMatch(technical, /浏览器（Vue 3 \/ TypeScript）/);
});
