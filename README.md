# 制造业务工作台

可部署的制造业务协同工作台，提供服务端 REST API、SQLite 持久化、服务端认证与权限控制、业务审计和附件管理。前端沿用现有工作台视觉，并通过同源 API 读写服务器数据。

原技术方案将 Vue、Spring Boot、PostgreSQL 列为建议栈；当前工作区没有 Java/Maven，且原仓库只有静态原型。本次交付采用 Node.js 22.13+、原生 `node:sqlite` 与现有前端实现可直接运行的单实例产品服务，未把该选择描述为 Spring/PostgreSQL 部署。REST API、模块数据边界和迁移决策留在服务端，后续可按企业运行环境迁移到目标栈。

## 运行环境

- Node.js 22.13 或更高版本（内置 `node:sqlite`，不需要 npm 依赖）。
- Docker Compose 用于容器部署；生产附件扫描使用 ClamAV 服务。

## 本地启动

```powershell
npm start
```

打开 `http://localhost:3000`。首次进入会要求创建首位管理员账号、密码及组织名称。业务库和附件默认保存在仓库下的 `data/` 目录；可通过 `WORKBENCH_DATA_DIR` 指定其他位置。首次管理员初始化只允许执行一次，之后只能通过管理员在“系统设置”创建账号。

```powershell
$env:WORKBENCH_DATA_DIR = 'D:\workbench-data'
$env:PORT = '3000'
npm start
```

本地开发运行时允许扩展名受限的附件上传，但不会进行病毒扫描。生产环境在未配置扫描服务时会拒绝附件上传。

## 容器部署

```powershell
docker compose up -d --build
```

服务只绑定到本机 `127.0.0.1:3000`。在前面配置企业 HTTPS 反向代理后再对员工开放访问。Compose 同时启动 ClamAV；附件在保存前扫描，单文件上限 20 MB。ClamAV 首次更新病毒库可能需要一些时间，扫描服务可用前附件上传会返回服务不可用。

数据库和附件保存在 `workbench-data` 命名卷。生产运维应定期备份该卷、测试恢复，并遵守企业的数据留存、TLS、日志和灾备要求。

## 账号、权限和数据边界

- 角色包括系统管理员、管理者、协作人员、交付负责人和质量人员。
- 用户、业务记录、文件下载和审计日志按工作空间组织隔离；管理角色可按模块读写，管理员可维护用户、角色和审计记录。
- 登录密码使用 scrypt 哈希；登录会话使用随机令牌、HttpOnly、SameSite Strict Cookie，生产模式启用 Secure Cookie。连续失败登录会限流。
- 任务、项目、交付、质量问题、日程、计划、记录、资料和评论通过 `/api/v1` 接口维护。关键变更保留审计记录，更新支持版本冲突检查。
- 管理员可配置到期提醒提前时间；任务、计划、交付与质量事项由服务端定时扫描并向负责人发送一次站内提醒。
- 资料支持按业务事项关联、附件版本链、组织授权下载和上传/下载审计。生产环境 Compose 必须使用 ClamAV，扫描服务不可用时会拒绝上传。
- 附件文件不直接公开，下载前检查登录身份、组织和资料登记记录。
- 工作台不写入 MES/ERP。现有方案未提供工厂系统产品、认证、接口和数据字典，因此连接状态明确显示待评估，接口适配需在业务确认后实现。

## 检查

```powershell
npm test
```

测试会在系统临时目录创建独立数据库和附件目录，启动真实 HTTP 服务并在结束时清理。

## REST 接口概要

- `GET /api/v1/health`：健康状态。
- `GET/POST /api/v1/setup`：读取初始化状态，创建首位管理员。
- `POST /api/v1/auth/login`、`POST /api/v1/auth/logout`、`GET /api/v1/auth/me`、`POST /api/v1/auth/password`：会话与账号安全。
- `GET/POST /api/v1/{tasks,projects,deliveries,quality,events,plans,records,documents,comments}`：业务事项列表和创建。
- `GET/PATCH/DELETE /api/v1/{module}/{id}`：业务事项读取、更新、删除。
- `POST /api/v1/files`、`GET /api/v1/files/{storageKey}`：受控附件上传和下载。
- `GET/PATCH /api/v1/notifications`：本人通知。
- `GET/POST/PATCH /api/v1/users` 和 `GET /api/v1/audit`：管理员用户与审计管理。
