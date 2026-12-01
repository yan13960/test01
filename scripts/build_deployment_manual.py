from __future__ import annotations

from pathlib import Path
import re

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
DOCX_PATH = ROOT / "docs" / "制造业务工作台启动部署手册.docx"
MD_PATH = ROOT / "docs" / "制造业务工作台启动部署手册.md"

FONT_CN = "Microsoft YaHei"
FONT_LATIN = "Aptos"
FONT_CODE = "Consolas"
BLACK = "000000"
NAVY = "1F4E79"
PALE_BLUE = "EDF3F8"
LIGHT_GRAY = "D9D9D9"
DARK = "222222"


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=90, start=110, bottom=90, end=110) -> None:
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for edge, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{edge}"))
        if node is None:
            node = OxmlElement(f"w:{edge}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_repeat_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def set_row_cant_split(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    tr_pr.append(cant_split)


def set_table_borders(table) -> None:
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        node = borders.find(qn(f"w:{edge}"))
        if node is None:
            node = OxmlElement(f"w:{edge}")
            borders.append(node)
        node.set(qn("w:val"), "single")
        node.set(qn("w:sz"), "4")
        node.set(qn("w:space"), "0")
        node.set(qn("w:color"), LIGHT_GRAY)


def set_run_font(run, name: str, size: float | None = None, bold: bool | None = None) -> None:
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), FONT_CN)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold


def add_inline_runs(paragraph, text: str) -> None:
    parts = re.split(r"(\*\*.*?\*\*|`.*?`)", text)
    for part in parts:
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            run = paragraph.add_run(part[2:-2])
            set_run_font(run, FONT_CN, 10.5, True)
        elif part.startswith("`") and part.endswith("`"):
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, FONT_CODE, 9.5)
            run.font.color.rgb = RGBColor(31, 78, 121)
        else:
            run = paragraph.add_run(part)
            set_run_font(run, FONT_CN, 10.5)


def add_page_field(paragraph) -> None:
    run = paragraph.add_run()
    fld_char1 = OxmlElement("w:fldChar")
    fld_char1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = " PAGE "
    fld_char2 = OxmlElement("w:fldChar")
    fld_char2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char1)
    run._r.append(instr_text)
    run._r.append(fld_char2)
    set_run_font(run, FONT_LATIN, 8.5)


