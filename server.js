import { createServer } from "node:http";
import { createReadStream, createWriteStream, existsSync, mkdirSync, unlinkSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { connect as connectTcp } from "node:net";
import { DatabaseSync } from "node:sqlite";

const ROOT = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = resolve(process.env.WORKBENCH_DATA_DIR || join(ROOT, "data"));
const UPLOAD_DIR = resolve(DATA_DIR, "uploads");
const DB_PATH = resolve(DATA_DIR, "workbench.sqlite");
const PORT = Number(process.env.PORT || 3000);
const MAX_BODY = 22 * 1024 * 1024;
const SESSION_DAYS = 7;
const COOKIE = "wb_session";
const ALLOWED_ROLES = ["admin", "manager", "member", "delivery", "quality"];
const KINDS = ["tasks", "projects", "deliveries", "quality", "events", "plans", "records", "documents", "comments"];
const LABELS = { tasks: "任务", projects: "项目", deliveries: "交付", quality: "质量问题", events: "日程", plans: "计划", records: "工作记录", documents: "文档", comments: "评论" };
mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
const loginAttempts = new Map();
db.exec(`PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL, organization TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS user_org_name ON users(organization, name);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS entities (id TEXT PRIMARY KEY, kind TEXT NOT NULL, organization TEXT NOT NULL, data TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, updated_by TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS entity_kind_org ON entities(kind, organization, updated_at);
CREATE TABLE IF NOT EXISTS audit_events (id TEXT PRIMARY KEY, organization TEXT NOT NULL, actor_id TEXT NOT NULL, actor_name TEXT NOT NULL, action TEXT NOT NULL, entity_kind TEXT, entity_id TEXT, detail TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, organization TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, body TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS notification_user_time ON notifications(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS reminder_marks (entity_id TEXT NOT NULL, user_id TEXT NOT NULL, kind TEXT NOT NULL, reminded_at TEXT NOT NULL, PRIMARY KEY(entity_id, user_id, kind));
CREATE TABLE IF NOT EXISTS org_settings (organization TEXT NOT NULL, setting_key TEXT NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(organization, setting_key));
CREATE INDEX IF NOT EXISTS audit_org_time ON audit_events(organization, created_at DESC);
`);

const now = () => new Date().toISOString();
const uid = () => randomBytes(16).toString("hex");
const hashToken = (value) => createHash("sha256").update(value).digest("hex");
const passwordHash = (password, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
const checkPassword = (password, saved) => {
  const [salt, expected] = String(saved).split(":");
  if (!salt || !expected) return false;
  const actual = scryptSync(password, salt, 64);
  const expectedBuffer = Buffer.from(expected, "hex");
  return actual.length === expectedBuffer.length && timingSafeEqual(actual, expectedBuffer);
};

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new HttpError(status, message); };
const publicUser = (user) => ({ id: user.id, username: user.username, name: user.name, role: user.role, organization: user.organization, active: Boolean(user.active) });

function audit(actor, action, kind, id, detail = {}) {
  db.prepare("INSERT INTO audit_events VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(uid(), actor.organization, actor.id, actor.name, action, kind || null, id || null, JSON.stringify(detail), now());
}

function parseCookies(req) {
  return Object.fromEntries(String(req.headers.cookie || "").split(";").map((part) => part.trim()).filter(Boolean).map((part) => {
    const index = part.indexOf("=");
    return index < 0 ? [part, ""] : [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
  }));
}

function getActor(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token) return null;
  const row = db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.active=1`).get(hashToken(token), Date.now());
  return row || null;
}

function send(res, status, payload, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  res.end(payload === undefined ? "" : JSON.stringify(payload));
}

function readJson(req) {
  return new Promise((resolveBody, reject) => {
    let data = "";
    req.on("data", (chunk) => { data += chunk; if (Buffer.byteLength(data) > MAX_BODY) { reject(new HttpError(413, "请求内容过大")); req.destroy(); } });
    req.on("end", () => {
      if (!data) return resolveBody({});
      try { resolveBody(JSON.parse(data)); } catch { reject(new HttpError(400, "请求 JSON 格式无效")); }
    });
    req.on("error", reject);
  });
}

function requireText(value, label, limit = 200) {
  const result = String(value ?? "").trim();
  if (!result) fail(400, `${label}不能为空`);
  if (result.length > limit) fail(400, `${label}不能超过${limit}个字符`);
  return result;
}

function normalized(kind, input, previous = {}) {
  const value = { ...previous };
  for (const [key, field] of Object.entries(input)) if (!["id", "organization", "createdBy", "createdAt", "updatedAt", "version"].includes(key)) value[key] = field;
  if (kind === "tasks") {
    value.title = requireText(value.title, "任务名称"); value.project = String(value.project || "").slice(0, 200); value.owner = requireText(value.owner, "负责人", 80);
    value.due = String(value.due || "").slice(0, 80); value.priority = ["高", "中", "低"].includes(value.priority) ? value.priority : "中";
    value.state = value.state || "待开始"; if (!["待开始", "进行中", "已完成"].includes(value.state)) fail(400, "无效的任务状态");
  } else if (kind === "projects") {
    value.title = requireText(value.title, "项目名称"); value.code = String(value.code || "").slice(0, 60); value.stage = String(value.stage || "立项").slice(0, 80); value.owner = requireText(value.owner, "负责人", 80);
    value.progress = Math.max(0, Math.min(100, Number(value.progress) || 0)); value.due = String(value.due || "").slice(0, 80); value.status = String(value.status || "进行中").slice(0, 40);
  } else if (kind === "deliveries") {
    value.title = requireText(value.title, "交付事项"); value.code = String(value.code || "").slice(0, 60); value.order = String(value.order || "").slice(0, 100); value.owner = requireText(value.owner, "负责人", 80);
    value.progress = Math.max(0, Math.min(100, Number(value.progress) || 0)); value.due = String(value.due || "").slice(0, 80); value.status = value.progress === 100 ? "已交付" : String(value.status || (value.progress >= 90 ? "关注风险" : "正常推进")).slice(0, 40); value.evidence = String(value.evidence || "").slice(0, 1000);
  } else if (kind === "quality") {
    value.title = requireText(value.title, "质量问题"); value.code = String(value.code || "").slice(0, 60); value.project = String(value.project || "").slice(0, 200); value.owner = requireText(value.owner, "责任人", 80);
    value.due = String(value.due || "").slice(0, 80); value.status = previous.status ? value.status || previous.status : "待处理"; if (!["待处理", "整改中", "待复验", "已关闭"].includes(value.status)) fail(400, "无效的质量问题状态");
    value.rootCause = String(value.rootCause || "").slice(0, 2000); value.correction = String(value.correction || "").slice(0, 2000); value.reinspection = String(value.reinspection || "").slice(0, 2000);
  } else if (kind === "events") {
    value.title = requireText(value.title, "日程标题"); value.start = requireText(value.start, "开始时间", 80); value.end = String(value.end || "").slice(0, 80); value.project = String(value.project || "").slice(0, 200); value.location = String(value.location || "").slice(0, 200); value.attendees = String(value.attendees || "").slice(0, 500);
  } else if (kind === "plans") {
    value.title = requireText(value.title, "计划目标"); value.period = String(value.period || "").slice(0, 80); value.owner = requireText(value.owner, "负责人", 80); value.due = String(value.due || "").slice(0, 80); value.status = String(value.status || "待开始").slice(0, 40); value.progress = Math.max(0, Math.min(100, Number(value.progress) || 0)); value.description = String(value.description || "").slice(0, 2000);
  } else if (kind === "records") {
    value.title = requireText(value.title, "记录标题"); value.content = requireText(value.content, "记录内容", 5000); value.related = String(value.related || "").slice(0, 200);
  } else if (kind === "documents") {
    value.title = requireText(value.title, "资料名称"); value.project = String(value.project || "").slice(0, 200); value.filename = String(value.filename || "").slice(0, 255); value.storageKey = String(value.storageKey || ""); value.mime = String(value.mime || "application/octet-stream"); value.size = Number(value.size) || 0;
    if (!value.storageKey) fail(400, "请上传文件后再保存资料");
  } else if (kind === "comments") {
    value.targetKind = requireText(value.targetKind, "关联事项类型", 40); if (!KINDS.includes(value.targetKind)) fail(400, "关联事项类型无效"); value.targetId = requireText(value.targetId, "关联事项", 80); value.content = requireText(value.content, "评论内容", 3000);
  }
  return value;
}
function validateRelations(kind, data, actor) {
  if (["tasks", "projects", "deliveries", "quality", "plans"].includes(kind)) {
    const owner = db.prepare("SELECT id FROM users WHERE organization=? AND name=? AND active=1 LIMIT 1").get(actor.organization, data.owner);
    if (!owner) fail(400, `负责人“${data.owner}”尚未开通工作台账号，请先在系统设置中创建用户`);
  }
  if (["tasks", "quality"].includes(kind) && data.project && !db.prepare("SELECT id FROM entities WHERE kind='projects' AND organization=? AND json_extract(data,'$.title')=? LIMIT 1").get(actor.organization, data.project)) fail(400, `关联项目“${data.project}”不存在`);
  if (kind === "documents" && data.relatedId) { if (!KINDS.includes(data.relatedKind)) fail(400, "附件关联模块无效"); getEntity(data.relatedKind, data.relatedId, actor); }
}

const readRoles = new Set(ALLOWED_ROLES);
const writeRoles = { tasks: new Set(["admin", "manager", "member", "delivery", "quality"]), projects: new Set(["admin", "manager"]), deliveries: new Set(["admin", "manager", "delivery"]), quality: new Set(["admin", "manager", "quality"]), events: readRoles, plans: readRoles, records: readRoles, documents: readRoles, comments: readRoles };
function canWrite(actor, kind) { return writeRoles[kind]?.has(actor.role); }
function canDelete(actor, kind, row) { return actor.role === "admin" || (["tasks", "events", "plans", "records", "documents", "comments"].includes(kind) && row.created_by === actor.id); }
function entity(row) { return { id: row.id, ...JSON.parse(row.data), organization: row.organization, createdBy: row.created_by, version: row.version, createdAt: row.created_at, updatedAt: row.updated_at }; }
function notifyByName(actor, name, title, body, kind, id) {
  const target = db.prepare("SELECT id FROM users WHERE organization=? AND name=? AND active=1 LIMIT 1").get(actor.organization, name);
  if (target) db.prepare("INSERT INTO notifications VALUES (?, ?, ?, ?, ?, 0, ?)").run(uid(), actor.organization, target.id, title, body, now());
}
function dispatchDueReminders() {
  const organizations = db.prepare("SELECT DISTINCT organization FROM users WHERE active=1").all();
  const reminderSettings = db.prepare("SELECT value FROM org_settings WHERE organization=? AND setting_key='reminders'");
  const mark = db.prepare("INSERT OR IGNORE INTO reminder_marks VALUES (?, ?, ?, ?)");
  const insertNotification = db.prepare("INSERT INTO notifications VALUES (?, ?, ?, ?, ?, 0, ?)");
  for (const { organization } of organizations) {
    const setting = reminderSettings.get(organization); const config = setting ? JSON.parse(setting.value) : { enabled: true, hoursBefore: 24 };
    if (!config.enabled) continue;
    const cutoff = Date.now() + Math.max(1, Math.min(168, Number(config.hoursBefore) || 24)) * 60 * 60 * 1000;
    const rows = db.prepare("SELECT id, kind, organization, data FROM entities WHERE organization=? AND kind IN ('tasks','deliveries','quality','plans')").all(organization);
    for (const row of rows) {
      const data = JSON.parse(row.data); if (!data.due || data.state === "已完成" || data.status === "已交付" || data.status === "已关闭") continue;
      const deadline = Date.parse(data.due); if (!Number.isFinite(deadline) || deadline > cutoff) continue;
      const owner = db.prepare("SELECT id FROM users WHERE organization=? AND name=? AND active=1 LIMIT 1").get(row.organization, data.owner); if (!owner) continue;
      if (mark.run(row.id, owner.id, row.kind, now()).changes) insertNotification.run(uid(), row.organization, owner.id, `${LABELS[row.kind]}即将到期或已逾期`, `${data.title} · 截止 ${data.due}`, now());
    }
  }
}
function getEntity(kind, id, actor) {
  const row = db.prepare("SELECT * FROM entities WHERE id=? AND kind=? AND organization=?").get(id, kind, actor.organization);
  if (!row) fail(404, "未找到该业务事项");
  return row;
}
async function scanAttachment(buffer) {
  const host = process.env.CLAMAV_HOST;
  if (!host) { if (process.env.NODE_ENV === "production") fail(503, "病毒扫描服务未配置，附件上传已暂停"); return; }
  await new Promise((resolveScan, rejectScan) => {
    const socket = connectTcp(Number(process.env.CLAMAV_PORT || 3310), host); const replies = []; let finished = false;
    const finish = (error) => { if (finished) return; finished = true; socket.destroy(); error ? rejectScan(error) : resolveScan(); };
    socket.setTimeout(30000, () => finish(new HttpError(503, "病毒扫描超时，请稍后重试")));
    socket.on("error", () => finish(new HttpError(503, "病毒扫描服务暂不可用，附件上传已暂停")));
    socket.on("data", (chunk) => { replies.push(chunk); const response = Buffer.concat(replies).toString("utf8"); if (response.includes("FOUND")) finish(new HttpError(422, "附件未通过安全扫描")); else if (response.includes("OK")) finish(); });
    socket.on("connect", () => {
      socket.write(Buffer.from("zINSTREAM\0"));
      for (let offset = 0; offset < buffer.length; offset += 1024 * 1024) { const part = buffer.subarray(offset, offset + 1024 * 1024); const size = Buffer.alloc(4); size.writeUInt32BE(part.length); socket.write(size); socket.write(part); }
      socket.write(Buffer.alloc(4));
    });
  });
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  if (pathname === "/api/v1/health" && req.method === "GET") return send(res, 200, { status: "ok", time: now() });
  if (pathname === "/api/v1/setup" && req.method === "GET") return send(res, 200, { required: Number(db.prepare("SELECT COUNT(*) AS count FROM users").get().count) === 0 });
  if (pathname === "/api/v1/setup" && req.method === "POST") {
    if (Number(db.prepare("SELECT COUNT(*) AS count FROM users").get().count) !== 0) fail(409, "管理员已初始化，请前往登录");
    const body = await readJson(req); const username = requireText(body.username, "管理员账号", 80).toLowerCase(); const name = requireText(body.name, "姓名", 80); const organization = requireText(body.organization, "组织名称", 120); const password = requireText(body.password, "密码", 256);
    if (Number(db.prepare("SELECT COUNT(*) AS count FROM users").get().count) !== 0) fail(409, "管理员已初始化，请前往登录");
    if (!/^[a-z0-9._-]{3,80}$/.test(username)) fail(400, "管理员账号须为 3 至 80 位英文、数字或 ._- 符号"); if (password.length < 12) fail(400, "密码至少需要 12 个字符");
    const user = { id: uid(), username, name, role: "admin", organization, active: 1, password_hash: passwordHash(password), created_at: now() };
    db.prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(user.id, user.username, user.name, user.password_hash, user.role, user.organization, user.active, user.created_at); audit(user, "管理员初始化", "users", user.id, { username });
    return send(res, 201, { user: publicUser(user) });
  }
  if (pathname === "/api/v1/auth/login" && req.method === "POST") {
    const ip = req.socket.remoteAddress || "unknown"; const attempt = loginAttempts.get(ip) || { count: 0, start: Date.now() };
    if (Date.now() - attempt.start > 15 * 60 * 1000) { attempt.count = 0; attempt.start = Date.now(); }
    if (attempt.count >= 12) fail(429, "登录尝试次数过多，请 15 分钟后重试");
    const body = await readJson(req); const username = String(body.username || "").trim().toLowerCase(); const password = String(body.password || ""); const user = db.prepare("SELECT * FROM users WHERE username=?").get(username);
    if (!user || !user.active || !checkPassword(password, user.password_hash)) { attempt.count++; loginAttempts.set(ip, attempt); fail(401, "账号或密码不正确"); }
    loginAttempts.delete(ip);
    const token = randomBytes(32).toString("base64url"); const expires = Date.now() + SESSION_DAYS * 86400000;
    db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(hashToken(token), user.id, expires); audit(user, "登录", null, null, {});
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    return send(res, 200, { user: publicUser(user) }, { "Set-Cookie": `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}${secure}` });
  }
  const actor = getActor(req);
  if (pathname === "/api/v1/auth/logout" && req.method === "POST") {
    const token = parseCookies(req)[COOKIE]; if (token) db.prepare("DELETE FROM sessions WHERE token_hash=?").run(hashToken(token));
    if (actor) audit(actor, "登出", null, null, {});
    return send(res, 200, { ok: true }, { "Set-Cookie": `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0` });
  }
  if (!actor) fail(401, "登录状态已失效，请重新登录");
  if (pathname === "/api/v1/audit/export" && req.method === "POST") {
    const body = await readJson(req); const kind = requireText(body.module, "模块", 40); if (![...KINDS, "users"].includes(kind)) fail(400, "导出模块无效");
    const count = kind === "users" && actor.role === "admin" ? db.prepare("SELECT COUNT(*) AS count FROM users WHERE organization=?").get(actor.organization).count : db.prepare("SELECT COUNT(*) AS count FROM entities WHERE kind=? AND organization=?").get(kind, actor.organization).count;
    audit(actor, "导出列表", kind, null, { count }); return send(res, 200, { ok: true });
  }
  if (pathname === "/api/v1/auth/me" && req.method === "GET") return send(res, 200, { user: publicUser(actor) });
  if (pathname === "/api/v1/auth/password" && req.method === "POST") {
    const body = await readJson(req); const target = db.prepare("SELECT * FROM users WHERE id=?").get(actor.id);
    if (!checkPassword(String(body.currentPassword || ""), target.password_hash)) fail(401, "当前密码不正确");
    if (String(body.password || "").length < 12) fail(400, "新密码至少需要 12 个字符");
    db.prepare("UPDATE users SET password_hash=? WHERE id=?").run(passwordHash(String(body.password)), actor.id); db.prepare("DELETE FROM sessions WHERE user_id=?").run(actor.id); audit(actor, "修改登录密码", "users", actor.id, {});
    return send(res, 200, { ok: true }, { "Set-Cookie": `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0` });
  }
  if (pathname === "/api/v1/settings" && req.method === "GET") {
    if (actor.role !== "admin") fail(403, "只有系统管理员可以查看系统设置");
    const row = db.prepare("SELECT value FROM org_settings WHERE organization=? AND setting_key='reminders'").get(actor.organization);
    return send(res, 200, { reminders: row ? JSON.parse(row.value) : { enabled: true, hoursBefore: 24 } });
  }
  if (pathname === "/api/v1/settings/reminders" && req.method === "PUT") {
    if (actor.role !== "admin") fail(403, "只有系统管理员可以修改系统设置");
    const body = await readJson(req); const hoursBefore = Number(body.hoursBefore); if (![1, 4, 12, 24, 48, 72, 168].includes(hoursBefore)) fail(400, "提醒提前时间无效");
    const value = JSON.stringify({ enabled: Boolean(body.enabled), hoursBefore }); db.prepare("INSERT INTO org_settings VALUES (?, 'reminders', ?, ?) ON CONFLICT(organization, setting_key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at").run(actor.organization, value, now());
    audit(actor, "更新提醒规则", "settings", null, JSON.parse(value)); return send(res, 200, JSON.parse(value));
  }
  if (pathname === "/api/v1/notifications" && req.method === "GET") return send(res, 200, db.prepare("SELECT id, title, body, read, created_at AS createdAt FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100").all(actor.id));
  const notificationMatch = pathname.match(/^\/api\/v1\/notifications\/([\w-]+)$/);
  if (notificationMatch && req.method === "PATCH") { const result = db.prepare("UPDATE notifications SET read=1 WHERE id=? AND user_id=?").run(notificationMatch[1], actor.id); if (!result.changes) fail(404, "未找到通知"); return send(res, 200, { ok: true }); }

  if (pathname === "/api/v1/users" && req.method === "GET") {
    if (actor.role !== "admin") fail(403, "只有系统管理员可以查看用户目录");
    return send(res, 200, db.prepare("SELECT id, username, name, role, organization, active, created_at AS createdAt FROM users WHERE organization=? ORDER BY name").all(actor.organization));
  }
  if (pathname === "/api/v1/people" && req.method === "GET") return send(res, 200, db.prepare("SELECT id, name, role FROM users WHERE organization=? AND active=1 ORDER BY name").all(actor.organization));
  if (pathname === "/api/v1/users" && req.method === "POST") {
    if (actor.role !== "admin") fail(403, "只有系统管理员可以创建用户");
    const body = await readJson(req); const username = requireText(body.username, "账号", 80).toLowerCase(); const name = requireText(body.name, "姓名", 80); const password = requireText(body.password, "初始密码", 256); const role = String(body.role || "member");
    if (!/^[a-z0-9._-]{3,80}$/.test(username)) fail(400, "账号须为 3 至 80 位英文、数字或 ._- 符号"); if (password.length < 12) fail(400, "初始密码至少需要 12 个字符"); if (!ALLOWED_ROLES.includes(role)) fail(400, "角色无效");
    const user = { id: uid(), username, name, role, organization: actor.organization, active: 1, password_hash: passwordHash(password), created_at: now() };
    try { db.prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(user.id, user.username, user.name, user.password_hash, user.role, user.organization, user.active, user.created_at); } catch { fail(409, "账号已存在"); }
    audit(actor, "创建用户", "users", user.id, { username, role, name }); return send(res, 201, publicUser(user));
  }
  const userMatch = pathname.match(/^\/api\/v1\/users\/([\w-]+)$/);
  if (userMatch && req.method === "PATCH") {
    if (actor.role !== "admin") fail(403, "只有系统管理员可以维护用户");
    const target = db.prepare("SELECT * FROM users WHERE id=? AND organization=?").get(userMatch[1], actor.organization); if (!target) fail(404, "未找到用户"); const body = await readJson(req);
    const role = body.role === undefined ? target.role : String(body.role); if (!ALLOWED_ROLES.includes(role)) fail(400, "角色无效");
    const active = body.active === undefined ? target.active : body.active ? 1 : 0; if (target.id === actor.id && !active) fail(400, "不能停用当前登录账号");
    db.prepare("UPDATE users SET role=?, active=? WHERE id=?").run(role, active, target.id); audit(actor, "更新用户权限", "users", target.id, { role, active: Boolean(active) }); return send(res, 200, { ...publicUser(target), role, active: Boolean(active) });
  }

  if (pathname === "/api/v1/audit" && req.method === "GET") {
    if (actor.role !== "admin") fail(403, "只有系统管理员可以查看审计日志");
    const rows = db.prepare("SELECT id, actor_name AS actor, action, entity_kind AS kind, entity_id AS entityId, detail, created_at AS createdAt FROM audit_events WHERE organization=? ORDER BY created_at DESC LIMIT 500").all(actor.organization).map((row) => ({ ...row, detail: JSON.parse(row.detail) }));
    return send(res, 200, rows);
  }

  if (pathname === "/api/v1/files" && req.method === "POST") {
    const contentType = String(req.headers["content-type"] || ""); if (!contentType.toLowerCase().startsWith("multipart/form-data;")) fail(415, "请使用 multipart/form-data 上传文件");
    const body = await new Promise((resolveBody, reject) => {
      const chunks = []; let size = 0; req.on("data", (chunk) => { size += chunk.length; if (size > MAX_BODY) { reject(new HttpError(413, "文件最大为 20 MB")); req.destroy(); } else chunks.push(chunk); });
      req.on("end", () => { try { resolveBody(Buffer.concat(chunks)); } catch (error) { reject(error); } }); req.on("error", reject);
    });
    const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.slice(1).find(Boolean); if (!boundary) fail(400, "上传内容格式无效");
    const parts = body.toString("latin1").split(`--${boundary}`).slice(1, -1); const part = parts.find((item) => /name="file"/i.test(item) && /filename="/i.test(item)); if (!part) fail(400, "请选择要上传的文件");
    const divider = part.indexOf("\r\n\r\n"); if (divider < 0) fail(400, "上传内容格式无效");
    const disposition = part.slice(0, divider); const encodedFilename = disposition.match(/filename="([^"]*)"/i)?.[1] || "file"; let filename = Buffer.from(encodedFilename, "latin1").toString("utf8");
    try { filename = decodeURIComponent(filename.replace(/\+/g, "%20")); } catch { /* Preserve the UTF-8 decoded file name. */ }
    const mime = disposition.match(/content-type:\s*([^\r\n]+)/i)?.[1]?.trim() || "application/octet-stream";
    const contentStart = divider + 4; const raw = Buffer.from(part.slice(contentStart).replace(/\r\n$/, ""), "latin1"); if (!raw.length) fail(400, "不能上传空文件"); if (raw.length > 20 * 1024 * 1024) fail(413, "文件最大为 20 MB");
    const extension = extname(filename).toLowerCase(); if (![".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".txt", ".png", ".jpg", ".jpeg", ".webp"].includes(extension)) fail(415, "暂不支持该文件类型");
    await scanAttachment(raw);
    const key = `${uid()}${extname(filename).toLowerCase().slice(0, 12)}`; await new Promise((resolveWrite, reject) => { const out = createWriteStream(join(UPLOAD_DIR, key), { flags: "wx" }); out.on("error", reject); out.on("finish", resolveWrite); out.end(raw); });
    audit(actor, "上传附件", "documents", key, { filename, size: raw.length, mime }); return send(res, 201, { storageKey: key, filename: filename.slice(0, 255), mime, size: raw.length });
  }
  const fileMatch = pathname.match(/^\/api\/v1\/files\/([\w.-]+)$/);
  if (fileMatch && req.method === "GET") {
    const key = fileMatch[1]; const doc = db.prepare("SELECT id, data FROM entities WHERE kind='documents' AND organization=? AND json_extract(data,'$.storageKey')=?").get(actor.organization, key); if (!doc) fail(404, "未找到附件");
    const metadata = JSON.parse(doc.data); const path = resolve(UPLOAD_DIR, key); if (!path.startsWith(`${UPLOAD_DIR}${process.platform === "win32" ? "\\" : "/"}`) || !existsSync(path)) fail(404, "未找到附件");
    audit(actor, "下载附件", "documents", doc.id, { filename: metadata.filename });
    res.writeHead(200, { "Content-Type": metadata.mime || "application/octet-stream", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(metadata.filename || "download")}`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }); return createReadStream(path).pipe(res);
  }

  const match = pathname.match(/^\/api\/v1\/([a-z]+)(?:\/([\w-]+))?$/); if (!match) fail(404, "未找到 API 路由");
  const [, kind, id] = match; if (!KINDS.includes(kind)) fail(404, "未知业务模块");
  if (req.method === "GET" && !id) {
    const rows = db.prepare("SELECT * FROM entities WHERE kind=? AND organization=? ORDER BY updated_at DESC").all(kind, actor.organization);
    return send(res, 200, rows.map(entity));
  }
  if (req.method === "GET" && id) return send(res, 200, entity(getEntity(kind, id, actor)));
  if (req.method === "POST" && !id) {
    if (!canWrite(actor, kind)) fail(403, "当前角色没有创建权限");
    const input = await readJson(req); const data = normalized(kind, input); validateRelations(kind, data, actor); const idValue = uid(); const timestamp = now();
    if (kind === "documents") { const prior = db.prepare("SELECT id, data FROM entities WHERE kind='documents' AND organization=? AND json_extract(data,'$.title')=? ORDER BY updated_at DESC LIMIT 1").get(actor.organization, data.title); data.documentVersion = prior ? Number(JSON.parse(prior.data).documentVersion || 1) + 1 : 1; data.previousVersionId = prior?.id || null; }
    if (kind === "comments") { data.author = actor.name; const parent = getEntity(data.targetKind, data.targetId, actor); if (!parent) fail(404, "评论关联事项不存在"); }
    if (kind === "documents") { const file = db.prepare("SELECT data FROM entities WHERE kind='documents' AND organization=? AND json_extract(data,'$.storageKey')=?").get(actor.organization, data.storageKey); if (file) fail(409, "附件已登记"); }
    db.prepare("INSERT INTO entities VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)").run(idValue, kind, actor.organization, JSON.stringify(data), actor.id, actor.id, timestamp, timestamp);
    if (["tasks", "projects", "deliveries", "quality", "plans"].includes(kind)) notifyByName(actor, data.owner, `${LABELS[kind]}分派给你`, data.title, kind, idValue);
    if (kind === "comments") { const parent = getEntity(data.targetKind, data.targetId, actor); if (parent.created_by !== actor.id) { const owner = db.prepare("SELECT name FROM users WHERE id=?").get(parent.created_by); if (owner) notifyByName(actor, owner.name, "业务事项有新评论", data.content, kind, idValue); } }
    audit(actor, `创建${LABELS[kind]}`, kind, idValue, { title: data.title || data.filename || data.content?.slice(0, 60) }); return send(res, 201, { id: idValue, ...data, organization: actor.organization, version: 1, createdAt: timestamp, updatedAt: timestamp });
  }
  if ((req.method === "PATCH" || req.method === "PUT") && id) {
    if (!canWrite(actor, kind)) fail(403, "当前角色没有修改权限");
    const row = getEntity(kind, id, actor); if (actor.role !== "admin" && ["tasks", "events", "plans", "records", "documents", "comments"].includes(kind) && row.created_by !== actor.id && JSON.parse(row.data).owner !== actor.name) fail(403, "只能修改自己创建或负责的事项");
    const body = await readJson(req); if (body.version !== undefined && Number(body.version) !== row.version) fail(409, "事项已被其他人修改，请刷新后重试");
    const oldData = JSON.parse(row.data); const input = req.method === "PUT" ? body : { ...oldData, ...body };
    if (kind === "tasks" && body.state && body.state !== oldData.state) { const allowed = { "待开始": "进行中", "进行中": "已完成", "已完成": "待开始" }; if (allowed[oldData.state] !== body.state && actor.role !== "admin" && actor.role !== "manager") fail(409, `任务状态不能从${oldData.state}变更为${body.state}`); }
    if (kind === "deliveries" && body.progress !== undefined && Number(body.progress) < Number(oldData.progress || 0) && actor.role !== "admin" && actor.role !== "manager") fail(409, "交付进度不能回退，请联系管理者修正");
    if (kind === "quality" && body.status && body.status !== oldData.status) { const allowed = { "待处理": "整改中", "整改中": "待复验", "待复验": "已关闭" }; if (allowed[oldData.status] !== body.status) fail(409, `质量问题状态不能从${oldData.status}变更为${body.status}`); }
    const data = normalized(kind, input, oldData); validateRelations(kind, data, actor);
    if (kind === "quality" && data.status === "已关闭" && !data.reinspection.trim()) fail(400, "关闭质量问题前必须填写复验记录");
    const timestamp = now(); db.prepare("UPDATE entities SET data=?, version=version+1, updated_by=?, updated_at=? WHERE id=?").run(JSON.stringify(data), actor.id, timestamp, id);
    if (["tasks", "projects", "deliveries", "quality", "plans"].includes(kind) && data.owner !== oldData.owner) notifyByName(actor, data.owner, `${LABELS[kind]}已分派给你`, data.title, kind, id);
    audit(actor, `更新${LABELS[kind]}`, kind, id, { changedFields: Object.keys(body).filter((key) => key !== "version"), beforeState: oldData.state || oldData.status || (oldData.progress !== undefined ? `${oldData.progress}%` : undefined), afterState: data.state || data.status || (data.progress !== undefined ? `${data.progress}%` : undefined) }); return send(res, 200, { id, ...data, organization: row.organization, createdBy: row.created_by, version: row.version + 1, createdAt: row.created_at, updatedAt: timestamp });
  }
  if (req.method === "DELETE" && id) {
    const row = getEntity(kind, id, actor); if (!canDelete(actor, kind, row)) fail(403, "当前角色不能删除该事项");
    const data = JSON.parse(row.data); audit(actor, `删除${LABELS[kind]}`, kind, id, { title: data.title || data.filename }); db.prepare("DELETE FROM entities WHERE id=?").run(id);
    if (kind === "documents" && data.storageKey) { const path = resolve(UPLOAD_DIR, data.storageKey); if (path.startsWith(`${UPLOAD_DIR}${process.platform === "win32" ? "\\" : "/"}`) && existsSync(path)) unlinkSync(path); }
    return send(res, 204);
  }
  fail(405, "不支持该请求方法");
}

