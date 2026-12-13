# 更新日志 / Changelog

## 1.3.2 · 2026-12-13

- 修复阅读模式和分屏预览无法使用鼠标滚轮的问题，正文和大纲可独立滚动。
- 修复本地链接校验：正确处理 `file://`、查询参数后的章节锚点，以及文件系统根目录下文档的相对路径。

- 桌面版合并工具栏和视图切换，简化标签与起始页。大纲可筛选、折叠和跟随正文；状态栏显示字数、预计阅读时间和源码光标位置。
- 支持独立设置中西文字体和源码字体，增加纯白、石墨黑与夜读松林主题。文内查找支持跳转和转到源码替换，分屏支持双向同步滚动，最近 50 份本地文档可恢复各视图的阅读位置。
- 源码和阅读高亮按空白行分段，连续列表和表格整段标记，空白行不高亮。支持跟随滚动、鼠标悬停、点击固定或关闭，可调位置、颜色、浓度和侧边线。打印和导出不带阅读标记。
- 修复 Windows 便携版在 WebView2 用户目录不可写时无法显示主窗口的问题。优先使用原目录，再尝试用户临时目录、程序旁的 `.md-view`。所有目录不可用时显示启动错误。

- 项目迁移至 MIT 许可证，同步应用、官网、npm/Cargo 元数据和打包配置；继续不接受 PR，补充反馈与安全报告说明。
- Lite、Plus 状态栏、设置的“关于”和网页版导航常驻 MIT 入口，支持离线查看版权和许可全文。
- 本地链接和锚点不再生成指向 WebView 的占位网址。预览支持键盘跳转；可视化编辑时用 Ctrl / Cmd 加单击或中键打开链接，普通单击仍用于编辑。导出 HTML 时恢复相对链接和锚点。
- 更新 DOMPurify、KaTeX、Vite、Vitest 等依赖，改用 Vite 内置压缩器，避免 Windows 构建大型脚本时的临时文件清理错误。
- Windows 文件判断区分符号链接、目录联接和云文件，避免 OneDrive 按需文件被错误过滤或拒绝保存、移动。
- 标题索引支持 Setext、多行标题和准确的围栏语法，预览通过源行号绑定锚点，避免大纲错位。
- 禁止 Markdown 表单提交，统一 SVG、图像映射与普通链接的点击处理，限制桌面窗口导航到应用来源。
- HTML 导出内嵌本地图片、公式字体和高亮样式，移除内部路径及无效控件；保留相对文档链接，绝对本地链接转为普通文字。必要图片无法读取时取消导出。

### English

- Restore mouse-wheel scrolling in reading and split views, independent of the outline.
- Fix local link checks for `file://` URLs, fragments after query strings and relative links in documents at the filesystem root.
- Condense desktop navigation, add a collapsible and filterable outline, and show reading statistics and cursor position in the status bar.
- Customize Chinese, Latin and source fonts and three additional themes. Find text in the document, replace in source, sync split panes and restore per-view positions for up to 50 local documents.
- Highlight paragraphs separated by blank lines in source and preview. Continuous lists and tables stay together. Scroll, hover or click to pin; adjust the position, color and tint, use a side marker only, or turn it off. Reading marks stay out of prints and exports.
- Fix Windows startup when WebView2 cannot write its profile. Prefer the existing directory, then the user's temporary directory and finally `.md-view` beside the executable. Report startup errors if all locations fail.
- Migrate the project to MIT across documentation, app, website, package metadata, and bundling. Continue not accepting PRs; document feedback and security reporting.
- Show MIT in the Lite and Plus status bars, About and the web demo navigation. The full copyright and license notice is available offline.
- Keep local links and fragments out of WebView URLs. Use Enter in preview, or Ctrl/Cmd-click or middle-click in the visual editor. HTML exports restore relative links and fragments.
- Update DOMPurify, KaTeX, Vite and Vitest. Use Vite's built-in minifier to avoid temporary file cleanup failures on Windows.
- Distinguish Windows cloud files from symbolic links and junctions so OneDrive Files On-Demand entries are not rejected as links.
- Parse Setext, multiline, and fenced Markdown headings and attach preview anchors to source lines.
- Block document form submissions, route SVG and image-map links consistently, and restrict desktop navigation to the application origin.
- Embed local images, math fonts, and highlighting in HTML exports; remove internal paths and inactive controls. Retain relative document links, disable absolute local links, and fail clearly when required images cannot be read.

