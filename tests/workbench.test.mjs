import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
let dataDir;
let server;
let base;
let adminCookie;
let qualityCookie;

async function request(path, { cookie, ...options } = {}) {
  const headers = new Headers(options.headers || {});
  if (cookie) headers.set("Cookie", cookie);
  if (options.body && !(options.body instanceof FormData) && typeof options.body !== "string") {
    headers.set("Content-Type", "application/json"); options.body = JSON.stringify(options.body);
  }
  const response = await fetch(`${base}${path}`, { ...options, headers });
  const result = response.status === 204 ? null : await response.json();
  return { response, result };
}

before(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "workbench-test-"));
  const probe = await import("node:net"); const listener = probe.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve)); const port = listener.address().port; await new Promise((resolve) => listener.close(resolve));
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server.js"], { cwd: root, env: { ...process.env, NODE_ENV: "test", PORT: String(port), WORKBENCH_DATA_DIR: dataDir }, stdio: "ignore" });
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (server.exitCode !== null) throw new Error(`server exited with ${server.exitCode}`);
    try { if ((await fetch(`${base}/api/v1/health`)).ok) { ready = true; break; } } catch { /* Wait until the socket starts listening. */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, "server did not start");
});

after(async () => {
  if (server && server.exitCode === null) { server.kill("SIGTERM"); await new Promise((resolve) => server.once("exit", resolve)); }
  if (dataDir) await rm(dataDir, { recursive: true, force: true });
});

test("未初始化时创建首位管理员并登录", async () => {
  const setup = await request("/api/v1/setup"); assert.equal(setup.result.required, true);
  const tooShort = await request("/api/v1/setup", { method: "POST", body: { username: "admin", name: "管理员", organization: "工厂一部", password: "short" } }); assert.equal(tooShort.response.status, 400);
  const created = await request("/api/v1/setup", { method: "POST", body: { username: "admin", name: "管理员", organization: "工厂一部", password: "ProductionPass123!" } }); assert.equal(created.response.status, 201);
  const login = await request("/api/v1/auth/login", { method: "POST", body: { username: "admin", password: "ProductionPass123!" } }); assert.equal(login.response.status, 200);
  adminCookie = login.response.headers.get("set-cookie").split(";", 1)[0];
  assert.equal((await request("/api/v1/auth/me", { cookie: adminCookie })).result.user.role, "admin");
  assert.equal((await request("/api/v1/setup", { method: "POST", body: { username: "other", name: "第二管理员", organization: "工厂一部", password: "ProductionPass456!" } })).response.status, 409);
});

test("未登录接口拒绝访问，静态服务不公开源代码文件", async () => {
  assert.equal((await request("/api/v1/tasks")).response.status, 401);
  assert.equal((await request("/server.js")).response.status, 404);
  const html = await fetch(`${base}/index.html`); assert.equal(html.status, 200); assert.match(await html.text(), /制造运营平台/);
});

test("管理员创建用户，业务角色按授权访问模块", async () => {
  const created = await request("/api/v1/users", { method: "POST", cookie: adminCookie, body: { username: "qc-user", name: "质量员", role: "quality", password: "QualityPass123!" } });
  assert.equal(created.response.status, 201);
  const login = await request("/api/v1/auth/login", { method: "POST", body: { username: "qc-user", password: "QualityPass123!" } }); qualityCookie = login.response.headers.get("set-cookie").split(";", 1)[0];
  assert.equal((await request("/api/v1/projects", { method: "POST", cookie: qualityCookie, body: { title: "未授权项目", owner: "质量员" } })).response.status, 403);
  assert.equal((await request("/api/v1/users", { cookie: qualityCookie })).response.status, 403);
  assert.equal((await request("/api/v1/settings", { cookie: qualityCookie })).response.status, 403);
  const defaultSettings = await request("/api/v1/settings", { cookie: adminCookie }); assert.equal(defaultSettings.result.reminders.hoursBefore, 24);
  const savedSettings = await request("/api/v1/settings/reminders", { method: "PUT", cookie: adminCookie, body: { enabled: true, hoursBefore: 48 } }); assert.equal(savedSettings.result.hoursBefore, 48);
});

