# 制造业务工作台

采用现有 HTML/CSS/JavaScript 工作台界面、Java 21 / Spring Boot 3.5 和 PostgreSQL。Spring Boot 提供同源 REST API、身份与角色校验、组织范围、业务状态流转、审计、提醒和文档附件。业务数据通过 Flyway 迁移管理，附件存于独立数据卷。

## 本地构建和测试

需要 Java 21、Maven 3.9+。后端测试使用临时 H2 数据库，不需要运行 PostgreSQL：

```powershell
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

Compose 包含 Spring Boot 应用、PostgreSQL 17 和 ClamAV。附件扫描服务未就绪时，上传会被拒绝。数据库与附件分别保存在 `postgres-data` 和 `workbench-files` 卷中；上线前应配置卷备份并验证恢复。

当前 Docker Engine 服务停止，因此本次完成了 Java/H2 集成验证，但无法在本机执行 Compose 构建或 PostgreSQL 容器联调。

## 模块与权限

- 模块：任务、项目、交付、质量问题、日程、计划、工作记录、文档、协作评论、个人通知。
- 角色：系统管理员、管理者、协作人员、交付负责人、质量人员。
- 管理员可维护账号、角色、提醒规则并查看审计日志；业务接口依据角色和组织执行服务端校验。
- 任务、质量问题和交付状态由服务端验证；更新使用乐观锁版本号。
- 文档附件限制类型和 20 MB 大小，生产环境上传前进行 ClamAV 扫描；下载要求登录并校验组织和文档登记。
- 导出、登录、密码修改、账号权限变化及业务状态修改会写入审计。

## MES / ERP

当前设计材料未给出工厂系统产品、认证协议、接口、数据主键或字段映射。本版本保留只读集成边界和待评估状态，不伪造外部数据、不回写工厂系统。确定首个试点接口后再实现适配器。

## 配置参考

- `SPRING_DATASOURCE_URL` / `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD`
- `WORKBENCH_FILE_DIR`：附件目录
- `CLAMAV_HOST` / `CLAMAV_PORT` / `WORKBENCH_SCAN_REQUIRED`
- `COOKIE_SECURE`：HTTPS 部署时设为 `true`
- `DB_POOL_SIZE`：数据库连接池上限

REST 接口使用 `/api/v1` 版本路径；业务资源支持列表、创建、读取、更新和删除。完整请求/响应字段由各模块控制器和业务校验定义。
