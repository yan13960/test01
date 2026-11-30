const ROUTES = {
  home: { label: "日常工作", api: null }, tasks: { label: "任务管理", api: "tasks" }, calendar: { label: "日程安排", api: "events" }, plans: { label: "工作计划", api: "plans" }, projects: { label: "项目进度", api: "projects" }, delivery: { label: "交付管理", api: "deliveries" }, quality: { label: "质量管理", api: "quality" }, records: { label: "日常记录", api: "records" }, documents: { label: "文档资料", api: "documents" }, collaboration: { label: "协作沟通", api: "comments" }, tools: { label: "效率工具", api: null }, settings: { label: "系统设置", api: null }, "gpu-monitor": { label: "GPU压测监测看板", api: null }, "gpu-qc": { label: "GPUQC分析", api: null }, erp: { label: "ERP系统管理", api: null }, mes: { label: "MES系统管理", api: null },
};
const SCHEMAS = {
  tasks: { title: "新建任务", fields: [["title", "任务名称", "text", true], ["project", "关联项目", "text"], ["owner", "负责人", "text", true], ["due", "截止日期", "date"], ["priority", "优先级", "select", ["高", "中", "低"]], ["state", "状态", "select", ["待开始", "进行中", "已完成"]]] },
  projects: { title: "新建项目", fields: [["code", "项目编号", "text"], ["title", "项目名称", "text", true], ["stage", "当前阶段", "text"], ["owner", "项目负责人", "text", true], ["progress", "进度 (%)", "number"], ["due", "计划节点", "date"], ["status", "状态", "text"]] },
  deliveries: { title: "新建交付事项", fields: [["code", "交付编号", "text"], ["title", "交付事项", "text", true], ["order", "关联订单", "text"], ["owner", "负责人", "text", true], ["progress", "进度 (%)", "number"], ["due", "计划交付日", "date"], ["evidence", "完成凭证 / 备注", "textarea"]] },
  quality: { title: "登记质量问题", fields: [["code", "问题编号", "text"], ["title", "质量问题", "text", true], ["project", "关联项目", "text"], ["owner", "责任人", "text", true], ["due", "整改期限", "date"], ["status", "状态", "select", ["待处理", "整改中", "待复验", "已关闭"]], ["rootCause", "原因分析", "textarea"], ["correction", "整改措施", "textarea"], ["reinspection", "复验记录", "textarea"]] },
  events: { title: "新建日程", fields: [["title", "日程标题", "text", true], ["start", "开始时间", "datetime-local", true], ["end", "结束时间", "datetime-local"], ["project", "关联项目", "text"], ["location", "地点", "text"], ["attendees", "参与人员", "text"]] },
  plans: { title: "新建工作计划", fields: [["title", "计划目标", "text", true], ["period", "计划周期", "text"], ["owner", "负责人", "text", true], ["due", "完成期限", "date"], ["progress", "进度 (%)", "number"], ["status", "状态", "select", ["待开始", "进行中", "已完成"]], ["description", "计划说明", "textarea"]] },
  records: { title: "新建工作记录", fields: [["title", "记录标题", "text", true], ["content", "工作内容", "textarea", true], ["related", "关联事项", "text"]] },
  documents: { title: "上传业务资料", fields: [["title", "资料名称", "text", true], ["project", "关联项目", "text"], ["relatedKind", "关联业务模块", "select", ["quality", "deliveries", "projects", "tasks"]], ["relatedId", "关联事项编号", "text"], ["file", "选择文件", "file", true]] },
  comments: { title: "添加协作评论", fields: [["targetKind", "关联事项类型", "select", ["tasks", "projects", "deliveries", "quality"]], ["targetId", "关联事项编号", "text", true], ["content", "评论内容", "textarea", true]] },
};
const MODULE_ICONS = {
  gpu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3M8.5 12h2l1.2-2 1.5 4 1.2-2h1.1"/></svg>',
  analysis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 19.5h16M5.5 17V12h3v5m3 0V7h3v10m3 0v-7h3v7"/><path d="m5 9 4-3 3 1 5-4"/></svg>',
  erp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="4" y="4" width="7" height="6" rx="1.5"/><rect x="13" y="4" width="7" height="6" rx="1.5"/><rect x="4" y="14" width="7" height="6" rx="1.5"/><rect x="13" y="14" width="7" height="6" rx="1.5"/><path d="M7 7h1m8 0h1M7 17h1m8 0h1"/></svg>',
  mes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 20V9l5 3V8l5 4V5h8v15H3Z"/><path d="M16 8h2m-2 4h2M7 16v4m5-4v4m5-4v4"/></svg>',
};
const MODULES = [
  ["home", "日常工作", "◫"], ["tasks", "任务管理", "☑"], ["calendar", "日程安排", "▦"], ["plans", "工作计划", "▤"], ["projects", "项目进度", "◧"], ["delivery", "交付管理", "▣"], ["quality", "质量管理", "◇"], ["records", "日常记录", "▧"], ["documents", "文档资料", "▱"], ["collaboration", "协作沟通", "◎"], ["tools", "效率工具", "⠿"], ["settings", "系统设置", "⚙"], ["gpu-monitor", "GPU压测监测看板", MODULE_ICONS.gpu], ["gpu-qc", "GPUQC分析", MODULE_ICONS.analysis], ["erp", "ERP系统管理", MODULE_ICONS.erp], ["mes", "MES系统管理", MODULE_ICONS.mes],
];
const EXTERNAL_MODULES = {
  "gpu-monitor": { description: "GPU 压测监测看板", url: "http://10.0.28.101:8080/" },
  "gpu-qc": { description: "GPU QC 分析系统", url: "http://10.0.11.156/" },
  erp: { description: "ERP 系统管理的访问地址尚未配置。" },
  mes: { description: "MES 系统管理的访问地址尚未配置。" },
};
const FILTERS = {
  tasks: [["all", "全部任务"], ["open", "未完成"], ["overdue", "已逾期"], ["done", "已完成"]],
  projects: [["all", "全部项目"], ["open", "进行中"], ["risk", "风险关注"], ["done", "已完成"]],
  delivery: [["all", "全部交付"], ["open", "进行中"], ["risk", "风险关注"], ["done", "已交付"]],
  quality: [["all", "全部问题"], ["open", "处理中"], ["reinspection", "待复验"], ["done", "已关闭"]],
  calendar: [["all", "全部日程"], ["upcoming", "即将开始"], ["past", "已过期"]],
  plans: [["all", "全部计划"], ["open", "进行中"], ["overdue", "已逾期"], ["done", "已完成"]],
  records: [["all", "全部记录"], ["recent", "最近 7 天"], ["older", "更早记录"]],
  documents: [["all", "全部资料"], ["recent", "最近 7 天"], ["older", "更早资料"]],
  collaboration: [["all", "全部评论"], ["recent", "最近 7 天"], ["older", "更早评论"]],
};
const state = { user: null, view: "home", data: {}, users: [], people: [], audit: [], config: { reminders: { enabled: true, hoursBefore: 24 } }, queries: {}, filters: {}, focusedView: null, focusOrigin: null, focusDepth: 0, commandResults: [], commandActiveIndex: 0 };
let shellBound = false;
const NAVIGATION_STATE_KEY = "__weavingCloudWorkbench";
let navigationRestoreTimer = 0;
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const API = "/api/v1";

