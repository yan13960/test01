const STORAGE_KEY = "weaving-workbench-v1";
function loadState() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
}
let savedState = loadState();

const tasks = [
  { id: "T-2381", title: "确认电控柜出厂检验计划", project: "新能源电驱产线升级", owner: "林晓敏", due: "今天 16:00", priority: "高", state: "进行中" },
  { id: "T-2376", title: "更新二期设备到货清单", project: "精密装配线二期", owner: "陈工", due: "今天 17:30", priority: "中", state: "待开始" },
  { id: "T-2368", title: "复核客户现场验收资料", project: "智能仓储改造", owner: "王晓", due: "明天 12:00", priority: "高", state: "进行中" },
  { id: "T-2352", title: "整理周度项目风险清单", project: "运营协同", owner: "赵敏", due: "11月28日", priority: "低", state: "待开始" },
];

if (Array.isArray(savedState.tasks)) tasks.splice(0, tasks.length, ...savedState.tasks);

const deliveries = [
  { name: "新能源电驱产线升级", code: "交付单 · DL-2026-084", progress: 78, due: "11月29日", tone: "" },
  { name: "精密装配线二期", code: "交付单 · DL-2026-079", progress: 56, due: "12月03日", tone: "" },
  { name: "智能仓储改造", code: "交付单 · DL-2026-071", progress: 91, due: "11月27日", tone: "late" },
];

const viewMeta = {
  home: ["日常工作", "早上好，林晓敏", "今天有 8 项待办，其中 2 项需要优先处理。以下是工作进展概览。"],
  tasks: ["任务管理", "任务管理", "集中跟进个人与团队任务，及时识别优先事项和临期风险。"],
  calendar: ["日程安排", "日程安排", "查看会议、任务和项目关键节点，合理安排团队时间。"],
  plans: ["工作计划", "工作计划", "把阶段目标拆解为可跟踪的周计划，并持续查看完成情况。"],
  projects: ["项目进度", "项目进度", "跟踪项目里程碑、整体进度和跨部门风险。"],
  delivery: ["交付管理", "交付管理", "围绕交付计划和关键节点协同推进，提前发现延期风险。"],
  quality: ["质量管理", "质量管理", "跟踪质量问题从发现、整改到复验关闭的完整过程。"],
  records: ["日常记录", "日常记录", "沉淀工作日志和问题处理记录，并关联到相关业务事项。"],
  documents: ["文档资料", "文档资料", "按项目和业务事项整理常用资料与交付文件。"],
  collaboration: ["协作沟通", "协作沟通", "围绕具体任务与业务事项进行讨论，让沟通和处理记录保持关联。"],
  tools: ["效率工具", "效率工具", "通过模板和常用工具减少重复工作。"],
  settings: ["系统设置", "系统设置", "维护工作空间、权限和外部系统连接规划。"],
};

const records = {
  tasks: tasks.map((task) => ({ columns: [task.id, task.title, task.project, task.owner, task.due, task.priority, task.state] })),
  delivery: [
    { columns: ["DL-2026-084", "新能源电驱产线升级", "客户订单 · SO-10342", "78%", "11月29日", "正常推进"] },
    { columns: ["DL-2026-079", "精密装配线二期", "客户订单 · SO-10318", "56%", "12月03日", "正常推进"] },
    { columns: ["DL-2026-071", "智能仓储改造", "客户订单 · SO-10276", "91%", "11月27日", "关注风险"] },
    { columns: ["DL-2026-066", "自动检测工站", "客户订单 · SO-10251", "100%", "11月24日", "已交付"] },
  ],
  quality: [
    { columns: ["Q-2026-118", "传感器支架尺寸偏差", "精密装配线二期", "陈工", "今天 15:00", "整改中"] },
    { columns: ["Q-2026-115", "电控柜标签信息待复核", "新能源电驱产线升级", "林晓敏", "今天 17:00", "待复验"] },
    { columns: ["Q-2026-109", "包装防护材料需补充", "智能仓储改造", "王晓", "11月28日", "待处理"] },
    { columns: ["Q-2026-103", "装配工位扭矩记录缺失", "精密装配线二期", "赵敏", "11月29日", "整改中"] },
  ],
  projects: [
    { columns: ["PRJ-026", "新能源电驱产线升级", "设备安装", "78%", "11月29日", "进行中"] },
    { columns: ["PRJ-021", "精密装配线二期", "联调测试", "64%", "12月03日", "进行中"] },
    { columns: ["PRJ-018", "智能仓储改造", "现场验收", "91%", "11月27日", "风险关注"] },
  ],
};
if (Array.isArray(savedState.quality)) records.quality = savedState.quality;
if (Array.isArray(savedState.delivery)) records.delivery = savedState.delivery;

