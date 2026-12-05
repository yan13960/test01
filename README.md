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

## 整机自测脚本

`scripts/server_selftest.sh` 用 Git Bash 运行，一次完成环境健康检查、限时硬件压力测试和业务端到端验证，并在 `reports/` 生成 Markdown 报告与日志：

```bash
bash scripts/server_selftest.sh               # 全量，压力测试默认 10 秒
bash scripts/server_selftest.sh --duration 5  # 缩短压力时长（3~120 秒）
bash scripts/server_selftest.sh --quick       # 跳过压力测试，只做检查
bash scripts/server_selftest.sh --no-e2e      # 跳过 npm test
```

检查项包括：系统信息、CPU/内存/磁盘占用、显卡数量（交互输入或用 `--gpus N` 指定）、PostgreSQL/Redis/ClamAV 服务、5432/6379/3310/3000 端口、Docker 引擎与容器健康、外网连通性、`/api/v1/health` 和 `npm test`。压力测试为限时、非破坏性负载（CPU 最多 4 进程、内存不超过 1 GB、256 MB 临时磁盘文件），不会停止服务或写入业务数据。

### U 盘启动版

`usb/` 目录可整目录拷到 U 盘根目录：开机登录后自动运行 `start_selftest.bat`，提示输入显卡数量即开始全量测试，报告写到 U 盘 `reports/`。首次使用需在服务器上以登录用户身份运行一次 `install_autostart.bat`；无人值守还需开启 Windows 自动登录。详见 `usb/README.txt`。现代 Windows 不会自动执行 `autorun.inf`，因此实际触发点是「启动」文件夹快捷方式。

### Linux 服务器 U 盘版

`usb_linux/` 目录整目录拷到 U 盘根目录即可。仅在服务器上装一次触发机制（有图形界面就双击「一键安装.desktop」，无界面就执行 `sudo bash install.sh`；Linux 不允许 U 盘程序自执行，这一次无法由 U 盘自己完成），之后每次插 U 盘还会自动校验并自愈触发文件，**开机或热插拔 U 盘会自动弹出输入界面，只需输入显卡数量一个数字，停 1 秒即自动开始全量测试，跑完窗口自动关闭**——无需登录、无需桌面、无需敲任何命令，除了这个数字没有任何按键。若想连数字都不输，把 `gpu_count.txt` 改成实际显卡数（默认 0 表示开机询问）。输入界面自带 VT 切换：有 `openvt` 就开独立终端，没有则以 root 切到空闲 `/dev/ttyN`。报告写在 U 盘 `reports/`。需要检查的服务/端口/接口分别在 `services.txt`、`ports.txt`、`endpoints.txt` 中配置；详见 `usb_linux/README.txt`。显卡方面除数量校验外，还会读取型号/显存/驱动/CUDA/温度/功耗/PCIe、ECC、NVLink 与 Xid，并在有 `gpu_burn` 或 PyTorch(CUDA) 时做限时压测（`--no-gpu-stress` 可关闭）。若连那一次安装都不想做，可用 `usb_repair/usb-repair.img` 做成引导修复 U 盘：服务器从它启动一次即自动把触发器写入硬盘，详见 `usb_repair/README.txt`。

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