function navigationEntry(view, focusedView, focusOrigin, flags = {}) {
  return { [NAVIGATION_STATE_KEY]: 1, view, focusedView, focusOrigin, focusDepth: focusedView ? 1 : 0, ...flags };
}
function initializeWorkbenchHistory() {
  if (window.history.state?.[NAVIGATION_STATE_KEY] === 1) return;
  window.history.replaceState(navigationEntry("home", null, null, { boundary: true }), "", window.location.href);
  window.history.pushState(navigationEntry("home", null, null, { guard: true }), "", window.location.href);
}
function restoreNavigationEntry(entry) {
  if (!state.user) return;
  const view = ROUTES[entry.view] ? entry.view : "home";
  const focusedView = ROUTES[entry.focusedView] ? entry.focusedView : null;
  const focusOrigin = ROUTES[entry.focusOrigin] ? entry.focusOrigin : null;
  const apply = () => {
    state.view = view;
    state.focusedView = focusedView;
    state.focusOrigin = focusOrigin;
    state.focusDepth = Math.max(0, Number(entry.focusDepth) || 0);
    loadView(view);
  };
  window.clearTimeout(navigationRestoreTimer);
  if (state.focusedView && !focusedView) {
    document.getElementById("moduleStage")?.classList.add("is-collapsing");
    navigationRestoreTimer = window.setTimeout(apply, 240);
  } else apply();
}
function handleWorkbenchPopState(event) {
  const entry = event.state;
  if (!entry || entry[NAVIGATION_STATE_KEY] !== 1) {
    const guard = navigationEntry(state.view, state.focusedView, state.focusOrigin, { guard: true });
    window.history.pushState(guard, "", window.location.href);
    restoreNavigationEntry(guard);
    return;
  }
  restoreNavigationEntry(entry);
  if (entry.boundary) {
    window.setTimeout(() => {
      if (window.history.state?.[NAVIGATION_STATE_KEY] === 1 && window.history.state.boundary) {
        window.history.pushState(navigationEntry(entry.view, entry.focusedView, entry.focusOrigin, { guard: true }), "", window.location.href);
      }
    }, 0);
  }
}

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, { credentials: "same-origin", ...options, headers: { ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...options.headers } });
  if (response.status === 401 && !path.startsWith("/auth/login")) { state.user = null; showAuth(); throw new Error("登录状态已失效"); }
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `请求失败 (${response.status})`);
  return payload;
}
const json = (method, body) => ({ method, body: JSON.stringify(body) });
function toast(message, error = false) {
  const element = document.getElementById("toast"); element.textContent = message; element.classList.toggle("toast-error", error); element.classList.add("visible");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => element.classList.remove("visible"), 3000);
}
function showAuth(message = "") {
  document.querySelector(".app-shell").hidden = true;
  let screen = document.getElementById("authScreen"); if (!screen) { screen = document.createElement("div"); screen.id = "authScreen"; document.body.append(screen); }
  screen.hidden = false;
  api("/setup").then(({ required }) => {
    screen.innerHTML = `<main class="auth-card"><div class="auth-brand"><span class="brand-mark">织</span><span><strong>织造云</strong><small>制造业务工作台</small></span></div><h1>${required ? "初始化工作空间" : "登录工作台"}</h1><p>${required ? "创建首位系统管理员，配置组织名称与安全密码。" : "使用管理员为你创建的工作台账号登录。"}</p>${message ? `<div class="form-error">${esc(message)}</div>` : ""}<form id="authForm" novalidate>${required ? `<label class="field-label">管理员账号<input name="username" required autocomplete="username" minlength="3" /></label><label class="field-label">姓名<input name="name" required autocomplete="name" /></label><label class="field-label">组织名称<input name="organization" required value="华东制造中心" /></label>` : `<label class="field-label">账号<input name="username" required autocomplete="username" /></label>`}<label class="field-label">${required ? "管理员密码（至少 12 位）" : "密码"}<input name="password" type="password" required minlength="${required ? 12 : 1}" autocomplete="${required ? "new-password" : "current-password"}" /></label><button class="button button-primary auth-submit" type="submit">${required ? "初始化管理员" : "登录"}</button></form><small class="auth-foot">企业内部系统 · 请使用 HTTPS 部署并妥善保管账号</small></main>`;
    screen.querySelector("#authForm").addEventListener("submit", async (event) => {
      event.preventDefault(); const button = event.currentTarget.querySelector("button"); button.disabled = true;
      const values = Object.fromEntries(new FormData(event.currentTarget));
      try { if (required) await api("/setup", json("POST", values)); await api("/auth/login", json("POST", { username: values.username, password: values.password })); await startApp(); }
      catch (error) { showAuth(error.message); }
      finally { button.disabled = false; }
    });
    }).catch((error) => { screen.innerHTML = `<main class="auth-card"><h1>无法连接服务</h1><p>${esc(error.message)}</p><button class="button button-quiet" id="retryConnection">重试</button></main>`; screen.querySelector("#retryConnection").onclick = () => location.reload(); });
}

async function startApp() {
  const result = await api("/auth/me"); state.user = result.user;
  const savedNavigation = window.history.state;
  if (savedNavigation?.[NAVIGATION_STATE_KEY] === 1) {
    state.view = ROUTES[savedNavigation.view] ? savedNavigation.view : "home";
    state.focusedView = ROUTES[savedNavigation.focusedView] ? savedNavigation.focusedView : null;
    state.focusOrigin = ROUTES[savedNavigation.focusOrigin] ? savedNavigation.focusOrigin : null;
    state.focusDepth = Math.max(0, Number(savedNavigation.focusDepth) || 0);
  }
  state.people = await api("/people");
  document.querySelector(".app-shell").hidden = false; document.getElementById("authScreen")?.remove();
  await loadView(state.view); bindShell();
}
async function loadView(view) {
  state.view = ROUTES[view] ? view : "home";
  try { state.people = await api("/people"); } catch { /* The current module can still render its existing records. */ }
  const endpoint = ROUTES[state.view].api;
  try { state.data[state.view] = endpoint ? await api(`/${endpoint}`) : []; }
  catch (error) { toast(error.message, true); state.data[state.view] = []; }
  if (["home", "tools"].includes(state.view)) {
    const kinds = ["tasks", "projects", "deliveries", "quality", "events", "plans", "records", "documents", "comments"];
    const results = await Promise.allSettled(kinds.map((kind) => api(`/${kind}`)));
    kinds.forEach((kind, index) => { if (results[index].status === "fulfilled") state.data[kind] = results[index].value; });
  }
  try { state.notifications = await api("/notifications"); const unread = state.notifications.filter((item) => !item.read).length; document.querySelector(".notification-button").setAttribute("aria-label", `通知（未读 ${unread} 条）`); document.querySelector(".notification-button i").hidden = unread === 0; }
  catch { /* The page remains usable if notification loading is unavailable. */ }
  if (state.view === "settings" && state.user.role === "admin") {
    const [users, audit, config] = await Promise.allSettled([api("/users"), api("/audit"), api("/settings")]); state.users = users.status === "fulfilled" ? users.value : []; state.audit = audit.status === "fulfilled" ? audit.value : []; state.config = config.status === "fulfilled" ? config.value : state.config;
  }
  render();
}