const genericViews = {
  tasks: { headers: ["编号", "任务名称", "关联项目", "负责人", "截止时间", "优先级", "状态"], key: "tasks", filters: ["全部任务", "我的任务", "待开始", "进行中"] },
  delivery: { headers: ["交付编号", "交付事项", "关联订单", "进度", "计划交付", "状态"], key: "delivery", filters: ["全部交付", "进行中", "风险关注", "已交付"] },
  quality: { headers: ["问题编号", "质量问题", "关联项目", "责任人", "整改期限", "处理状态"], key: "quality", filters: ["全部问题", "待处理", "整改中", "待复验"] },
  projects: { headers: ["项目编号", "项目名称", "当前阶段", "进度", "计划节点", "状态"], key: "projects", filters: ["全部项目", "我负责的", "风险关注"] },
};

let currentView = "home";
let toastTimer;
function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(savedState)); }
  catch { showToast("浏览器存储不可用，本次改动仅在当前页面有效"); }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function icon(name) {
  const icons = { inbox: "▣", calendar: "▦", note: "▤", flag: "⚑", bolt: "↗", check: "✓", plus: "+", arrow: "→", clock: "◷" };
  return icons[name] || "•";
}

function taskRows(items = tasks) {
  return items.map((task) => `<tr data-task-id="${escapeHtml(task.id)}"><td class="task-name-cell"><strong>${escapeHtml(task.title)}</strong><small>${escapeHtml(task.id)} · ${escapeHtml(task.project)}</small></td><td><span class="owner-cell"><span class="tiny-avatar">${escapeHtml(task.owner.slice(0, 1))}</span>${escapeHtml(task.owner)}</span></td><td>${escapeHtml(task.due)}</td><td><span class="priority ${task.priority === "高" ? "high" : task.priority === "中" ? "medium" : "low"}">${escapeHtml(task.priority)}优先级</span></td><td><span class="state-badge ${task.state === "进行中" ? "doing" : task.state === "已完成" ? "done" : "waiting"}">${escapeHtml(task.state)}</span></td></tr>`).join("");
}

function deliveryItems() {
  return deliveries.map((item) => `<div class="delivery-item"><div class="delivery-name">${item.name}<small>${item.code}</small></div><div class="progress-wrap"><div class="progress-bar" style="width:${item.progress}%"></div></div><div class="delivery-percent">${item.progress}%</div><div class="delivery-date ${item.tone}">${item.due}</div></div>`).join("");
}

function pageHeading(title, subtitle, actions = true) {
  return `<div class="page-heading"><div><span class="eyebrow">工作空间 / ${viewMeta[currentView][0]}</span><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${actions ? `<button class="date-chip">◷　2026年11月26日　⌄</button><button class="button button-primary" id="newTaskButton"><span>＋</span> 新建任务</button>` : ""}</div></div>`;
}

function kpiCard(label, value, unit, note, symbol, style) {
  return `<article class="kpi-card"><div class="kpi-head">${label}<span class="kpi-icon ${style}">${symbol}</span></div><div class="kpi-value-row"><strong class="kpi-value">${value}</strong><span class="kpi-unit">${unit}</span></div><div class="kpi-foot">${note}</div></article>`;
}

