# 制造业务工作台

采用原生 HTML/CSS/JavaScript 工作台界面、Java 21 / Spring Boot 3.5 和 PostgreSQL。前端不依赖构建工具或运行时框架；Spring Boot 直接托管静态资源并提供同源 REST API。后端负责身份与角色校验、组织范围、业务状态流转、审计、提醒和文档附件。业务数据通过 Flyway 迁移管理，生产环境附件存于独立数据卷。

## 当前实现

- 前端由 `index.html`、`app.js`、`navigation.js`、`styles.css` 和 `glass.css` 组成，使用原生 DOM API 与 `fetch`。
- 后端为模块化单体，采用 Spring Data JPA、Spring Security、Flyway 和 PostgreSQL 17；测试使用 H2 内存数据库。
- 业务事项按类型统一保存为 `work_items`，事项内容使用 JSONB；账号、登录会话、通知、设置和审计分别持久化。
- Docker Compose 定义应用、PostgreSQL 和 ClamAV 三个服务，应用仅绑定到本机 `127.0.0.1:3000`，由 HTTPS 反向代理对外提供访问。

## 本地构建和测试

需要 Node.js 20+、Java 21、Maven 3.9+。前端测试使用 Node 内置测试运行器，后端测试使用 H2，不需要启动 PostgreSQL：

```powershell
npm test
mvn test
```

运行完整服务需要 PostgreSQL。设置 `SPRING_DATASOURCE_URL`、`SPRING_DATASOURCE_USERNAME`、`SPRING_DATASOURCE_PASSWORD` 后启动：

```powershell
mvn -pl backend spring-boot:run
```

首次访问会引导创建首位系统管理员。其他账号由管理员在“系统设置”创建。默认本地 Cookie 不启用 Secure；生产部署必须在 HTTPS 反向代理后设置 `COOKIE_SECURE=true`。

## Docker Compose 部署

1. 将 `.env.example` 复制为 `.env`，设置强随机 `POSTGRES_PASSWORD`。
2. 配置企业 HTTPS 反向代理，外部请求转发到本机 `127.0.0.1:3000`。
3. 启动服务：

```powershell
docker compose up -d --build
```

Compose 包含 Spring Boot 应用、PostgreSQL 17 和 ClamAV。附件扫描服务未就绪时，上传会被拒绝。数据库与附件分别保存在 `postgres-data` 和 `workbench-files` 卷中；上线前应配置卷备份并验证恢复。部署主机需具备可用的 Docker Engine，并在上线前完成 Compose 构建、健康检查和 PostgreSQL/ClamAV 联调。

## 模块与权限

- 模块：任务、项目、交付、质量问题、日程、计划、工作记录、文档、协作评论、个人通知。
- 外部入口：GPU 压测监测、GPUQC、ERP 和 MES。GPU 入口当前直接跳转已配置的外部地址；ERP、MES 在访问地址确定前显示“尚未配置”，不生成模拟业务数据。
- 角色：系统管理员、管理者、协作人员、交付负责人、质量人员。
- 管理员可维护账号、角色、提醒规则并查看审计日志；业务接口依据角色和组织执行服务端校验。
- 任务、质量问题和交付状态由服务端验证；更新使用乐观锁版本号。
- 文档附件限制类型和 20 MB 大小，生产环境上传前进行 ClamAV 扫描；下载要求登录并校验组织和文档登记。
- 导出、登录、密码修改、账号权限变化及业务状态修改会写入审计。
- 本地账号密码使用 BCrypt(12) 保存；登录使用服务端维护的随机会话令牌，数据库仅保存 SHA-256 摘要。Cookie 采用 `HttpOnly`、`SameSite=Strict`，生产环境同时启用 `Secure`。

## MES / ERP

当前设计材料未给出工厂系统产品、认证协议、接口、数据主键或字段映射。本版本保留只读集成边界和待评估状态，不伪造外部数据、不回写工厂系统。ERP、MES 的菜单地址目前仍位于 `app.js` 的 `EXTERNAL_MODULES` 配置中；正式接入前应改为部署配置，并补充认证、网络访问、超时和审计策略。

## 配置参考

- `SPRING_DATASOURCE_URL` / `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD`
- `WORKBENCH_FILE_DIR`：附件目录
- `CLAMAV_HOST` / `CLAMAV_PORT` / `WORKBENCH_SCAN_REQUIRED`
- `COOKIE_SECURE`：HTTPS 部署时设为 `true`
- `DB_POOL_SIZE`：数据库连接池上限

REST 接口使用 `/api/v1` 版本路径；业务资源支持列表、创建、读取、更新和删除。完整请求/响应字段由各模块控制器和业务校验定义。