test("任务、质量闭环、通知和操作审计写入数据库", async () => {
  const project = await request("/api/v1/projects", { method: "POST", cookie: adminCookie, body: { title: "设备产线", owner: "管理员" } }); assert.equal(project.response.status, 201);
  const task = await request("/api/v1/tasks", { method: "POST", cookie: adminCookie, body: { title: "验证产线测试", project: "设备产线", owner: "质量员", due: "2026-12-01", priority: "高", organization: "伪造组织", id: "spoofed-id" } });
  assert.equal(task.response.status, 201); assert.ok(task.result.id);
  assert.notEqual(task.result.id, "spoofed-id"); assert.equal(task.result.organization, "工厂一部");
  const notifications = await request("/api/v1/notifications", { cookie: qualityCookie }); assert.equal(notifications.result.length, 1);
  const issue = await request("/api/v1/quality", { method: "POST", cookie: qualityCookie, body: { title: "传感器尺寸偏差", owner: "质量员", status: "待处理" } }); assert.equal(issue.response.status, 201);
  assert.equal((await request(`/api/v1/quality/${issue.result.id}`, { method: "PATCH", cookie: qualityCookie, body: { status: "待复验", version: 1 } })).response.status, 409);
  const repaired = await request(`/api/v1/quality/${issue.result.id}`, { method: "PATCH", cookie: qualityCookie, body: { status: "整改中", correction: "重新加工并复测", version: 1 } }); assert.equal(repaired.result.status, "整改中");
  const stale = await request(`/api/v1/quality/${issue.result.id}`, { method: "PATCH", cookie: qualityCookie, body: { correction: "旧版本写入", version: 1 } }); assert.equal(stale.response.status, 409);
  const review = await request(`/api/v1/quality/${issue.result.id}`, { method: "PATCH", cookie: qualityCookie, body: { status: "待复验", version: 2 } }); assert.equal(review.result.status, "待复验");
  const noReview = await request(`/api/v1/quality/${issue.result.id}`, { method: "PATCH", cookie: qualityCookie, body: { status: "已关闭", version: 3 } }); assert.equal(noReview.response.status, 400);
  const closed = await request(`/api/v1/quality/${issue.result.id}`, { method: "PATCH", cookie: qualityCookie, body: { status: "已关闭", reinspection: "复验合格", version: 3 } }); assert.equal(closed.result.status, "已关闭");
  assert.equal((await request("/api/v1/audit/export", { method: "POST", cookie: qualityCookie, body: { module: "quality" } })).response.status, 200);
  const audit = await request("/api/v1/audit", { cookie: adminCookie }); assert.ok(audit.result.some((event) => event.action === "创建任务"));
});

test("附件需要登记后才能通过鉴权接口下载", async () => {
  const form = new FormData(); form.append("file", new Blob(["workbench attachment"], { type: "text/plain" }), "验收记录.txt");
  const uploaded = await request("/api/v1/files", { method: "POST", cookie: adminCookie, body: form }); assert.equal(uploaded.response.status, 201);
  const document = await request("/api/v1/documents", { method: "POST", cookie: adminCookie, body: { title: "验收记录", project: "设备产线", filename: uploaded.result.filename, storageKey: uploaded.result.storageKey, mime: uploaded.result.mime, size: uploaded.result.size } }); assert.equal(document.response.status, 201);
  assert.equal(document.result.documentVersion, 1);
  const download = await fetch(`${base}/api/v1/files/${uploaded.result.storageKey}`, { headers: { Cookie: adminCookie } }); assert.equal(download.status, 200); assert.equal(await download.text(), "workbench attachment");
  const secondForm = new FormData(); secondForm.append("file", new Blob(["revision two"], { type: "text/plain" }), "验收记录.txt");
  const secondUpload = await request("/api/v1/files", { method: "POST", cookie: adminCookie, body: secondForm });
  const secondDoc = await request("/api/v1/documents", { method: "POST", cookie: adminCookie, body: { title: "验收记录", project: "设备产线", filename: secondUpload.result.filename, storageKey: secondUpload.result.storageKey, mime: secondUpload.result.mime, size: secondUpload.result.size } });
  assert.equal(secondDoc.result.documentVersion, 2); assert.equal(secondDoc.result.previousVersionId, document.result.id);
});
