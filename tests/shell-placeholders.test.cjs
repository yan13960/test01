const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const source = fs.readFileSync(path.join(root, "app.js"), "utf8");

test("the initial shell does not expose demo user or business values", () => {
  assert.doesNotMatch(html, /林晓敏|交付运营/);
  assert.doesNotMatch(html, /<span class="nav-count"[^>]*>\s*\d+\s*<\/span>/);
  assert.doesNotMatch(html, /所有数据已同步/);
  assert.match(html, /class="sidebar-footer"><\/div>/);
  assert.match(html, /class="profile-button" aria-label="账号与密码"><span class="avatar avatar-indigo"><\/span>/);
});

test("navigation helpers load before the application", () => {
  const helpers = html.indexOf('src="navigation.js"');
  const app = html.indexOf('src="app.js"');
  assert.ok(helpers >= 0, "navigation helpers should be loaded");
  assert.ok(app > helpers, "navigation helpers should load before app.js");
});

test("business badges stay hidden until their real counts are available", () => {
  assert.match(html, /data-view="tasks"[\s\S]*class="nav-count" hidden/);
  assert.match(html, /data-view="quality"[\s\S]*class="nav-count warning" hidden/);
  assert.match(html, /data-view="delivery"[\s\S]*class="nav-dot" hidden/);
  assert.match(source, /taskCount\.hidden = count === 0/);
  assert.match(source, /qualityCount\.hidden = count === 0/);
  assert.match(source, /deliveryDot\.hidden = !state\.data\.deliveries\.some/);
});