## 1.2.1 — 2026-10-11

- 本地 `.md` / `.markdown` 链接在应用标签页中打开；其他本地文件及文件夹交给系统默认程序，例如 `.godot` 工程和 `.cmd` 启动器。
- 启动本地文件时使用文件所在目录作为工作目录，正确处理中文、空格及相对路径，并在打开失败时显示错误。
- 中键点击链接也使用应用的链接处理逻辑，避免浏览器默认跳转；网页链接使用原始地址打开，无协议网页链接按 HTTPS 处理。

### English

- Local `.md` / `.markdown` links open in app tabs. Other local files and folders open with their system default application, including `.godot` projects and `.cmd` launchers.
- Local files open from their containing directory, with support for Unicode, spaces and relative paths. Opening failures are reported in the app.
- Middle-clicks follow the same link handling as regular clicks. Web links use their original URLs, and protocol-relative web links use HTTPS.

[与 1.2.0 比较 / Compare with 1.2.0](https://github.com/T-meow/md-view/compare/v1.2.0...v1.2.1)

## 1.2.0 — 2026-09-29

此版本包含自 1.0.1 以来的桌面文件工作流更新；中间开发版本 1.1.0 未单独正式发布。

### 新增与改进

- Lite / Plus 共用新建、打开、拖放、关闭和多标签流程。标签保留内容、源码撤销历史、视图与阅读位置。
- 文件夹按需加载，文件树仅渲染可见行；增加快速打开与按需工作区索引。基础文件管理、自动草稿、保存冲突检测和编码保留由两个版本共用。
- 侧栏根据实际工作区宽度收缩；空间不足时临时隐藏大纲，扩大窗口后恢复用户设置。拖动与键盘调整从实际显示宽度开始。
- Lite、Plus、网页体验和快速预览统一代码复制与换行工具，支持未标注语言的代码块，横向滚动时按钮保持可见。
- 复制在剪贴板写入成功后确认，失败时提示重试；Mermaid 复制源码使用同样的反馈，切换内容时清理旧状态。
- 共用设置新增“关于”：版本、Lite / Plus 标识、作者、官网、仓库和许可证，支持中英文。
- 重写中英文 README，同步更新官网与在线体验。

### 修复

- 本地文档链接在应用内打开，修复 Windows 下误启动浏览器的问题；支持中文、空格、相对路径、绝对路径、`file://` 与跨文件章节锚点。
- 可视化编辑保留未修改块和引用定义；改善代码缩进与空行、围栏、任务列表、删除线、嵌套列表、起始编号、表格对齐、转义文字和链接标题的回写。
- 代码换行、折叠块与图表缩放后更新阅读位置；链接校验失败时保留正文，避免过期异步状态影响新内容。
- 打印时隐藏代码与图表工具栏，并让长代码换行。
- 更新 DOMPurify、Mermaid、devalue、Vitest、PostCSS 和 nanoid 等依赖的修复版本。

### 下载与使用说明

- Lite / Plus 均提供 Windows x64 便携 exe 与 macOS Apple Silicon DMG。
- macOS 应用未签名和公证；Windows 便携版使用系统 WebView2 运行环境。
- 自动写回默认关闭，修改通过手动保存写回文件。可视化编辑的跨标签撤销历史不做持久化保证。
- 自动化测试覆盖布局、代码复制、文档会话、本地导航与可视化回写；真实窗口、系统拖放与原生剪贴板的验收方法见 [检查清单](docs/ui-update-checklist.md)。

### English

- Shared Lite / Plus desktop workflow: tabs, new documents, drag and drop, close, file management, lazy folder loading, quick open, drafts and conflict-aware saving.
- Adaptive sidebars restore saved widths as the window grows; code blocks have consistent copy and wrap controls across editions and the online demo.
- Clipboard feedback waits for a successful write and supports retrying failures. Mermaid source copying shares this behavior.
- Local document links open in the app, including Unicode paths, spaces and cross-file heading links, instead of launching a browser.
- Improved visual Markdown round-tripping, reading position updates and printing; added localized About information and updated dependencies.
- Refreshed documentation and website. Both editions ship as Windows x64 portable executables and macOS Apple Silicon DMGs.

[与 1.0.1 比较 / Compare with 1.0.1](https://github.com/T-meow/md-view/compare/v1.0.1...v1.2.0)
