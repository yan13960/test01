const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const routeMatch = source.match(/const ROUTES = \{([\s\S]*?)\};/);
const iconMatch = source.match(/const MODULE_ICONS = \{([\s\S]*?)\n\};/);
const moduleMatch = source.match(/const MODULES = \[\n([\s\S]*?)\n\];/);
const externalMatch = source.match(/const EXTERNAL_MODULES = \{([\s\S]*?)\n\};/);
assert.ok(routeMatch && iconMatch && moduleMatch && externalMatch, "navigation configuration should be present");

const routes = Function(`return ({${routeMatch[1]}})`)();
const icons = Function(`return ({${iconMatch[1]}})`)();
const modules = Function("MODULE_ICONS", `return ([${moduleMatch[1]}])`)(icons);
const externalModules = Function(`return ({${externalMatch[1]}})`)();

test("the four external systems are available as dock modules with matching routes and SVG icons", () => {
  const expected = [
    ["gpu-monitor", "GPU压测监测看板"],
    ["gpu-qc", "GPUQC分析"],
    ["erp", "ERP系统管理"],
    ["mes", "MES系统管理"],
  ];

  for (const [view, label] of expected) {
    const menu = modules.find(([key]) => key === view);
    assert.ok(menu, `${label} should be in the module dock`);
    assert.equal(menu[1], label);
    assert.equal(routes[view]?.label, label, `${label} should resolve to an app route`);
    assert.match(menu[2], /^<svg\b/, `${label} should use an SVG icon`);
    assert.equal(routes[view].api, null, `${label} should not request fabricated local business data`);
  }
});

test("all external system routes have an explicit not-configured landing state", () => {
  assert.equal(externalModules["gpu-monitor"].url, "http://10.0.28.101:8080/");
  assert.equal(externalModules["gpu-qc"].url, "http://10.0.11.156/");
  for (const view of ["erp", "mes"]) assert.match(externalModules[view]?.description || "", /尚未配置。/);
  assert.match(source, /访问地址待配置/);
  assert.match(source, /target=\"_blank\"/);
  assert.match(source, /EXTERNAL_MODULES\[view\]\?\.url[\s\S]*window\.open/);
  assert.match(source, /result\.type === \"module\"[\s\S]*window\.open/);
});