function calendarMarkup() {
  const dates = ["26", "27", "28", "29", "30", "31", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "1", "2", "3", "4", "5", "6"];
  return `<div class="calendar-card"><div class="calendar-header"><button aria-label="上个月">‹</button><strong>2026年11月</strong><button aria-label="下个月">›</button></div><div class="calendar-days">${["一", "二", "三", "四", "五", "六", "日"].map((d) => `<span>${d}</span>`).join("")}</div><div class="calendar-dates">${dates.map((d, i) => `<span class="${i < 6 || i > 36 ? "muted-date" : ""} ${d === "26" && i === 31 ? "today-date" : ""} ${[7, 12, 19, 27, 31, 35].includes(i) ? "has-event" : ""}">${d}</span>`).join("")}</div><div class="today-agenda"><div class="agenda-heading"><strong>今天的安排</strong><span>2 项</span></div><div class="agenda-row"><span class="agenda-time">10:00</span><span class="agenda-marker"></span><span class="agenda-text">交付风险协调会<small>项目会议室 · 交付团队</small></span></div><div class="agenda-row"><span class="agenda-time">14:30</span><span class="agenda-marker"></span><span class="agenda-text">电控柜检验评审<small>质量中心 · 林晓敏</small></span></div></div></div>`;
}

function chartMarkup() {
  const planned = [52, 65, 61, 78, 72, 88];
  const actual = [45, 58, 72, 64, 83, 75];
  return `<div class="chart-area"><div class="chart-grid"><div class="grid-line"><span>100%</span></div><div class="grid-line"><span>75%</span></div><div class="grid-line"><span>50%</span></div><div class="grid-line"><span>25%</span></div></div><div class="chart-columns">${planned.map((n, i) => `<div class="chart-group"><span class="chart-bar" style="height:${n}%"></span><span class="chart-bar actual" style="height:${actual[i]}%"></span></div>`).join("")}</div><div class="chart-months"><span>6月</span><span>7月</span><span>8月</span><span>9月</span><span>10月</span><span>11月</span></div></div>`;
}