class ManualBuilder:
    def __init__(self):
        self.doc = Document()
        self.md: list[str] = []
        self._setup_document()

    def _setup_document(self) -> None:
        section = self.doc.sections[0]
        section.page_width = Inches(8.5)
        section.page_height = Inches(11)
        section.top_margin = Inches(0.72)
        section.bottom_margin = Inches(0.68)
        section.left_margin = Inches(0.82)
        section.right_margin = Inches(0.82)
        section.header_distance = Inches(0.3)
        section.footer_distance = Inches(0.3)

        styles = self.doc.styles
        normal = styles["Normal"]
        normal.font.name = FONT_LATIN
        normal._element.rPr.rFonts.set(qn("w:eastAsia"), FONT_CN)
        normal.font.size = Pt(10.5)
        normal.font.color.rgb = RGBColor.from_string(DARK)
        normal.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
        normal.paragraph_format.line_spacing = 1.28
        normal.paragraph_format.space_after = Pt(6)

        for style_name, size, before, after in (
            ("Title", 26, 0, 14),
            ("Heading 1", 18, 16, 8),
            ("Heading 2", 13.5, 12, 5),
            ("Heading 3", 11.5, 9, 4),
        ):
            style = styles[style_name]
            style.font.name = FONT_CN
            style._element.rPr.rFonts.set(qn("w:eastAsia"), FONT_CN)
            style.font.size = Pt(size)
            style.font.bold = True
            style.font.color.rgb = RGBColor(0, 0, 0)
            style.paragraph_format.space_before = Pt(before)
            style.paragraph_format.space_after = Pt(after)
            style.paragraph_format.keep_with_next = True
            style.paragraph_format.line_spacing = 1.12

        title = styles["Title"]
        title_ppr = title.element.get_or_add_pPr()
        title_border = title_ppr.find(qn("w:pBdr"))
        if title_border is not None:
            title_ppr.remove(title_border)
        title.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
        title.paragraph_format.space_before = Pt(0)
        title.paragraph_format.space_after = Pt(12)

        footer = section.footer.paragraphs[0]
        footer.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        run = footer.add_run("制造业务工作台启动部署手册  |  v1.0  |  ")
        set_run_font(run, FONT_CN, 8.5)
        run.font.color.rgb = RGBColor(89, 89, 89)
        add_page_field(footer)

        self.doc.core_properties.title = "制造业务工作台启动部署手册"
        self.doc.core_properties.subject = "启动、部署、验证、备份与升级"
        self.doc.core_properties.author = "部署文档"
        self.doc.core_properties.keywords = "制造业务工作台, Spring Boot, PostgreSQL, Docker Compose"

    def title(self, text: str) -> None:
        paragraph = self.doc.add_paragraph(style="Title")
        run = paragraph.add_run(text)
        set_run_font(run, FONT_CN, 26, True)
        run.font.color.rgb = RGBColor(0, 0, 0)
        self.md.extend([f"# {text}", ""])

    def subtitle(self, text: str) -> None:
        paragraph = self.doc.add_paragraph()
        paragraph.paragraph_format.space_after = Pt(20)
        run = paragraph.add_run(text)
        set_run_font(run, FONT_CN, 14)
        run.font.color.rgb = RGBColor(0, 0, 0)
        self.md.extend([text, ""])

    def h1(self, text: str) -> None:
        paragraph = self.doc.add_paragraph(style="Heading 1")
        run = paragraph.add_run(text)
        set_run_font(run, FONT_CN, 18, True)
        run.font.color.rgb = RGBColor(0, 0, 0)
        self.md.extend([f"## {text}", ""])

    def h2(self, text: str) -> None:
        paragraph = self.doc.add_paragraph(style="Heading 2")
        run = paragraph.add_run(text)
        set_run_font(run, FONT_CN, 13.5, True)
        run.font.color.rgb = RGBColor(0, 0, 0)
        self.md.extend([f"### {text}", ""])

    def h3(self, text: str) -> None:
        paragraph = self.doc.add_paragraph(style="Heading 3")
        run = paragraph.add_run(text)
        set_run_font(run, FONT_CN, 11.5, True)
        run.font.color.rgb = RGBColor(0, 0, 0)
        self.md.extend([f"#### {text}", ""])

    def p(self, text: str, keep_with_next: bool = False) -> None:
        paragraph = self.doc.add_paragraph()
        paragraph.paragraph_format.keep_with_next = keep_with_next
        add_inline_runs(paragraph, text)
        self.md.extend([text, ""])

    def note(self, lead: str, text: str) -> None:
        self.p(f"**{lead}** {text}")

    def bullets(self, items: list[str]) -> None:
        for item in items:
            paragraph = self.doc.add_paragraph()
            paragraph.paragraph_format.left_indent = Inches(0.24)
            paragraph.paragraph_format.first_line_indent = Inches(-0.16)
            paragraph.paragraph_format.space_after = Pt(3)
            run = paragraph.add_run("• ")
            set_run_font(run, FONT_CN, 10.5)
            add_inline_runs(paragraph, item)
            self.md.append(f"- {item}")
        self.md.append("")

    def steps(self, items: list[str]) -> None:
        for index, item in enumerate(items, start=1):
            paragraph = self.doc.add_paragraph()
            paragraph.paragraph_format.left_indent = Inches(0.28)
            paragraph.paragraph_format.first_line_indent = Inches(-0.23)
            paragraph.paragraph_format.space_after = Pt(4)
            run = paragraph.add_run(f"{index}. ")
            set_run_font(run, FONT_CN, 10.5, True)
            add_inline_runs(paragraph, item)
            self.md.append(f"{index}. {item}")
        self.md.append("")

    def code(self, lines: list[str]) -> None:
        paragraph = self.doc.add_paragraph()
        paragraph.paragraph_format.left_indent = Inches(0.12)
        paragraph.paragraph_format.right_indent = Inches(0.08)
        paragraph.paragraph_format.space_before = Pt(3)
        paragraph.paragraph_format.space_after = Pt(8)
        paragraph.paragraph_format.line_spacing = 1.08
        paragraph.paragraph_format.keep_together = True
        p_pr = paragraph._p.get_or_add_pPr()
        shd = OxmlElement("w:shd")
        shd.set(qn("w:fill"), "F4F6F8")
        p_pr.append(shd)
        for index, line in enumerate(lines):
            if index:
                paragraph.add_run().add_break()
            run = paragraph.add_run(line)
            set_run_font(run, FONT_CODE, 8.8)
            run.font.color.rgb = RGBColor(32, 43, 56)
        self.md.extend(["```powershell", *lines, "```", ""])

    def table(
        self,
        headers: list[str],
        rows: list[list[str]],
        widths: list[float] | None = None,
        font_size: float = 9.2,
        keep_together: bool = False,
    ) -> None:
        table = self.doc.add_table(rows=1, cols=len(headers))
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        set_table_borders(table)
        header = table.rows[0]
        set_repeat_table_header(header)
        set_row_cant_split(header)
        for index, text in enumerate(headers):
            cell = header.cells[index]
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_shading(cell, NAVY)
            set_cell_margins(cell)
            paragraph = cell.paragraphs[0]
            paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT if index == 0 else WD_ALIGN_PARAGRAPH.CENTER
            paragraph.paragraph_format.space_after = Pt(0)
            if keep_together:
                paragraph.paragraph_format.keep_with_next = True
            run = paragraph.add_run(text)
            set_run_font(run, FONT_CN, font_size, True)
            run.font.color.rgb = RGBColor(255, 255, 255)
            if widths:
                cell.width = Inches(widths[index])
        for row_index, values in enumerate(rows):
            row = table.add_row()
            set_row_cant_split(row)
            for col_index, text in enumerate(values):
                cell = row.cells[col_index]
                cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
                set_cell_margins(cell)
                if row_index % 2 == 1:
                    set_cell_shading(cell, PALE_BLUE)
                paragraph = cell.paragraphs[0]
                paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
                paragraph.paragraph_format.space_after = Pt(0)
                paragraph.paragraph_format.line_spacing = 1.18
                if keep_together and row_index < len(rows) - 1:
                    paragraph.paragraph_format.keep_with_next = True
                add_inline_runs(paragraph, text)
                for run in paragraph.runs:
                    run.font.size = Pt(font_size)
                if widths:
                    cell.width = Inches(widths[col_index])
        self.doc.add_paragraph().paragraph_format.space_after = Pt(2)
        self.md.append("| " + " | ".join(headers) + " |")
        self.md.append("| " + " | ".join("---" for _ in headers) + " |")
        for row in rows:
            self.md.append("| " + " | ".join(value.replace("\n", "<br>") for value in row) + " |")
        self.md.append("")

    def page_break(self) -> None:
        self.doc.add_page_break()
        self.md.extend(["<div style=\"page-break-after: always;\"></div>", ""])

    def save(self) -> None:
        DOCX_PATH.parent.mkdir(parents=True, exist_ok=True)
        self.doc.save(DOCX_PATH)
        MD_PATH.write_text("\n".join(self.md).rstrip() + "\n", encoding="utf-8")


