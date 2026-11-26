import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");

test("工作台页面包含主要业务导航和演示挂载点", () => {
  for (const label of ["日常工作", "任务管理", "项目进度", "交付管理", "质量管理", "系统设置"]) {
    assert.ok(html.includes(label), `导航缺少：${label}`);
  }
  assert.match(html, /id="pageContent"/);
  assert.match(html, /id="taskDialog"/);
});

test("原型覆盖工作台、交付、质量和 MES/ERP 规划页面", () => {
  for (const view of ["home", "tasks", "projects", "delivery", "quality", "settings"]) {
    assert.match(app, new RegExp(`${view}: \\[`), `缺少页面路由：${view}`);
  }
  assert.match(app, /质量问题从发现、整改到复验关闭/);
  assert.match(app, /MES 系统/);
  assert.match(app, /ERP 系统/);
});

test("原型提供任务创建、导航和小屏适配", () => {
  assert.match(app, /showModal\(\)/);
  assert.match(app, /任务已创建/);
  assert.match(app, /function navigate\(view\)/);
  assert.match(css, /@media\(max-width:680px\)/);
});
test("演示任务会在本机持久保存，且用户输入经过 HTML 转义", () => {
  assert.match(app, /localStorage\.setItem\(STORAGE_KEY/);
  assert.match(app, /escapeHtml\(title\)/);
  assert.match(app, /savedState\.tasks = tasks/);
});

test("日程、计划、记录、资料和协作入口可录入演示内容", () => {
  for (const kind of ["日程", "计划", "记录", "资料", "评论"]) {
    assert.ok(app.includes(`data-entry="${kind}"`), `缺少${kind}录入入口`);
  }
  assert.match(app, /savedState\.entries\.unshift/);
});