function dashboard() {
  return `${pageHeading("早上好，林晓敏 <span class=\"greeting-wave\">☀</span>", "今天有 8 项待办，其中 2 项需要优先处理。以下是工作进展概览。")}
    <div class="welcome-strip"><div class="welcome-copy"><span class="welcome-art">✦</span><div><strong>本周工作重点</strong><p>新能源电驱产线进入交付准备阶段，记得跟进 <b>3 项关键节点</b></p></div></div><span class="welcome-meta">周四 · 11月26日</span></div>
    <section class="kpi-grid" aria-label="业务概览">${kpiCard("我的待办", "08", "项", `<span class="trend-warn">2 项今日到期</span> · 较昨日 +2`, icon("inbox"), "icon-blue")}${kpiCard("进行中项目", "12", "个", `<span class="trend-up">3 个进度更新</span> · 本周`, icon("bolt"), "icon-green")}${kpiCard("准时交付率", "94.2", "%", `<span class="trend-up">↑ 2.4%</span> · 较上月`, icon("check"), "icon-amber")}${kpiCard("待处理质量问题", "05", "项", `<span class="trend-warn">2 项待复验</span> · 需关注`, icon("flag"), "icon-rose")}</section>
    <div class="dashboard-grid"><div class="stack">
      <section class="panel"><div class="panel-head"><div class="panel-title"><h2>交付进度</h2><small>重点交付项目</small></div><div class="panel-actions"><button class="select-lite">本月　⌄</button><button class="text-link" data-route="delivery">查看全部 →</button></div></div><div class="delivery-body">${deliveryItems()}</div></section>
      <section class="panel"><div class="panel-head"><div class="panel-title"><h2>待办任务</h2><small>你有 8 项待处理</small></div><div class="panel-actions"><button class="text-link" data-route="tasks">任务中心 →</button></div></div><div class="table-scroll"><table class="task-table"><thead><tr><th>任务</th><th>负责人</th><th>截止时间</th><th>优先级</th><th>状态</th></tr></thead><tbody>${taskRows()}</tbody></table></div></section>
      <div class="right-stack"><section class="panel chart-panel"><div class="panel-head"><div class="panel-title"><h2>项目交付趋势</h2><small>计划与实际进度</small></div><select class="select-lite" aria-label="趋势周期"><option>近 6 个月</option></select></div><div class="chart-legend"><span><i class="legend-dot" style="background:#dce4ff"></i>计划进度</span><span><i class="legend-dot" style="background:#5f78eb"></i>实际进度</span></div>${chartMarkup()}</section>
      <section class="panel"><div class="panel-head"><div class="panel-title"><h2>质量问题概览</h2><small>问题闭环跟踪</small></div><button class="text-link" data-route="quality">进入质量管理 →</button></div><div class="quality-summary"><div class="quality-stat alert"><strong>05</strong><span>待处理问题</span></div><div class="quality-stat"><strong>92%</strong><span>本月闭环率</span></div></div><div class="quality-foot"><span>处理中　3 项　·　待复验　2 项</span><span class="avatars"><span class="tiny-avatar">陈</span><span class="tiny-avatar">林</span><span class="tiny-avatar">王</span></span></div></section></div>
    </div><div class="stack"><section class="panel"><div class="panel-head"><div class="panel-title"><h2>日程安排</h2><small>个人日历</small></div><button class="text-link" data-route="calendar">查看日历 →</button></div>${calendarMarkup()}</section>
      <section class="panel"><div class="panel-head"><div class="panel-title"><h2>最近动态</h2><small>协作动态</small></div><button class="text-link" data-route="collaboration">更多 →</button></div><div class="activity-list"><div class="activity-row"><span class="activity-icon">✓</span><div class="activity-copy"><strong>陈工</strong> 更新了设备到货清单<small>精密装配线二期 · 任务 T-2376</small></div><span class="activity-time">10分钟前</span></div><div class="activity-row"><span class="activity-icon" style="background:#fff3e5;color:#d39031">◇</span><div class="activity-copy"><strong>王晓</strong> 提交了质量整改记录<small>Q-2026-109 · 智能仓储改造</small></div><span class="activity-time">32分钟前</span></div><div class="activity-row"><span class="activity-icon" style="background:#eaf8f3;color:#2d9a76">↗</span><div class="activity-copy"><strong>赵敏</strong> 更新项目里程碑进度<small>新能源电驱产线升级 · 78%</small></div><span class="activity-time">1小时前</span></div></div></section>
      <section class="panel"><div class="panel-head"><div class="panel-title"><h2>系统连接</h2><small>数据协同规划</small></div><span class="status-pill status-planned">规划中</span></div><div class="integration-detail"><div class="integration-row"><span>ERP 经营数据</span><span class="integration-status">待接入</span></div><div class="integration-row"><span>MES 生产数据</span><span class="integration-status">待接入</span></div></div><div class="panel-note">后续将按数据权威来源和业务流程分阶段接入</div></section>
    </div></div><p class="page-footnote">数据为演示内容 · 最后更新于今天 10:42</p>`;
}

function statusClass(value) {
  if (value.includes("已交付") || value.includes("完成")) return "done";
  if (value.includes("风险") || value.includes("逾期")) return "overdue";
  if (value.includes("整改") || value.includes("进行")) return "doing";
  return "waiting";
}