def build() -> None:
    m = ManualBuilder()

    m.title("制造业务工作台启动部署手册")
    m.subtitle("面向运维与项目交付人员的启动、验证、备份和升级指南")
    m.table(
        ["文档信息", "内容"],
        [
            ["文档版本", "1.0"],
            ["应用版本", "1.0.0"],
            ["发布日期", "2026-12-01"],
            ["适用环境", "Windows、Linux、Docker Compose、本地 Java 运行环境"],
            ["维护对象", "制造业务工作台应用、PostgreSQL 数据库、ClamAV 与附件卷"],
        ],
        widths=[1.45, 5.0],
        font_size=9.6,
    )
    m.p("本手册用于完成制造业务工作台的首次部署、日常启停、上线验证、备份恢复和版本升级。运维人员应优先采用 Docker Compose 部署；开发和联调人员可以在本机直接运行 Spring Boot。")
    m.p("生产部署必须通过 HTTPS 反向代理访问。应用容器只监听本机回环地址，PostgreSQL 和 ClamAV 仅在 Compose 内网中提供服务。")
    m.page_break()

    m.h1("1 手册使用说明")
    m.p("本手册以完成一次可验收的上线为目标。每个部署阶段都包含操作步骤和验证条件，按顺序执行即可形成可追踪的部署记录。")
    m.bullets(
        [
            "首次部署人员：从第 2 章开始，完成运行环境、配置、启动和首次管理员初始化。",
            "日常运维人员：使用第 5 章执行启停、状态检查和日志查看。",
            "升级或恢复人员：先完成第 6 章备份，再执行第 7 章升级或回滚流程。",
        ]
    )
    m.note("边界说明：", "本版本没有启用 MES、ERP 数据同步，也没有部署 Redis 或消息队列。GPU 看板和 GPUQC 是外部系统入口，其地址当前维护在 `app.js` 中。")

    m.h1("2 系统组成与访问方式")
    m.h2("2.1 系统组成")
    m.table(
        ["组件", "部署方式", "职责", "默认访问"],
        [
            ["workbench", "Spring Boot 容器", "托管前端、认证、业务 API、审计、通知和附件接口", "宿主 127.0.0.1:3000"],
            ["postgres", "PostgreSQL 17 容器", "账号、会话、业务事项、通知、设置和审计数据", "仅 Compose 内网 5432"],
            ["clamav", "ClamAV 容器", "附件病毒扫描", "仅 Compose 内网 3310"],
            ["workbench-files", "Docker 命名卷", "保存附件文件本体", "挂载到 /app/data"],
        ],
        widths=[1.12, 1.45, 3.0, 1.18],
    )

    m.h2("2.2 两种启动方式")
    m.table(
        ["方式", "适用场景", "默认端口", "说明"],
        [
            ["Docker Compose", "测试环境、正式部署", "3000", "推荐方式，一次启动应用、数据库和 ClamAV。"],
            ["本地 Java + PostgreSQL", "开发、联调、排障", "3000 或 3001", "需要自行提供 PostgreSQL；ClamAV 可按开发需要关闭扫描。"],
        ],
        widths=[1.35, 1.75, 0.85, 2.8],
        keep_together=True,
    )

    m.h2("2.3 部署前确认")
    m.bullets(
        [
            "已取得企业批准的部署目录、域名和 HTTPS 证书。",
            "服务器能够拉取 `postgres:17-alpine`、`clamav/clamav:stable` 和 Java Maven 构建镜像。",
            "本机 3000 端口未被其他程序占用，部署目录具备至少 10 GB 可用空间。",
            "数据库和附件已有备份策略，备份文件不会存放在应用容器内部。",
        ]
    )

    m.h1("3 Docker Compose 部署")
    m.h2("3.1 准备配置")
    m.p("进入项目根目录，复制环境模板并设置数据库密码。密码应使用足够长的随机字符串，且不得提交到 Git。")
    m.code(
        [
            "Set-Location D:\\Dev\\自动化测试",
            "Copy-Item .env.example .env",
            "notepad .env",
            "docker compose config --quiet",
        ]
    )
    m.table(
        ["变量", "作用", "部署要求"],
        [
            ["POSTGRES_USER", "PostgreSQL 用户名", "默认 workbench；修改后需与现有数据卷保持一致。"],
            ["POSTGRES_PASSWORD", "PostgreSQL 密码", "必须替换模板值，只保存在受控的 .env 或密钥系统中。"],
            ["COOKIE_SECURE", "会话 Cookie 的 Secure 标志", "Docker Compose 已设为 true，必须通过 HTTPS 访问。"],
            ["WORKBENCH_FILE_DIR", "附件目录", "容器内为 /app/data/uploads，已挂载到命名卷。"],
            ["WORKBENCH_SCAN_REQUIRED", "是否强制病毒扫描", "生产环境保持 true；ClamAV 未就绪时上传会被拒绝。"],
            ["CLAMAV_HOST / CLAMAV_PORT", "扫描服务地址", "Compose 内分别为 clamav 和 3310。"],
        ],
        widths=[1.55, 1.7, 3.2],
    )
    m.note("现有数据卷注意：", "PostgreSQL 密码只在首次初始化空数据卷时生效。已有数据卷不能通过修改 `.env` 直接更换数据库密码，应先按数据库变更流程处理。")

    m.h2("3.2 构建并启动")
    m.p("先在发布前执行前端和后端测试，再构建容器。数据库迁移由 Flyway 在应用启动时自动执行。")
    m.code(
        [
            "npm test",
            "mvn test",
            "docker compose up -d --build",
            "docker compose ps",
        ]
    )
    m.p("三个服务应显示为运行状态。`workbench`、`postgres` 和 `clamav` 的健康状态为 healthy 后，再进入页面验证。ClamAV 首次下载病毒库可能需要较长时间。")

    m.h2("3.3 启动后验证")
    m.table(
        ["检查项", "执行方式", "通过条件"],
        [
            ["应用首页", "访问 http://127.0.0.1:3000/", "返回 200，页面脚本和样式正常加载。"],
            ["业务健康接口", "访问 /api/v1/health", "返回 `{\"status\":\"ok\"}`。"],
            ["Actuator 健康接口", "访问 /actuator/health", "返回 `{\"status\":\"UP\"}`。"],
            ["容器状态", "docker compose ps", "三个服务处于运行状态，健康检查通过。"],
            ["静态脚本", "访问 /navigation.js", "返回 200；若返回 404，说明镜像不是当前构建。"],
        ],
        widths=[1.35, 2.3, 2.8],
    )
    m.code(
        [
            "Invoke-RestMethod http://127.0.0.1:3000/api/v1/health",
            "Invoke-WebRequest http://127.0.0.1:3000/actuator/health",
            "Invoke-WebRequest http://127.0.0.1:3000/navigation.js",
        ]
    )

    m.h2("3.4 配置 HTTPS 反向代理")
    m.p("生产环境只允许反向代理访问应用端口。以下 Nginx 配置需要按企业域名、证书路径和代理策略调整。")
    m.code(
        [
            "server {",
            "    listen 443 ssl http2;",
            "    server_name workbench.example.com;",
            "    ssl_certificate     /etc/nginx/certs/workbench.crt;",
            "    ssl_certificate_key /etc/nginx/certs/workbench.key;",
            "    client_max_body_size 22m;",
            "    location / {",
            "        proxy_pass http://127.0.0.1:3000;",
            "        proxy_http_version 1.1;",
            "        proxy_set_header Host $host;",
            "        proxy_set_header X-Forwarded-Proto https;",
            "        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;",
            "        proxy_set_header X-Forwarded-Host $host;",
            "    }",
            "}",
        ]
    )
    m.note("安全要求：", "不要把 127.0.0.1:3000 改成 0.0.0.0:3000 直接对局域网开放。生产环境禁止使用 HTTP 访问，否则 Secure Cookie 无法正常工作。")

    m.h2("3.5 首次管理员初始化")
    m.steps(
        [
            "通过正式 HTTPS 地址打开工作台。",
            "首次访问时页面会进入初始化界面，填写管理员账号、姓名、组织名称和至少 12 位密码。",
            "提交后系统创建首位系统管理员并写入审计记录。",
            "登录后进入“系统设置”，按岗位创建其他账号并分配角色。",
        ]
    )
    m.p("初始化只允许在账号表为空时执行。若页面提示管理员已初始化，应使用现有管理员登录，不要直接修改数据库中的账号表。")

    m.h1("4 本地开发与联调启动")
    m.h2("4.1 前置条件")
    m.p("本地方式需要 Node.js 20+、Java 21、Maven 3.9+ 和可连接的 PostgreSQL 17。前端没有独立构建服务，Spring Boot 会直接托管静态文件。")
    m.code(["npm test", "mvn package"])

    m.h2("4.2 配置本地数据库")
    m.p("如果 PostgreSQL 已经创建 `workbench` 数据库，可直接设置以下环境变量。生产密码不得复用为本地测试密码。")
    m.code(
        [
            "$env:SPRING_DATASOURCE_URL=\"jdbc:postgresql://localhost:5432/workbench\"",
            "$env:SPRING_DATASOURCE_USERNAME=\"workbench\"",
            "$env:SPRING_DATASOURCE_PASSWORD=\"replace-with-local-password\"",
            "$env:COOKIE_SECURE=\"false\"",
            "$env:WORKBENCH_SCAN_REQUIRED=\"false\"",
            "$env:PORT=\"3001\"",
            "java -jar .\\backend\\target\\workbench-api-1.0.0.jar",
        ]
    )
    m.note("开发开关：", "`WORKBENCH_SCAN_REQUIRED=false` 只用于没有 ClamAV 的本地环境。生产部署必须开启附件扫描。")

    m.h2("4.3 使用 Maven 启动")
    m.code(
        [
            "mvn -pl backend spring-boot:run \"-Dspring-boot.run.arguments=--server.port=3001\"",
        ]
    )
    m.p("如果 3000 已被 Docker 版占用，本地实例应使用 3001。启动完成后访问 http://127.0.0.1:3001/。")

    m.h1("5 启停、状态和日志")
    m.table(
        ["操作", "命令", "数据影响"],
        [
            ["启动或更新配置", "docker compose up -d", "保留命名卷中的数据。"],
            ["停止服务", "docker compose stop", "停止容器，保留容器和命名卷。"],
            ["重新启动", "docker compose restart", "重启现有容器，不重新构建镜像。"],
            ["查看应用日志", "docker compose logs -f --tail=200 workbench", "只读取日志。"],
            ["查看全部日志", "docker compose logs --tail=200 postgres clamav workbench", "只读取日志。"],
        ],
        widths=[1.35, 3.35, 1.75],
    )
    m.note("禁止操作：", "升级或普通停机时不要使用 `docker compose down -v`。该参数会删除 PostgreSQL 和附件命名卷，导致业务数据丢失。")

    m.h1("6 备份与恢复")
    m.h2("6.1 备份对象")
    m.table(
        ["对象", "内容", "建议频率"],
        [
            ["PostgreSQL", "账号、会话、业务事项、通知、设置和审计", "每日一次，升级前立即执行。"],
            ["workbench-files", "文档附件文件本体", "每日一次，与数据库备份使用同一时间点。"],
            [".env 与部署配置", "数据库用户名、密码和部署参数", "配置变更后执行，保存在受控密钥或配置管理系统。"],
        ],
        widths=[1.5, 3.75, 1.2],
    )

    m.h2("6.2 创建备份")
    m.p("以下命令在项目根目录执行，备份文件写入本机 `backups` 目录。数据库和附件应使用同一个时间戳。")
    m.code(
        [
            "New-Item -ItemType Directory -Force .\\backups | Out-Null",
            "$stamp = Get-Date -Format \"yyyyMMdd-HHmmss\"",
            "docker compose exec -T postgres pg_dump -U workbench -d workbench -Fc -f /tmp/workbench.dump",
            "docker compose cp postgres:/tmp/workbench.dump \".\\backups\\workbench-$stamp.dump\"",
            "docker compose exec -T postgres rm -f /tmp/workbench.dump",
            "$hostBackup = \"${PWD}\\backups\"",
            "docker run --rm `",
            "  -v workbench_workbench-files:/source:ro `",
            "  -v \"${hostBackup}:/backup\" `",
            "  alpine sh -c \"tar czf /backup/workbench-files-$stamp.tgz -C /source .\"",
            "Get-ChildItem .\\backups | Sort-Object LastWriteTime -Descending | Select-Object -First 2",
        ]
    )
    m.p("定期从备份文件恢复到隔离环境，确认数据库可以启动、附件可以下载，不能只检查文件是否存在。")

    m.h2("6.3 恢复备份")
    m.p("恢复会覆盖现有数据库和附件，只能在维护窗口内执行，并获得业务负责人批准。执行前应再次创建当前状态的备份。", keep_with_next=True)
    m.code(
        [
            "docker compose stop workbench",
            "docker compose cp \".\\backups\\workbench-YYYYMMDD-HHMMSS.dump\" postgres:/tmp/workbench.dump",
            "docker compose exec -T postgres pg_restore -U workbench -d workbench --clean --if-exists --no-owner --no-privileges /tmp/workbench.dump",
            "$hostBackup = \"${PWD}\\backups\"",
            "docker run --rm `",
            "  -v workbench_workbench-files:/target `",
            "  -v \"${hostBackup}:/backup:ro\" `",
            "  alpine sh -c \"rm -rf /target/* && tar xzf /backup/workbench-files-YYYYMMDD-HHMMSS.tgz -C /target\"",
            "docker compose start workbench",
            "Invoke-RestMethod http://127.0.0.1:3000/api/v1/health",
        ]
    )
    m.p("恢复后至少验证管理员登录、业务列表、附件下载和一条业务编辑操作。验证完成后再通知用户恢复访问。")

    m.h1("7 升级与回滚")
    m.h2("7.1 标准升级流程")
    m.steps(
        [
            "确认目标版本、发布说明和数据库迁移内容。",
            "完成数据库与附件备份，并记录备份文件名。",
            "切换到批准的发布版本，执行 `npm test` 和 `mvn test`。",
            "执行 `docker compose build --pull workbench` 构建新镜像。",
            "执行 `docker compose up -d --no-deps workbench` 替换应用容器。",
            "检查容器健康状态、首页、登录、业务列表和附件下载。",
        ]
    )
    m.code(
        [
            "docker compose build --pull workbench",
            "docker compose up -d --no-deps workbench",
            "docker compose ps",
            "docker compose logs --tail=200 workbench",
        ]
    )
    m.note("数据库迁移：", "Flyway 会在应用启动时执行尚未应用的迁移。升级前没有有效备份时，不应启动新版本。")

    m.h2("7.2 回滚原则")
    m.p("先判断新版本是否执行了不可逆数据库迁移。如果应用代码可以回滚且数据库结构兼容，切回上一发布版本并重新构建应用镜像；如果数据库迁移不兼容，必须按已批准的数据库恢复流程回到升级前的备份。")
    m.p("回滚后重新验证健康接口、管理员登录、业务列表和附件下载。回滚记录应包含失败版本、原因、恢复点和最终运行版本。")

    m.h1("8 常见故障处理")
    m.table(
        ["现象", "优先检查", "处理方式"],
        [
            ["3000 端口被占用", "`Get-NetTCPConnection -LocalPort 3000`", "停止冲突进程，或临时改用 3001 验证；生产端口应保持固定。"],
            ["页面能打开但样式或脚本异常", "`/navigation.js` 是否 200，浏览器缓存是否过期", "执行 `docker compose up -d --build --force-recreate workbench` 后强制刷新页面。"],
            ["数据库认证失败", ".env 密码与现有数据卷是否一致", "恢复原密码，或按数据库运维流程重置密码；不要删除数据卷。"],
            ["工作台不健康", "`docker compose logs --tail=200 workbench`", "根据日志检查数据库连接、Flyway 迁移和端口监听。"],
            ["附件上传被拒绝", "ClamAV 健康状态和文件大小", "等待病毒库更新完成，确认文件不超过 20 MB，必要时检查扫描日志。"],
            ["HTTP 下登录状态异常", "COOKIE_SECURE 是否为 true", "使用 HTTPS 访问；仅本地开发可显式设置为 false。"],
            ["反向代理后重定向或鉴权异常", "X-Forwarded-Proto 和 Host 请求头", "补齐代理头，并确认代理回源到 127.0.0.1:3000。"],
            ["磁盘空间持续下降", "数据库、附件卷、容器日志", "按保留策略清理日志并核对附件增长；不要直接删除数据库文件。"],
        ],
        widths=[1.55, 2.05, 2.9],
        font_size=8.9,
        keep_together=True,
    )

    m.h1("9 安全检查与上线验收")
    m.h2("9.1 安全控制")
    m.bullets(
        [
            "生产环境只通过 HTTPS 访问，应用端口仅绑定 127.0.0.1。",
            "数据库密码使用随机值，`.env` 不提交到版本库，按企业要求限制读取权限。",
            "首位管理员完成后立即创建个人账号，保留管理员账号用于管理，不共享日常登录。",
            "升级前完成数据库与附件备份，定期验证恢复流程。",
            "保持 ClamAV 扫描启用；不要为了上传成功而长期关闭扫描。",
        ]
    )

    m.h2("9.2 上线验收清单")
    m.table(
        ["序号", "验收项", "通过标准", "结果"],
        [
            ["1", "Docker 服务", "workbench、postgres、clamav 均为 healthy。", "□ 通过"],
            ["2", "健康接口", "/api/v1/health 返回 ok，/actuator/health 返回 UP。", "□ 通过"],
            ["3", "HTTPS 访问", "正式域名可打开，证书有效，无混合内容错误。", "□ 通过"],
            ["4", "首次初始化", "首位管理员创建成功，密码不少于 12 位。", "□ 通过"],
            ["5", "角色权限", "至少创建一个非管理员账号，并验证权限范围。", "□ 通过"],
            ["6", "业务操作", "任务创建、编辑、状态流转和查询正常。", "□ 通过"],
            ["7", "附件流程", "上传、扫描、下载和文档登记正常。", "□ 通过"],
            ["8", "备份恢复", "数据库与附件备份文件可读取，恢复演练通过。", "□ 通过"],
        ],
        widths=[0.55, 1.45, 3.8, 0.75],
        font_size=9.0,
        keep_together=True,
    )

    m.h1("附录 A 命令速查")
    m.table(
        ["目的", "命令"],
        [
            ["前端测试", "npm test"],
            ["后端测试", "mvn test"],
            ["构建并启动", "docker compose up -d --build"],
            ["查看服务状态", "docker compose ps"],
            ["跟踪应用日志", "docker compose logs -f --tail=200 workbench"],
            ["健康检查", "Invoke-RestMethod http://127.0.0.1:3000/api/v1/health"],
            ["停止服务", "docker compose stop"],
            ["重新启动", "docker compose restart"],
        ],
        widths=[1.65, 4.75],
        keep_together=True,
    )

    m.h1("附录 B 上线记录")
    m.table(
        ["记录项", "填写内容"],
        [
            ["部署日期与时间", ""],
            ["部署环境与域名", ""],
            ["应用版本", ""],
            ["数据库备份文件", ""],
            ["附件备份文件", ""],
            ["执行人", ""],
            ["复核人", ""],
            ["遗留问题与处理结果", ""],
        ],
        widths=[2.0, 4.4],
        keep_together=True,
    )
    m.p("部署完成后，将本页与健康检查结果、测试日志和备份清单一起归档，作为本次发布的运行记录。")

    m.save()
    print(DOCX_PATH)
    print(MD_PATH)


if __name__ == "__main__":
    build()