const mimeTypes = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };
async function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  if (!new Set(["/index.html", "/app.js", "/styles.css"]).has(pathname)) return send(res, 404, { error: "未找到资源" });
  const file = resolve(ROOT, `.${pathname}`);
  if (!file.startsWith(`${ROOT}${process.platform === "win32" ? "\\" : "/"}`) || !existsSync(file)) return send(res, 404, { error: "未找到资源" });
  res.writeHead(200, { "Content-Type": mimeTypes[extname(file).toLowerCase()] || "application/octet-stream", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "X-Frame-Options": "DENY", "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" });
  createReadStream(file).pipe(res);
}

const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try { if (url.pathname.startsWith("/api/")) await handleApi(req, res, url); else await serveStatic(req, res, url); }
  catch (error) { if (!res.headersSent) send(res, error.status || 500, { error: error.status ? error.message : "服务器内部错误" }); else res.destroy(error); if (!error.status) console.error(error); }
});

server.listen(PORT, "0.0.0.0", () => { console.log(`制造业务工作台已启动：http://localhost:${PORT}`); dispatchDueReminders(); });
const reminderTimer = setInterval(dispatchDueReminders, 10 * 60 * 1000); reminderTimer.unref();
function shutdown() { server.close(() => { db.close(); process.exit(0); }); setTimeout(() => process.exit(1), 10000).unref(); }
process.on("SIGINT", shutdown); process.on("SIGTERM", shutdown);