function genericTable(view) {
  const data = view.key === "tasks" ? tasks.map((task) => ({ columns: [task.id, task.title, task.project, task.owner, task.due, task.priority, task.state] })) : records[view.key] || [];
  const rows = data.map((row) => `<tr>${row.columns.map((value, i) => `<td>${i === row.columns.length - 1 ? `<span class="state-badge ${statusClass(value)}">${escapeHtml(value)}</span>${["tasks", "quality", "delivery"].includes(view.key) ? `<button class="row-action" data-row-action="${view.key}" data-row-id="${escapeHtml(row.columns[0])}">${view.key === "tasks" ? "更新状态" : view.key === "quality" ? "推进闭环" : "更新进度"}</button>` : ""}` : escapeHtml(value)}</td>`).join("")}</tr>`).join("");
  return `<section class="panel generic-panel"><div class="panel-head"><div class="panel-title"><h2>${viewMeta[currentView][1]}列表</h2><small>共 ${data.length} 项演示数据</small></div><button class="button button-quiet export-button">导出列表</button></div><div class="view-filters">${view.filters.map((filter, i) => `<button class="filter-chip ${i === 0 ? "selected" : ""}" data-filter="${i === 0 ? "all" : escapeHtml(filter)}">${escapeHtml(filter)}</button>`).join("")}<button class="filter-chip">负责人　⌄</button><button class="filter-chip">更多筛选 ＋</button></div><div class="table-scroll"><table class="generic-table"><thead><tr>${view.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div><div class="panel-note">显示全部 ${data.length} 项　·　演示数据会保存在当前浏览器</div></section>`;
}

function projectsView() {
  const projectCards = records.projects.map((project) => `<article class="project-card"><span class="view-kicker">${project.columns[0]} · 项目</span><h3>${project.columns[1]}</h3><p>当前阶段：${project.columns[2]}</p><div class="progress-wrap"><div class="progress-bar" style="width:${project.columns[3]}"></div></div><div class="project-meta"><span>整体进度</span><strong>${project.columns[3]}</strong></div><div class="project-footer"><small>计划节点 ${project.columns[4]}</small><span class="state-badge ${statusClass(project.columns[5])}">${project.columns[5]}</span></div></article>`).join("");
  return `<div class="project-grid">${projectCards}</div><section class="panel generic-panel"><div class="panel-head"><div class="panel-title"><h2>项目里程碑</h2><small>最近需要关注的节点</small></div><button class="text-link">查看项目计划 →</button></div><div class="activity-list"><div class="activity-row"><span class="activity-icon">1</span><div class="activity-copy"><strong>电控柜出厂检验</strong> · 新能源电驱产线升级<small>负责人 林晓敏 · 计划 11月27日</small></div><span class="state-badge waiting">待确认</span></div><div class="activity-row"><span class="activity-icon">2</span><div class="activity-copy"><strong>客户现场联调</strong> · 精密装配线二期<small>负责人 陈工 · 计划 12月02日</small></div><span class="state-badge doing">准备中</span></div></div></section>`;
}