function allowedCreate(view) {
  const role = state.user.role;
  if (["projects"].includes(view)) return ["admin", "manager"].includes(role);
  if (view === "delivery") return ["admin", "manager", "delivery"].includes(role);
  if (view === "quality") return ["admin", "manager", "quality"].includes(role);
  return Boolean(SCHEMAS[ROUTES[view]?.api]);
}
function heading(title, subtitle = "") {
  return `<div class="page-heading"><div><span class="eyebrow">华东制造中心 / ${esc(ROUTES[state.view].label)}</span><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div><div class="heading-actions">${allowedCreate(state.view) ? `<button class="button button-primary" data-action="create">＋ 新建${esc(ROUTES[state.view].label.replace("管理", "事项").replace("安排", "日程").replace("资料", "资料"))}</button>` : ""}</div></div>`;
}
function statusPill(value) { const tone = value?.includes("完成") || value === "已交付" || value === "已关闭" ? "done" : /风险|逾期/.test(value || "") ? "overdue" : /整改|进行|复验/.test(value || "") ? "doing" : "waiting"; return `<span class="state-badge ${tone}">${esc(value || "—")}</span>`; }
function isDone(item) { return item.state === "已完成" || item.status === "已关闭" || item.status === "已交付" || Number(item.progress) >= 100; }
function isOverdue(item) { if (isDone(item) || !item.due) return false; const deadline = new Date(`${item.due.slice(0, 10)}T23:59:59`); return !Number.isNaN(deadline.valueOf()) && deadline < new Date(); }
function isRecent(item) { const timestamp = new Date(item.updatedAt || item.createdAt || item.start || item.due); return !Number.isNaN(timestamp.valueOf()) && Date.now() - timestamp.valueOf() < 7 * 86400000; }
function filterMatches(view, item, key) {
  if (key === "all") return true;
  if (key === "open") return !isDone(item);
  if (key === "done") return isDone(item);
  if (key === "overdue") return isOverdue(item);
  if (key === "risk") return /风险|逾期|关注/.test(item.status || "") || isOverdue(item);
  if (key === "reinspection") return item.status === "待复验";
  if (key === "upcoming") { const start = new Date(item.start); return !Number.isNaN(start.valueOf()) && start >= new Date(new Date().setHours(0, 0, 0, 0)); }
  if (key === "past") { const start = new Date(item.start); return !Number.isNaN(start.valueOf()) && start < new Date(new Date().setHours(0, 0, 0, 0)); }
  if (key === "recent") return isRecent(item);
  if (key === "older") return !isRecent(item);
  return true;
}
function visibleRows(view, data) {
  const filter = state.filters[view] || "all", query = (state.queries[view] || "").trim().toLocaleLowerCase();
  return data.filter((item) => filterMatches(view, item, filter) && (!query || toCells(view, item).join(" ").toLocaleLowerCase().includes(query)));
}
function toolbar(view, data, visibleCount, compact = false) {
  const options = FILTERS[view] || [["all", "全部事项"], ["recent", "最近 7 天"], ["older", "更早事项"]];
  const filterKey = state.filters[view] || "all", currentFilter = options.find(([key]) => key === filterKey) || options[0];
  const search = state.queries[view] || "";
  return `<div class="panel-head"><div class="panel-title"><h2>${esc(ROUTES[view].label)}清单</h2><small><span class="table-result-count">${visibleCount}</span> / ${data.length} 条记录</small></div>${compact ? `<button class="text-link" data-action="open-module" data-view="${esc(view)}">查看全部 <span>→</span></button>` : `<button class="button button-quiet" data-action="export" data-view="${esc(view)}">导出 CSV</button>`}</div>${compact ? "" : `<div class="view-filters"><div class="filter-waterdrop"><button class="filter-capsule" type="button" data-action="toggle-filter" aria-expanded="false"><span class="filter-drop" aria-hidden="true"></span><span class="filter-label">${esc(currentFilter[1])}</span><span class="filter-count">${visibleCount}</span><span class="filter-chevron">⌄</span></button><div class="filter-options" role="group" aria-label="筛选选项">${options.map(([key, label], index) => { const count = data.filter((item) => filterMatches(view, item, key)).length; return `<button class="filter-option ${key === filterKey ? "selected" : ""}" style="--option-index:${index}" type="button" data-action="select-filter" data-view="${esc(view)}" data-filter="${esc(key)}" aria-pressed="${key === filterKey}"><span>${esc(label)}</span><small>${count}</small></button>`; }).join("")}</div></div><label class="table-search-wrap"><span>⌕</span><input class="table-search" id="tableSearch-${esc(view)}" type="search" placeholder="搜索本模块" value="${esc(search)}" aria-label="搜索${esc(ROUTES[view].label)}" />${search ? `<button class="clear-search" type="button" data-action="clear-search" data-view="${esc(view)}" aria-label="清除搜索">×</button>` : ""}</label></div>`}`;
}
const fieldsFor = (view) => ({ tasks: ["编号", "任务名称", "关联项目", "负责人", "截止时间", "优先级", "状态"], projects: ["编号", "项目名称", "当前阶段", "负责人", "进度", "计划节点", "状态"], delivery: ["编号", "交付事项", "关联订单", "负责人", "进度", "计划交付", "状态"], quality: ["编号", "质量问题", "关联项目", "责任人", "整改期限", "处理状态"], calendar: ["日程", "开始时间", "结束时间", "项目", "地点", "参与人员"], plans: ["计划目标", "计划周期", "负责人", "完成期限", "进度", "状态"], records: ["记录标题", "工作内容", "关联事项", "创建时间"], documents: ["资料名称", "版本", "关联项目", "关联事项", "文件名", "大小", "更新日期"], collaboration: ["关联类型", "关联编号", "评论内容", "作者", "时间"] })[view];
function toCells(view, item) {
  const data = { tasks: [item.id, item.title, item.project, item.owner, item.due, item.priority, item.state], projects: [item.code || item.id.slice(0, 8), item.title, item.stage, item.owner, `${item.progress}%`, item.due, item.status], delivery: [item.code || item.id.slice(0, 8), item.title, item.order, item.owner, `${item.progress}%`, item.due, item.status], quality: [item.code || item.id.slice(0, 8), item.title, item.project, item.owner, item.due, item.status], calendar: [item.title, item.start, item.end, item.project, item.location, item.attendees], plans: [item.title, item.period, item.owner, item.due, `${item.progress}%`, item.status], records: [item.title, item.content, item.related, new Date(item.createdAt).toLocaleString("zh-CN")], documents: [item.title, `v${item.documentVersion || 1}`, item.project, item.relatedId ? `${item.relatedKind}:${item.relatedId.slice(0, 8)}` : "—", item.filename, `${Math.ceil(item.size / 1024)} KB`, new Date(item.updatedAt).toLocaleString("zh-CN")], collaboration: [item.targetKind, item.targetId, item.content, item.author, new Date(item.createdAt).toLocaleString("zh-CN")] };
  return data[view] || [];
}
function rowActions(view, item) {
  const own = item.owner === state.user.name || item.createdBy === state.user.id;
  let actions = "";
  if (view === "tasks" && ["admin", "manager"].includes(state.user.role) || view === "tasks" && own) actions += `<button class="row-action" data-action="task-state" data-id="${esc(item.id)}">${item.state === "待开始" ? "开始" : item.state === "进行中" ? "完成" : "重新打开"}</button>`;
  if (view === "quality" && ["admin", "manager", "quality"].includes(state.user.role) && item.status !== "已关闭") actions += `<button class="row-action" data-action="quality-state" data-id="${esc(item.id)}">${item.status === "待处理" ? "开始整改" : item.status === "整改中" ? "提交复验" : "记录复验并关闭"}</button>`;
  if (view === "delivery" && ["admin", "manager", "delivery"].includes(state.user.role) && item.progress < 100) actions += `<button class="row-action" data-action="delivery-progress" data-id="${esc(item.id)}">进度 +10%</button>`;
  if (["quality", "delivery", "projects", "tasks"].includes(view) && (["admin", "manager", "quality", "delivery"].includes(state.user.role) || own)) actions += `<button class="row-action" data-action="add-attachment" data-id="${esc(item.id)}" data-view="${esc(view)}">添加附件</button>`;
  if (view === "documents") actions += `<a class="row-action" href="${API}/files/${encodeURIComponent(item.storageKey)}">下载</a>`;
  if (view === "documents" && (state.user.role === "admin" || state.user.role === "manager" || own)) actions += `<button class="row-action" data-action="document-version" data-id="${esc(item.id)}">上传新版本</button>`;
  if (view === "comments") actions += `<button class="row-action" data-action="reply" data-target="${esc(item.targetId)}" data-kind="${esc(item.targetKind)}">继续评论</button>`;
  const canEdit = state.user.role === "admin" || state.user.role === "manager" && ["tasks", "projects", "deliveries", "quality"].includes(view) || view === "quality" && state.user.role === "quality" || view === "delivery" && state.user.role === "delivery" || own && ["events", "plans", "records", "comments", "tasks"].includes(view);
  if (canEdit) actions += `<button class="row-action" data-action="edit" data-view="${esc(view)}" data-id="${esc(item.id)}">编辑</button>`;
  if (state.user.role === "admin") actions += `<button class="row-action danger-link" data-action="delete" data-view="${esc(view)}" data-id="${esc(item.id)}">删除</button>`;
  return actions;
}
function tableResult(view, items, total) {
  if (!items.length) return `<div class="empty-search">${total ? "没有符合当前筛选条件的记录" : "暂无记录，使用右上角按钮新建"}</div>`;
  const headers = fieldsFor(view) || [];
  const rows = items.map((item) => {
    const cells = toCells(view, item); return `<tr data-item-id="${esc(item.id)}">${cells.map((cell, index) => `<td>${view === "documents" && index === 0 ? `<strong>${esc(cell)}</strong>` : index === cells.length - 1 && ["tasks", "quality", "projects", "delivery", "plans"].includes(view) ? statusPill(cell) : esc(cell || "—")}</td>`).join("")}<td class="actions-cell">${rowActions(view, item)}</td></tr>`;
  }).join("");
  return `<div class="table-scroll"><table class="generic-table"><thead><tr>${headers.map((header) => `<th>${esc(header)}</th>`).join("")}<th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function table(view, data, compact = false) {
  const filtered = compact ? data : visibleRows(view, data);
  return `<section class="panel generic-panel module-table ${compact ? "is-compact" : ""}" data-table-view="${esc(view)}">${toolbar(view, data, filtered.length, compact)}<div class="table-results" data-table-results>${tableResult(view, filtered, data.length)}</div></section>`;
}
function refreshTableResults(view) {
  const root = [...document.querySelectorAll(".module-table")].find((tableNode) => tableNode.dataset.tableView === view && !tableNode.classList.contains("is-compact"));
  if (!root) return;
  const data = state.data[view] || [], filtered = visibleRows(view, data);
  root.querySelectorAll(".table-result-count, .filter-count").forEach((node) => {
    node.textContent = filtered.length;
    if (node.animate) node.animate([{ transform: "translateY(8px) scale(.85)", opacity: 0 }, { transform: "translateY(0) scale(1)", opacity: 1 }], { duration: 360, easing: "cubic-bezier(.2, 1.3, .4, 1)" });
  });
  const options = FILTERS[view] || [["all", "全部事项"], ["recent", "最近 7 天"], ["older", "更早事项"]];
  const selected = options.find(([key]) => key === (state.filters[view] || "all")) || options[0];
  root.querySelector(".filter-label")?.replaceChildren(document.createTextNode(selected[1]));
  root.querySelectorAll(".filter-option").forEach((button) => { const active = button.dataset.filter === selected[0]; button.classList.toggle("selected", active); button.setAttribute("aria-pressed", String(active)); });
  root.querySelector("[data-table-results]").innerHTML = tableResult(view, filtered, data.length);
  const clear = root.querySelector(".clear-search");
  if ((state.queries[view] || "") && !clear) {
    const input = root.querySelector(".table-search"); input.insertAdjacentHTML("afterend", `<button class="clear-search" type="button" data-action="clear-search" data-view="${esc(view)}" aria-label="清除搜索">×</button>`);
  } else if (!(state.queries[view] || "") && clear) clear.remove();
  bindGlassTilt();
}
function dashboard() {
  const tasks = state.data.tasks || [], delivery = state.data.deliveries || [], quality = state.data.quality || [], projects = state.data.projects || [];
  const openTasks = tasks.filter((item) => item.state !== "已完成").length; const openQuality = quality.filter((item) => item.status !== "已关闭").length;
  return `${heading(`早上好，${state.user.name}`, "查看待办、项目进度与需要跟进的业务事项。")}<section class="kpi-grid">${[["我的待办", openTasks, "项"], ["进行中项目", projects.filter((item) => item.status !== "已完成").length, "个"], ["进行中交付", delivery.filter((item) => item.progress < 100).length, "项"], ["待关闭质量问题", openQuality, "项"]].map(([label, value, unit]) => `<article class="kpi-card"><div class="kpi-head">${label}</div><div class="kpi-value-row"><strong class="kpi-value">${value}</strong><span class="kpi-unit">${unit}</span></div><div class="kpi-foot">来自工作台当前业务数据</div></article>`).join("")}</section><section class="dashboard-grid"><div class="stack"><section class="panel">${table("tasks", tasks.slice(0, 5), true)}</section><section class="panel">${table("delivery", delivery.slice(0, 5), true)}</section></div><div class="stack"><section class="panel">${table("quality", quality.slice(0, 5), true)}</section><section class="panel"><div class="panel-head"><div class="panel-title"><h2>系统数据边界</h2><small>工厂系统连接</small></div><span class="status-pill status-planned">待评估</span></div><div class="integration-detail"><div class="integration-row"><span>ERP：订单、物料与库存</span><span class="integration-status">待确认接口</span></div><div class="integration-row"><span>MES：工单、进度与质量</span><span class="integration-status">待确认接口</span></div></div><div class="panel-note">工作台只记录协同事项；工厂系统仍是业务数据权威来源。</div></section></div></section>`;
}
function externalModuleView(view) {
  const route = ROUTES[view], external = EXTERNAL_MODULES[view], icon = MODULES.find(([key]) => key === view)?.[2] || "↗";
  const configured = Boolean(external.url);
  return `${heading(route.label, "工作台外部系统入口")}
    <section class="panel system-entry-card">
      <div class="system-entry-icon">${icon}</div>
      <div class="system-entry-copy"><span class="eyebrow">外部系统</span><h2>${esc(route.label)}</h2><p>${esc(external.description)}</p>${configured ? `<span class="status-pill status-ready">已配置</span>` : `<span class="status-pill status-planned">访问地址待配置</span>`}</div>
    </section>
    <div class="system-entry-note">${configured ? `<strong>访问地址</strong><a class="system-entry-link" href="${esc(external.url)}" target="_blank" rel="noopener noreferrer">${esc(external.url)} ↗</a>` : `<strong>入口已添加</strong><span>提供对应系统的访问地址后，即可从此菜单打开实际页面。</span>`}</div>`;
}
function settingsView() {
  if (state.user.role !== "admin") return `${heading("系统设置", "当前角色没有系统管理权限。")}`;
  return `${heading("系统设置", "用户、角色、提醒、审计与外部系统数据边界。")}<section class="panel generic-panel"><div class="panel-head"><div class="panel-title"><h2>用户与角色</h2><small>${state.users.length} 位用户</small></div><button class="button button-primary" data-action="create-user">＋ 新建用户</button></div><div class="table-scroll"><table class="generic-table"><thead><tr><th>账号</th><th>姓名</th><th>角色</th><th>组织</th><th>状态</th><th>操作</th></tr></thead><tbody>${state.users.map((user) => `<tr><td>${esc(user.username)}</td><td>${esc(user.name)}</td><td><select data-user-role="${esc(user.id)}">${[["admin", "系统管理员"], ["manager", "管理者"], ["member", "协作人员"], ["delivery", "交付负责人"], ["quality", "质量人员"]].map(([value, label]) => `<option value="${value}" ${user.role === value ? "selected" : ""}>${label}</option>`).join("")}</select></td><td>${esc(user.organization)}</td><td>${user.active ? "启用" : "停用"}</td><td><button class="row-action" data-action="toggle-user" data-id="${esc(user.id)}" data-active="${user.active}">${user.active ? "停用" : "启用"}</button></td></tr>`).join("")}</tbody></table></div></section><section class="panel generic-panel"><div class="panel-head"><div class="panel-title"><h2>到期提醒规则</h2><small>按负责人推送站内通知</small></div></div><form id="reminderSettings" class="settings-form"><label><input type="checkbox" name="enabled" ${state.config.reminders.enabled ? "checked" : ""}/> 启用待办和业务期限提醒</label><label>提前时间<select name="hoursBefore">${[1, 4, 12, 24, 48, 72, 168].map((hour) => `<option value="${hour}" ${state.config.reminders.hoursBefore === hour ? "selected" : ""}>${hour < 24 ? `${hour} 小时` : `${hour / 24} 天`}</option>`).join("")}</select></label><button class="button button-primary">保存提醒规则</button></form></section><section class="panel generic-panel"><div class="panel-head"><div class="panel-title"><h2>操作审计</h2><small>最近 ${state.audit.length} 条关键记录</small></div></div><div class="table-scroll"><table class="generic-table"><thead><tr><th>时间</th><th>操作人</th><th>操作</th><th>业务模块</th><th>事项编号</th></tr></thead><tbody>${state.audit.slice(0, 100).map((item) => `<tr><td>${esc(new Date(item.createdAt).toLocaleString("zh-CN"))}</td><td>${esc(item.actor)}</td><td>${esc(item.action)}</td><td>${esc(item.kind || "系统")}</td><td>${esc(item.entityId || "—")}</td></tr>`).join("")}</tbody></table></div></section><section class="panel generic-panel"><div class="panel-head"><div class="panel-title"><h2>MES / ERP 连接</h2><small>权威数据源边界</small></div><span class="status-pill status-planned">未连接</span></div><div class="integration-detail"><div class="integration-row"><span>ERP</span><span>订单、物料、库存；接入前确认系统产品与只读接口</span></div><div class="integration-row"><span>MES</span><span>工单、生产进度、工序与质量；接入前确认数据字典与业务主键</span></div></div><div class="panel-note">接口地址、认证方式和映射规则尚未提供，当前不会伪造外部系统数据或进行写回。</div></section>`;
}
function renderDock() {
  const dock = document.getElementById("moduleDock"); if (!dock) return;
  if (dock.dataset.ready !== "true") {
    dock.innerHTML = `<span class="dock-liquid" id="dockLiquid" aria-hidden="true"></span>${MODULES.map(([view, label, icon]) => `<button class="dock-item" type="button" data-action="dock-select" data-view="${view}" aria-label="${label}" title="${label}"><span class="dock-glyph">${icon}</span><span class="dock-tip">${label}</span></button>`).join("")}`;
    dock.dataset.ready = "true";
  }
  const prior = dock.dataset.activeView, active = dock.querySelector(`.dock-item[data-view="${state.view}"]`), liquid = dock.querySelector(".dock-liquid");
  dock.querySelectorAll(".dock-item").forEach((button) => { const selected = button.dataset.view === state.view; button.classList.toggle("active", selected); button.setAttribute("aria-current", selected ? "page" : "false"); });
  if (!active || !liquid) return;
  const targetX = active.offsetLeft, priorX = Number(dock.dataset.liquidX ?? targetX);
  liquid.style.width = `${active.offsetWidth}px`;
  if (prior && prior !== state.view && liquid.animate) {
    const delta = targetX - priorX, stretch = 1 + Math.min(.65, Math.abs(delta) / 170);
    liquid.animate([{ transform: `translateX(${priorX}px) scaleX(1)` }, { transform: `translateX(${priorX + delta * .52}px) scaleX(${stretch})`, offset: .48 }, { transform: `translateX(${targetX}px) scaleX(.93)`, offset: .8 }, { transform: `translateX(${targetX}px) scaleX(1)` }], { duration: 620, easing: "cubic-bezier(.22,.8,.22,1)" });
  } else liquid.style.transform = `translateX(${targetX}px)`;
  dock.dataset.activeView = state.view; dock.dataset.liquidX = String(targetX);
}
function bindGlassTilt() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll("#pageContent .panel, #pageContent .kpi-card, #pageContent .welcome-strip").forEach((card) => {
    if (card.dataset.tiltBound) return; card.dataset.tiltBound = "true";
    card.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const rect = card.getBoundingClientRect(), x = (event.clientX - rect.left) / rect.width, y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty("--glass-x", `${x * 100}%`); card.style.setProperty("--glass-y", `${y * 100}%`);
      card.style.setProperty("--tilt-y", `${(0.5 - y) * 3.2}deg`); card.style.setProperty("--tilt-x", `${(x - 0.5) * 3.2}deg`); card.classList.add("glass-hover");
    });
    card.addEventListener("pointerleave", () => { card.style.setProperty("--tilt-x", "0deg"); card.style.setProperty("--tilt-y", "0deg"); card.classList.remove("glass-hover"); });
  });
}
function render() {
  document.getElementById("breadcrumbCurrent").textContent = ROUTES[state.view].label;
  document.querySelectorAll(".nav-item[data-view]").forEach((item) => item.classList.toggle("active", item.dataset.view === state.view));
  document.title = `${ROUTES[state.view].label} · 织造云制造运营平台`;
  const content = state.view === "home" ? dashboard() : state.view === "settings" ? settingsView() : state.view === "tools" ? `${heading("效率工具", "常用模板与数据导出。")}<section class="panel generic-panel"><div class="panel-head"><div class="panel-title"><h2>业务模板</h2></div></div><div class="activity-list"><div class="activity-row"><span class="activity-icon">▤</span><div class="activity-copy"><strong>交付计划模板</strong><small>基于交付管理列表创建并跟踪节点</small></div><button class="row-action" data-view="delivery">前往交付管理</button></div><div class="activity-row"><span class="activity-icon">◇</span><div class="activity-copy"><strong>质量整改闭环</strong><small>记录原因、整改措施与复验结论</small></div><button class="row-action" data-view="quality">前往质量管理</button></div></div></section>` : EXTERNAL_MODULES[state.view] ? externalModuleView(state.view) : `${heading(ROUTES[state.view].label, "按业务事项维护责任人、期限、状态并保留操作记录。")}${table(state.view, state.data[state.view] || [])}`;
  const focused = Boolean(state.focusedView);
  const focusBar = focused ? `<div class="module-focus-bar"><span><i></i> 模块已展开 <b>${esc(ROUTES[state.view].label)}</b></span><button type="button" class="focus-close" data-action="close-module">收起 <kbd>ESC</kbd></button></div>` : `<div class="module-focus-bar ambient"><span><i></i> 制造运营空间</span><span class="focus-hint">选择底部模块，原位展开工作视图</span></div>`;
  document.getElementById("pageContent").innerHTML = `<section class="module-stage ${focused ? "is-focused" : ""}" id="moduleStage">${focusBar}<div class="module-stage-content">${content}</div></section>`;
  document.querySelector(".profile-copy strong").textContent = state.user.name;
  document.querySelector(".avatar").textContent = state.user.name.slice(0, 1);
  document.querySelector(".profile-copy small").textContent = ({ admin: "系统管理员", manager: "管理者", member: "协作人员", delivery: "交付负责人", quality: "质量人员" })[state.user.role];
  document.querySelector(".workspace-switcher strong").textContent = state.user.organization;
  document.querySelector(".breadcrumbs > span:first-child").textContent = state.user.organization;
  const taskCount = document.querySelector('.nav-item[data-view="tasks"] .nav-count'); if (taskCount && state.data.tasks) taskCount.textContent = state.data.tasks.filter((item) => item.state !== "已完成").length;
  const qualityCount = document.querySelector('.nav-item[data-view="quality"] .nav-count'); if (qualityCount && state.data.quality) qualityCount.textContent = state.data.quality.filter((item) => item.status !== "已关闭").length;
  document.querySelector(".sidebar-footer").innerHTML = `<span class="footer-dot"></span>${esc(state.user.organization)}<button class="row-action" data-action="logout">退出</button>`;
  renderDock(); bindGlassTilt();
}

async function openModule(view) {
  if (!ROUTES[view]) return;
  if (state.focusedView === view && state.view === view) return;
  window.clearTimeout(navigationRestoreTimer);
  if (!state.focusedView) state.focusOrigin = state.view;
  state.focusDepth = state.focusedView ? state.focusDepth + 1 : 1;
  state.focusedView = view; state.view = view;
  window.history.pushState(navigationEntry(state.view, state.focusedView, state.focusOrigin, { focusDepth: state.focusDepth }), "", window.location.href);
  await loadView(view);
}
function closeModule() {
  if (!state.focusedView) return;
  if (window.history.state?.[NAVIGATION_STATE_KEY] === 1) {
    const depth = Math.max(1, Number(window.history.state.focusDepth) || state.focusDepth || 1);
    window.history.go(-depth);
    return;
  }
  const origin = state.focusOrigin || "home", stage = document.getElementById("moduleStage");
  stage?.classList.add("is-collapsing");
  window.setTimeout(() => { state.focusedView = null; state.focusOrigin = null; state.focusDepth = 0; loadView(origin); }, 240);
}
function highlightedText(value, query) {
  const text = String(value ?? ""), start = text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  if (!query || start < 0) return esc(text);
  return `${esc(text.slice(0, start))}<mark>${esc(text.slice(start, start + query.length))}</mark>${esc(text.slice(start + query.length))}`;
}
function commandCandidates(query) {
  const term = query.trim().toLocaleLowerCase();
  const moduleResults = MODULES.filter(([view, label]) => !term || `${label} ${view}`.toLocaleLowerCase().includes(term)).map(([view, label, icon]) => ({ type: "module", view, label, icon, detail: "打开模块" }));
  if (!term) return moduleResults;
  const records = [];
  Object.entries(ROUTES).forEach(([view, route]) => {
    if (!route.api) return;
    (state.data[view] || []).forEach((item) => {
      const searchable = `${toCells(view, item).join(" ")} ${route.label}`.toLocaleLowerCase();
      if (searchable.includes(term)) records.push({ type: "record", view, item, label: item.title || item.code || item.content || route.label, icon: MODULES.find((entry) => entry[0] === view)?.[2] || "◫", detail: `${route.label}${item.owner ? ` · ${item.owner}` : ""}${item.status ? ` · ${item.status}` : item.state ? ` · ${item.state}` : ""}` });
    });
  });
  return [...moduleResults, ...records.slice(0, 16)].slice(0, 20);
}
function renderCommandResults(query = "") {
  const root = document.getElementById("commandResults"); if (!root) return;
  state.commandResults = commandCandidates(query); state.commandActiveIndex = Math.min(state.commandActiveIndex, Math.max(0, state.commandResults.length - 1));
  root.innerHTML = state.commandResults.length ? state.commandResults.map((result, index) => `<button class="command-result ${index === state.commandActiveIndex ? "is-active" : ""}" type="button" role="option" aria-selected="${index === state.commandActiveIndex}" data-action="command-result" data-index="${index}"><span class="command-result-icon">${result.icon}</span><span class="command-result-copy"><strong>${highlightedText(result.label, query)}</strong><small>${esc(result.detail)}</small></span><kbd>${index === state.commandActiveIndex ? "↵" : result.type === "module" ? "模块" : "跳转"}</kbd></button>`).join("") : `<div class="command-empty">没有找到匹配的模块或业务事项</div>`;
}
function openCommandPalette() {
  if (!state.user) return;
  const dialog = document.getElementById("commandPalette"), input = document.getElementById("commandInput");
  state.commandActiveIndex = 0; input.value = ""; renderCommandResults("");
  if (!dialog.open) dialog.showModal();
  window.requestAnimationFrame(() => input.focus());
}
async function selectCommandResult(index) {
  const result = state.commandResults[index]; if (!result) return;
  document.getElementById("commandPalette").close();
  if (result.type === "module" && EXTERNAL_MODULES[result.view]?.url) {
    window.open(EXTERNAL_MODULES[result.view].url, "_blank", "noopener,noreferrer");
    return;
  }
  state.filters[result.view] = "all";
  state.queries[result.view] = result.type === "record" ? String(result.label) : "";
  await openModule(result.view);
  if (result.type === "record") window.requestAnimationFrame(() => {
    const row = [...document.querySelectorAll("#pageContent tr[data-item-id]")].find((element) => element.dataset.itemId === result.item.id);
    row?.classList.add("command-target"); row?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

function openDialog(kind, item = {}) {
  const schema = SCHEMAS[kind]; if (!schema) return;
  document.getElementById("appDialog")?.remove();
  const dialog = document.createElement("dialog"); dialog.id = "appDialog"; dialog.className = "task-dialog";
  const fields = schema.fields.map(([name, label, type, options]) => {
    const required = options === true; const choices = Array.isArray(options) ? options : [];
    let input = type === "textarea" ? `<textarea name="${name}" rows="4" ${required ? "required" : ""}>${esc(item[name] || "")}</textarea>` : type === "select" ? `<select name="${name}">${choices.map((option) => `<option value="${esc(option)}" ${(item[name] || choices[0]) === option ? "selected" : ""}>${esc(option)}</option>`).join("")}</select>` : name === "owner" ? `<select name="owner" ${required ? "required" : ""}>${state.people.map((person) => `<option value="${esc(person.name)}" ${(item.owner || state.user.name) === person.name ? "selected" : ""}>${esc(person.name)} · ${esc(({ admin: "管理员", manager: "管理者", member: "协作人员", delivery: "交付负责人", quality: "质量人员" })[person.role])}</option>`).join("")}</select>` : name === "project" ? `<select name="project"><option value="">暂不关联</option>${(state.data.projects || []).map((project) => `<option value="${esc(project.title)}" ${item.project === project.title ? "selected" : ""}>${esc(project.title)}</option>`).join("")}</select>` : `<input name="${name}" type="${type}" value="${type === "file" ? "" : esc(item[name] ?? "")}" ${required ? "required" : ""} ${type === "number" ? 'min="0" max="100"' : ""} />`;
    return `<label class="field-label">${esc(label)}${input}</label>`;
  }).join("");
  dialog.innerHTML = `<form id="entityForm"><div class="dialog-heading"><div><span class="eyebrow">${item.id ? "编辑事项" : "创建业务事项"}</span><h2>${item.id ? "编辑" : schema.title}</h2></div><button type="button" class="dialog-close" data-action="close-dialog" aria-label="关闭">×</button></div>${fields}<div class="dialog-actions"><button type="button" class="button button-quiet" data-action="close-dialog">取消</button><button class="button button-primary" type="submit">保存</button></div></form>`;
  document.body.append(dialog); dialog.showModal();
  dialog.querySelector("form").addEventListener("submit", async (event) => {
    event.preventDefault(); const form = event.currentTarget; const save = form.querySelector('[type="submit"]'); save.disabled = true;
    const values = Object.fromEntries(new FormData(form));
    try {
      if (kind === "documents") {
        const file = values.file; if (!(file instanceof File) || !file.size) throw new Error("请选择需要上传的文件"); if (file.size > 20 * 1024 * 1024) throw new Error("文件不能超过 20 MB");
        const upload = new FormData(); upload.append("file", file); const result = await api("/files", { method: "POST", body: upload }); Object.assign(values, { filename: result.filename, storageKey: result.storageKey, mime: result.mime, size: result.size });
      }
      delete values.file; if (values.progress !== undefined) values.progress = Number(values.progress); if (item.version) values.version = item.version;
      await api(`/${kind}${item.id ? `/${encodeURIComponent(item.id)}` : ""}`, json(item.id ? "PATCH" : "POST", values));
      dialog.close(); await loadView(state.view); toast(item.id ? "已保存修改" : "已创建并保存");
    } catch (error) { toast(error.message, true); } finally { save.disabled = false; }
  });
}
function openUserDialog() {
  const dialog = document.createElement("dialog"); dialog.id = "appDialog"; dialog.className = "task-dialog";
  dialog.innerHTML = `<form id="userForm"><div class="dialog-heading"><div><span class="eyebrow">账号与权限</span><h2>新建用户</h2></div><button type="button" class="dialog-close" data-action="close-dialog">×</button></div><label class="field-label">登录账号<input name="username" pattern="[a-zA-Z0-9._-]{3,80}" required /></label><label class="field-label">姓名<input name="name" required /></label><label class="field-label">初始密码（至少 12 位）<input name="password" type="password" minlength="12" required /></label><label class="field-label">角色<select name="role"><option value="member">协作人员</option><option value="manager">管理者</option><option value="delivery">交付负责人</option><option value="quality">质量人员</option><option value="admin">系统管理员</option></select></label><div class="dialog-actions"><button type="button" class="button button-quiet" data-action="close-dialog">取消</button><button class="button button-primary">创建账号</button></div></form>`;
  document.body.append(dialog); dialog.showModal(); dialog.querySelector("form").addEventListener("submit", async (event) => { event.preventDefault(); try { await api("/users", json("POST", Object.fromEntries(new FormData(event.currentTarget)))); dialog.close(); await loadView("settings"); toast("用户已创建"); } catch (error) { toast(error.message, true); } });
}
async function openNotifications() {
  try {
    const items = await api("/notifications"); const dialog = document.createElement("dialog"); dialog.id = "appDialog"; dialog.className = "task-dialog";
    dialog.innerHTML = `<div class="dialog-heading"><div><span class="eyebrow">个人提醒</span><h2>通知</h2></div><button class="dialog-close" data-action="close-dialog">×</button></div>${items.length ? `<div class="activity-list">${items.map((item) => `<button class="notification-row ${item.read ? "read" : ""}" data-action="read-notification" data-id="${esc(item.id)}"><strong>${esc(item.title)}</strong><span>${esc(item.body)}</span><small>${esc(new Date(item.createdAt).toLocaleString("zh-CN"))}${item.read ? " · 已读" : " · 点击标记已读"}</small></button>`).join("")}</div>` : `<div class="empty-search">暂无通知</div>`}`;
    document.body.append(dialog); dialog.showModal();
  } catch (error) { toast(error.message, true); }
}

async function action(button) {
  const name = button.dataset.action; const view = button.dataset.view || state.view; const endpoint = ROUTES[view]?.api;
  try {
    if (name === "dock-select") { if (EXTERNAL_MODULES[view]?.url) { window.open(EXTERNAL_MODULES[view].url, "_blank", "noopener,noreferrer"); return; } if (state.focusedView && state.view === view) closeModule(); else await openModule(view); }
    else if (name === "open-module") await openModule(view);
    else if (name === "close-module") closeModule();
    else if (name === "command-result") await selectCommandResult(Number(button.dataset.index));
    else if (name === "toggle-filter") {
      const menu = button.closest(".filter-waterdrop"), shouldOpen = !menu.classList.contains("is-open");
      document.querySelectorAll(".filter-waterdrop.is-open").forEach((entry) => { entry.classList.remove("is-open", "is-melting"); entry.querySelector(".filter-capsule")?.setAttribute("aria-expanded", "false"); });
      menu.classList.toggle("is-open", shouldOpen); button.setAttribute("aria-expanded", String(shouldOpen));
    }
    else if (name === "select-filter") {
      state.filters[view] = button.dataset.filter; const menu = button.closest(".filter-waterdrop"); menu.classList.add("is-melting"); menu.querySelector(".filter-capsule")?.setAttribute("aria-expanded", "false");
      window.setTimeout(() => menu.classList.remove("is-open", "is-melting"), 250); refreshTableResults(view);
    }
    else if (name === "create") openDialog(endpoint);
    else if (name === "create-user") openUserDialog();
    else if (name === "close-dialog") button.closest("dialog")?.close();
    else if (name === "logout") { await api("/auth/logout", { method: "POST" }); state.user = null; showAuth(); }
    else if (name === "export") await exportCsv(view);
    else if (name === "clear-search") { state.queries[view] = ""; const input = document.getElementById(`tableSearch-${view}`); if (input) input.value = ""; refreshTableResults(view); }
    else if (name === "edit") { const item = (state.data[view] || []).find((row) => row.id === button.dataset.id); if (item) openDialog(endpoint, item); }
    else if (name === "delete") { if (!confirm("确定删除这条事项？此操作会记录到审计日志。")) return; await api(`/${endpoint}/${encodeURIComponent(button.dataset.id)}`, { method: "DELETE" }); await loadView(state.view); toast("事项已删除"); }
    else if (name === "task-state") { const item = state.data.tasks.find((row) => row.id === button.dataset.id); const next = { "待开始": "进行中", "进行中": "已完成", "已完成": "待开始" }[item.state]; await api(`/tasks/${encodeURIComponent(item.id)}`, json("PATCH", { state: next, version: item.version })); await loadView(state.view); toast(`任务状态更新为${next}`); }
    else if (name === "quality-state") { const item = state.data.quality.find((row) => row.id === button.dataset.id); if (item.status === "待复验") { openDialog("quality", item); return; } const next = { "待处理": "整改中", "整改中": "待复验" }[item.status]; await api(`/quality/${encodeURIComponent(item.id)}`, json("PATCH", { status: next, version: item.version })); await loadView(state.view); toast(`质量问题已进入${next}`); }
    else if (name === "delivery-progress") { const item = state.data.deliveries.find((row) => row.id === button.dataset.id); const progress = Math.min(100, item.progress + 10); await api(`/deliveries/${encodeURIComponent(item.id)}`, json("PATCH", { progress, status: progress === 100 ? "已交付" : progress >= 90 ? "关注风险" : "正常推进", version: item.version })); await loadView(state.view); toast(`交付进度已更新为 ${progress}%`); }
    else if (name === "reply") openDialog("comments", { targetKind: button.dataset.kind, targetId: button.dataset.target });
    else if (name === "add-attachment") { const source = (state.data[view] || []).find((item) => item.id === button.dataset.id); const kind = ({ quality: "quality", delivery: "deliveries", projects: "projects", tasks: "tasks" })[view]; openDialog("documents", { relatedKind: kind, relatedId: source.id, project: source.project || source.title || "" }); }
    else if (name === "document-version") { const item = state.data.documents.find((row) => row.id === button.dataset.id); openDialog("documents", { title: item.title, project: item.project, relatedKind: item.relatedKind, relatedId: item.relatedId }); }
    else if (name === "toggle-user") { await api(`/users/${encodeURIComponent(button.dataset.id)}`, json("PATCH", { active: button.dataset.active !== "1" })); await loadView("settings"); toast("账号状态已更新"); }
    else if (name === "read-notification") { await api(`/notifications/${encodeURIComponent(button.dataset.id)}`, json("PATCH", {})); button.classList.add("read"); button.querySelector("small").textContent = `${new Date().toLocaleString("zh-CN")} · 已读`; const note = state.notifications.find((item) => item.id === button.dataset.id); if (note) note.read = 1; const unread = state.notifications.filter((item) => !item.read).length; document.querySelector(".notification-button").setAttribute("aria-label", `通知（未读 ${unread} 条）`); document.querySelector(".notification-button i").hidden = unread === 0; }
    else if (name === "change-password") openPasswordDialog();
  } catch (error) { toast(error.message, true); }
}
async function exportCsv(view) {
  const module = ROUTES[view]?.api; if (!module) throw new Error("当前页面不支持导出"); await api("/audit/export", json("POST", { module }));
  const data = state.data[view] || []; const headers = fieldsFor(view) || []; const csvCell = (cell) => { let value = String(cell ?? ""); if (/^[\s]*[=+@-]/.test(value)) value = `'${value}`; return `"${value.replaceAll('"', '""')}"`; }; const lines = [headers, ...data.map((item) => toCells(view, item))].map((row) => row.map(csvCell).join(","));
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `${ROUTES[view].label}-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(link.href);
}
function bindShell() {
  if (shellBound) return; shellBound = true;
  window.addEventListener("popstate", handleWorkbenchPopState);
  document.getElementById("mobileMenu").onclick = () => document.getElementById("sidebar").classList.toggle("open");
  document.querySelector(".notification-button").onclick = openNotifications;
  document.querySelector(".help-button").onclick = () => toast("如需账号权限，请联系系统管理员");
  document.querySelector(".profile-button").onclick = openPasswordDialog;
  document.getElementById("commandTrigger").onclick = openCommandPalette;
  document.getElementById("commandInput").addEventListener("input", (event) => { state.commandActiveIndex = 0; renderCommandResults(event.target.value); });
  document.getElementById("commandInput").addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); const count = state.commandResults.length; if (count) state.commandActiveIndex = (state.commandActiveIndex + (event.key === "ArrowDown" ? 1 : -1) + count) % count; renderCommandResults(event.currentTarget.value); }
    else if (event.key === "Enter") { event.preventDefault(); selectCommandResult(state.commandActiveIndex); }
  });
  document.getElementById("commandPalette").addEventListener("click", (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });
  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action]"); if (target) { action(target); return; }
    const route = event.target.closest("[data-route], [data-view]");
    if (route) { event.preventDefault(); openModule(route.dataset.route || route.dataset.view); return; }
    document.querySelectorAll(".filter-waterdrop.is-open").forEach((menu) => { menu.classList.remove("is-open", "is-melting"); menu.querySelector(".filter-capsule")?.setAttribute("aria-expanded", "false"); });
  });
  document.addEventListener("input", (event) => {
    if (event.target.matches(".table-search")) { const view = event.target.id.replace("tableSearch-", ""); state.queries[view] = event.target.value; refreshTableResults(view); }
  });
  document.addEventListener("change", async (event) => { const select = event.target.closest("[data-user-role]"); if (select) { try { await api(`/users/${encodeURIComponent(select.dataset.userRole)}`, json("PATCH", { role: select.value })); toast("角色权限已更新"); } catch (error) { toast(error.message, true); await loadView("settings"); } } });
  document.addEventListener("submit", async (event) => { if (event.target.id !== "reminderSettings") return; event.preventDefault(); const form = event.target; try { await api("/settings/reminders", json("PUT", { enabled: form.elements.enabled.checked, hoursBefore: Number(form.elements.hoursBefore.value) })); await loadView("settings"); toast("提醒规则已保存"); } catch (error) { toast(error.message, true); } });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openCommandPalette(); }
    else if (event.key === "Escape" && state.focusedView && !document.getElementById("commandPalette").open && !document.getElementById("appDialog")?.open) closeModule();
  });
}

function openPasswordDialog() {
  const dialog = document.createElement("dialog"); dialog.id = "appDialog"; dialog.className = "task-dialog";
  dialog.innerHTML = `<form><div class="dialog-heading"><div><span class="eyebrow">账号安全</span><h2>修改密码</h2></div><button type="button" class="dialog-close" data-action="close-dialog">×</button></div><label class="field-label">当前密码<input name="currentPassword" type="password" required /></label><label class="field-label">新密码（至少 12 位）<input name="password" type="password" minlength="12" required /></label><div class="dialog-actions"><button type="button" class="button button-quiet" data-action="close-dialog">取消</button><button class="button button-primary">修改密码</button></div></form>`;
  document.body.append(dialog); dialog.showModal(); dialog.querySelector("form").addEventListener("submit", async (event) => { event.preventDefault(); try { await api("/auth/password", json("POST", Object.fromEntries(new FormData(event.currentTarget)))); dialog.close(); state.user = null; showAuth("密码已修改，请使用新密码登录"); } catch (error) { toast(error.message, true); } });
}

initializeWorkbenchHistory();
bindShell();
api("/auth/me").then(({ user }) => { state.user = user; return startApp(); }).catch(() => showAuth());