function secondaryView() {
  const title = viewMeta[currentView][1];
  const intro = `<div class="view-kicker">✦　工作空间模块</div><p class="view-description">${viewMeta[currentView][2]}</p>`;
  if (genericViews[currentView]) return `${pageHeading(title, viewMeta[currentView][2])}${intro}${genericTable(genericViews[currentView])}<p class="page-footnote">数据为演示内容 · 交互原型</p>`;
  if (currentView === "projects") return `${pageHeading(title, viewMeta[currentView][2])}${intro}${projectsView()}`;
  if (currentView === "settings") return `${pageHeading(title, viewMeta[currentView][2], false)}${intro}<section class="panel"><div class="panel-head"><div class="panel-title"><h2>外部系统连接规划</h2><small>数据边界与接入状态</small></div><span class="status-pill status-planned">尚未接入</span></div><div class="integration-detail"><div class="integration-row"><span><strong>ERP 系统</strong><br/>订单、物料与库存等经营数据</span><span class="integration-status">待评估接口</span></div><div class="integration-row"><span><strong>MES 系统</strong><br/>生产工单、进度与质量相关数据</span><span class="integration-status">待评估接口</span></div><div class="integration-row"><span><strong>接入原则</strong><br/>明确权威来源、同步方向、业务主键和异常处理</span><span class="integration-status">方案规划中</span></div></div><div class="panel-note">具体系统厂商、接口能力和数据口径待工厂调研确认。</div></section>`;
  const helperContent = {
    calendar: `<section class="panel"><div class="panel-head"><div class="panel-title"><h2>本周日程</h2><small>2026年11月23日 — 11月29日</small></div><button class="button button-quiet helper-action" data-entry="日程">＋ 新建日程</button></div><div class="activity-list">${["周一 · 09:30　项目周例会", "周二 · 14:00　质量问题评审", "周四 · 10:00　交付风险协调会", "周四 · 14:30　电控柜检验评审", "周五 · 16:00　周计划回顾"].map((item, i) => `<div class="activity-row"><span class="activity-icon">${i + 1}</span><div class="activity-copy"><strong>${item}</strong><small>华东制造中心 · 相关人员已邀请</small></div><span class="activity-time">${i === 2 ? "今天" : "本周"}</span></div>`).join("")}</div></section>`,
    plans: `<section class="panel"><div class="panel-head"><div class="panel-title"><h2>本周工作计划</h2><small>11月23日 — 11月29日</small></div><button class="button button-quiet helper-action" data-entry="计划">＋ 新建计划</button></div><div class="activity-list"><div class="activity-row"><span class="activity-icon">✓</span><div class="activity-copy"><strong>完成新能源电驱产线交付准备</strong><small>已完成 3 / 4 项 · 剩余：出厂检验确认</small></div><span class="state-badge doing">进行中</span></div><div class="activity-row"><span class="activity-icon">2</span><div class="activity-copy"><strong>闭环本周质量整改问题</strong><small>已关闭 2 / 3 项 · 责任人：质量团队</small></div><span class="state-badge waiting">进行中</span></div><div class="activity-row"><span class="activity-icon">3</span><div class="activity-copy"><strong>完成项目周报与风险同步</strong><small>计划于 11月27日 完成</small></div><span class="state-badge waiting">待开始</span></div></div></section>`,
    records: `<section class="panel"><div class="panel-head"><div class="panel-title"><h2>最近工作记录</h2><small>本周更新</small></div><button class="button button-quiet helper-action" data-entry="记录">＋ 新建记录</button></div><div class="activity-list"><div class="activity-row"><span class="activity-icon">▤</span><div class="activity-copy"><strong>交付准备事项与客户时间确认</strong><small>今天 09:42 · 关联 新能源电驱产线升级</small></div></div><div class="activity-row"><span class="activity-icon">▤</span><div class="activity-copy"><strong>完成供应商到货信息核对</strong><small>昨天 16:20 · 关联 精密装配线二期</small></div></div></div></section>`,
    documents: `<section class="panel"><div class="panel-head"><div class="panel-title"><h2>常用资料</h2><small>按业务事项整理</small></div><button class="button button-quiet helper-action" data-entry="资料">＋ 添加资料</button></div><div class="activity-list"><div class="activity-row"><span class="activity-icon">▱</span><div class="activity-copy"><strong>设备出厂验收清单.xlsx</strong><small>新能源电驱产线升级 · 更新于今天</small></div><span class="activity-time">项目资料</span></div><div class="activity-row"><span class="activity-icon">▱</span><div class="activity-copy"><strong>质量整改记录模板.docx</strong><small>质量管理 · 更新于11月24日</small></div><span class="activity-time">常用模板</span></div><div class="activity-row"><span class="activity-icon">▱</span><div class="activity-copy"><strong>客户现场交付计划.pdf</strong><small>智能仓储改造 · 更新于11月22日</small></div><span class="activity-time">交付资料</span></div></div></section>`,
    collaboration: `<section class="panel"><div class="panel-head"><div class="panel-title"><h2>最近协作动态</h2><small>与业务事项关联</small></div><button class="button button-quiet helper-action" data-entry="评论">＋ 添加评论</button></div><div class="activity-list"><div class="activity-row"><span class="tiny-avatar">陈</span><div class="activity-copy"><strong>陈工</strong>：设备到货时间已和供应商确认，预计明天下午入厂。<small>精密装配线二期 · 任务 T-2376</small></div><span class="activity-time">10分钟前</span></div><div class="activity-row"><span class="tiny-avatar">王</span><div class="activity-copy"><strong>王晓</strong>：整改记录已上传，请质量同事安排复验。<small>Q-2026-109 · 智能仓储改造</small></div><span class="activity-time">32分钟前</span></div></div></section>`,
    tools: `<div class="project-grid"><article class="project-card"><span class="view-kicker">常用模板</span><h3>交付计划模板</h3><p>快速建立项目交付节点和责任分工</p><button class="text-link">打开模板 →</button></article><article class="project-card"><span class="view-kicker">常用模板</span><h3>质量整改记录</h3><p>记录问题原因、整改过程和复验结果</p><button class="text-link">打开模板 →</button></article><article class="project-card"><span class="view-kicker">报表工具</span><h3>项目周报</h3><p>汇总项目进度、交付状态和风险事项</p><button class="text-link">生成周报 →</button></article></div>`,
  };
  const entryKinds = { calendar: "日程", plans: "计划", records: "记录", documents: "资料", collaboration: "评论" };
  const kind = entryKinds[currentView];
  const userEntries = kind ? (savedState.entries || []).filter((entry) => entry.kind === kind) : [];
  const entryPanel = userEntries.length ? `<section class="panel generic-panel"><div class="panel-head"><div class="panel-title"><h2>本机保存的${kind}</h2><small>${userEntries.length} 条</small></div></div><div class="activity-list">${userEntries.map((entry) => `<div class="activity-row"><span class="activity-icon">＋</span><div class="activity-copy"><strong>${escapeHtml(entry.content)}</strong><small>${escapeHtml(entry.at)}</small></div></div>`).join("")}</div></section>` : "";
  return `${pageHeading(title, viewMeta[currentView][2])}${intro}${helperContent[currentView] || ""}${entryPanel}`;
}

function render() {
  const [label, title, subtitle] = viewMeta[currentView];
  document.getElementById("breadcrumbCurrent").textContent = label;
  document.getElementById("pageContent").innerHTML = currentView === "home" ? dashboard() : secondaryView();
  document.querySelectorAll(".nav-item[data-view]").forEach((item) => item.classList.toggle("active", item.dataset.view === currentView));
  document.title = `${label} · 织造云制造运营平台`;
  bindPageActions();
  void title;
  void subtitle;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2400);
}

function bindPageActions() {
  document.querySelectorAll("[data-route]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.route)));
  const createButton = document.getElementById("newTaskButton");
  if (createButton) createButton.addEventListener("click", () => document.getElementById("taskDialog").showModal());
  document.querySelectorAll(".filter-chip").forEach((chip) => chip.addEventListener("click", () => {
    chip.parentElement.querySelectorAll(".filter-chip").forEach((item) => item.classList.remove("selected"));
    chip.classList.add("selected");
    showToast(`已筛选：${chip.textContent.trim()}`);
  }));
  document.querySelectorAll(".export-button").forEach((button) => button.addEventListener("click", () => showToast("演示原型暂不导出文件")));
  document.querySelectorAll("[data-task-id]").forEach((row) => row.addEventListener("click", () => showToast(`打开任务 ${row.dataset.taskId}`)));
  document.querySelectorAll("[data-row-action]").forEach((button) => button.addEventListener("click", () => {
    if (button.dataset.rowAction === "tasks") {
      const task = tasks.find((item) => item.id === button.dataset.rowId);
      if (task) task.state = task.state === "待开始" ? "进行中" : task.state === "进行中" ? "已完成" : "待开始";
      savedState.tasks = tasks;
      showToast(`任务 ${button.dataset.rowId} 状态已更新`);
    } else if (button.dataset.rowAction === "quality") {
      const issue = records.quality.find((item) => item.columns[0] === button.dataset.rowId);
      if (issue) {
        const transitions = { "待处理": "整改中", "整改中": "待复验", "待复验": "已关闭", "已关闭": "待处理" };
        issue.columns[5] = transitions[issue.columns[5]] || "整改中";
        savedState.quality = records.quality;
        showToast(`质量问题 ${button.dataset.rowId} 已推进到${issue.columns[5]}`);
      }
    } else {
      const delivery = records.delivery.find((item) => item.columns[0] === button.dataset.rowId);
      if (delivery) {
        const progress = Math.min(100, Number.parseInt(delivery.columns[3], 10) + 10);
        delivery.columns[3] = `${progress}%`;
        delivery.columns[5] = progress === 100 ? "已交付" : progress >= 90 ? "关注风险" : "正常推进";
        savedState.delivery = records.delivery;
        showToast(`交付 ${button.dataset.rowId} 进度更新为 ${progress}%`);
      }
    }
    persist();
    render();
  }));
  document.querySelectorAll(".filter-chip[data-filter]").forEach((chip) => chip.addEventListener("click", () => {
    document.querySelectorAll(".filter-chip[data-filter]").forEach((item) => item.classList.toggle("selected", item === chip));
    const filter = chip.dataset.filter;
    const tableRows = document.querySelectorAll(".generic-table tbody tr");
    tableRows.forEach((row) => {
      const text = row.textContent;
      const normalized = filter === "我的任务" || filter === "我负责的" ? "林晓敏" : filter === "风险关注" ? "关注风险" : filter;
      row.hidden = filter !== "all" && !text.includes(normalized);
    });
  }));
  document.querySelectorAll(".helper-action").forEach((button) => button.addEventListener("click", () => openEntryDialog(button.dataset.entry)));
  document.querySelectorAll("[data-template]").forEach((button) => button.addEventListener("click", () => showToast(`已打开${button.dataset.template}模板`)));
}

function openEntryDialog(kind) {
  const labels = { 日程: "日程标题", 计划: "计划目标", 记录: "记录内容", 资料: "资料名称", 评论: "评论内容" };
  const label = labels[kind] || "内容";
  const content = prompt(`请输入${label}`);
  if (!content?.trim()) return;
  const entry = { kind, content: content.trim(), at: new Date().toLocaleString("zh-CN") };
  savedState.entries ||= [];
  savedState.entries.unshift(entry);
  persist();
  showToast(`${kind}已保存到本机演示数据`);
}

function navigate(view) {
  if (!viewMeta[view]) return;
  currentView = view;
  render();
  document.getElementById("sidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".nav-item[data-view], .integration-link").forEach((item) => item.addEventListener("click", () => navigate(item.dataset.view)));
document.getElementById("mobileMenu").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
document.querySelector(".notification-button").addEventListener("click", () => showToast("你有 3 条未读通知"));
document.querySelector(".help-button").addEventListener("click", () => showToast("帮助中心正在建设中"));
document.getElementById("globalSearch").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    const query = event.currentTarget.value.trim();
    if (query) showToast(`正在搜索“${query}”`);
    else showToast("请输入搜索内容");
  }
});
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.getElementById("globalSearch").focus();
  }
});
document.getElementById("taskForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const title = String(formData.get("title")).trim();
  if (!title) return;
  tasks.unshift({ id: `T-${2382 + tasks.length}`, title, project: String(formData.get("project")), owner: String(formData.get("owner")), due: String(formData.get("due")) || "待安排", priority: "中", state: "待开始" });
  savedState.tasks = tasks;
  persist();
  document.getElementById("taskDialog").close();
  event.currentTarget.reset();
  navigate("tasks");
  showToast("任务已创建（仅保存在本次演示中）");
});

render();
