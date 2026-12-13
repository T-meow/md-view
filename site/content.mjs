export const content = {
  zh: {
    lang: 'zh-CN',
    title: 'md-view — 轻量、本地优先的 Markdown 阅读与编辑器',
    description:
      '用 md-view 阅读和编辑本地 Markdown。多标签、自适应侧栏、本地文档跳转与代码复制，提供 Lite 和 Plus，支持 Windows 与 macOS。',
    nav: ['功能', '选择版本', '常见问题'],
    switchLanguage: 'English',
    theme: '切换明暗外观',
    eyebrow: '本地优先 · 轻量 · 开源',
    headline: '让文字回到<br>你眼前。',
    intro: '一份笔记，一篇 README，一段还没写完的想法。<br>用舒服的方式阅读，用熟悉的 Markdown 继续写。',
    download: '下载桌面版',
    try: '在线体验',
    source: '查看源码',
    platforms: 'Windows x64 · macOS Apple Silicon',
    caption: '阅读界面示意 · 支持主题与自定义背景',
    filePanel: '文档',
    outline: '大纲',
    modes: ['阅读', '源码', '编辑', '分屏'],
    sampleTitle: '留一点空间，给思考。',
    sampleText: '好的工具，让你更靠近内容。',
    sampleSub: '从一个文件开始',
    sampleBody: '打开本地文档，跟着大纲找到重点。需要修改时，随时切换到编辑视图。',
    sampleQuote: '文字属于你。文件也一样。',
    sampleCode: '# 今日笔记\n\n- 整理一个想法\n- 记录下一步',
    featuresTitle: '需要的功能，<br>放在顺手的位置。',
    featuresIntro: '让阅读和写作保持简单。从个人笔记到项目说明，都有合适的打开方式。',
    features: [
      [
        '01',
        '阅读，按自己的节奏',
        '按空白行高亮段落，用可折叠大纲和文内查找定位内容。再次打开最近的文档时，继续上次的阅读位置。'
      ],
      [
        '02',
        '用熟悉的方式编辑',
        '在源码和可视化编辑之间切换，或让分屏预览双向同步滚动。中西文字体和源码字体可分别设置。'
      ],
      [
        '03',
        '内容留在你的设备',
        '桌面端直接读写本地文件，提供自动草稿与保存冲突提示，自动写回默认关闭。在线体验在浏览器内处理导入的文本。'
      ]
    ],
    editionsTitle: '选一个适合你的版本。',
    editionsIntro: '同样专注于本地文档，根据需要选择渲染能力。',
    liteTag: '保持简单',
    plusTag: '读懂更多语法',
    lite: '基础阅读与编辑，适合笔记、说明和日常文字。',
    plus: '更完整的 Markdown 表达，适合公式、图表和内容丰富的技术文档。',
    tableHeading: ['功能', 'Lite', 'Plus'],
    comparison: [
      ['文件夹、多标签与拖放打开', '支持', '支持'],
      ['自适应侧栏、大纲与本地文档跳转', '支持', '支持'],
      ['源码 / 可视化编辑 / 分屏同步滚动', '支持', '支持'],
      ['段落高亮、文内查找与阅读位置记忆', '支持', '支持'],
      ['主题、背景与草稿', '支持', '支持'],
      ['基础 Markdown、代码复制与换行', '支持', '支持'],
      ['Frontmatter、脚注与高级语法', '—', '支持'],
      ['数学公式与 Mermaid 图表', '—', '支持'],
      ['标题索引、本地链接校验与 HTML 导出', '—', '支持']
    ],
    stepsTitle: '三步，回到内容。',
    steps: [
      ['下载', '在 Releases 中选择系统对应的 Lite 或 Plus 文件。'],
      ['打开', '新建文档，选择文件或文件夹，也可将多份文档直接拖入窗口。'],
      ['阅读与编辑', '跟随大纲阅读，切换视图编辑，把修改保存回本地。']
    ],
    downloadTitle: '下一份文档，<br>从这里打开。',
    downloadIntro:
      '当前公开发布提供 Windows x64 便携版与 macOS Apple Silicon DMG。完整版本、下载文件和更新记录集中在 GitHub Releases。',
    releaseNote: 'Windows 便携版需要 WebView2，未签名，SmartScreen 可能提示发布者未知。macOS 版未签名和公证。可用发布页的 SHA256SUMS.txt 核对下载文件。',
    faqTitle: '你可能想知道',
    faqs: [
      [
        '在线体验与桌面版有什么区别？',
        '在线体验提供导入、编辑、预览和导出，方便先了解 Markdown 渲染效果。需要直接管理本地文件、使用草稿或文件关联时，请下载桌面版。'
      ],
      [
        '文档内容会被上传吗？',
        '桌面端在本机读写文件；在线体验在当前浏览器处理导入的文本。文档中引用的远程图片会按其地址加载。'
      ],
      [
        '应该选 Lite 还是 Plus？',
        '日常文字和基础 Markdown 可以选择 Lite。需要数学公式、Mermaid、Frontmatter 或更完整的语法渲染时，选择 Plus。'
      ],
      [
        '从哪里反馈问题？',
        '通过 GitHub Issues 提交问题，并附上系统、应用版本和复现步骤。示例文档中请先移除不希望公开的内容。'
      ]
    ],
    footer: '让阅读和写作，轻一点。',
    issue: '反馈问题',
    license: '许可证',
    menu: '展开导航',
    skip: '跳到主要内容'
  },
  en: {
    lang: 'en',
    title: 'md-view — A lightweight, local-first Markdown reader and editor',
    description:
      'Read and edit local Markdown with tabs, adaptive sidebars, local document links and code copying. Lite and Plus editions for Windows and macOS.',
    nav: ['Features', 'Editions', 'FAQ'],
    switchLanguage: '简体中文',
    theme: 'Switch color theme',
    eyebrow: 'LOCAL-FIRST · LIGHTWEIGHT · OPEN SOURCE',
    headline: 'A little room<br>for your words.',
    intro:
      'A note, a README, an unfinished idea.<br>A comfortable place to read. A familiar way to keep writing.',
    download: 'Download desktop',
    try: 'Try it online',
    source: 'View source',
    platforms: 'Windows x64 · macOS Apple Silicon',
    caption: 'Illustrative reading view · Themes and custom backgrounds',
    filePanel: 'Documents',
    outline: 'Outline',
    modes: ['Read', 'Source', 'Edit', 'Split'],
    sampleTitle: 'Make space for a thought.',
    sampleText: 'A good tool brings you closer to the content.',
    sampleSub: 'Start with a file',
    sampleBody:
      'Open a local document and find your way with the outline. Switch to editing whenever inspiration arrives.',
    sampleQuote: 'Your words. Your files.',
    sampleCode: '# Notes for today\n\n- Explore an idea\n- Write the next step',
    featuresTitle: 'What you need,<br>within easy reach.',
    featuresIntro: 'Keep reading and writing simple, from personal notes to project documentation.',
    features: [
      [
        '01',
        'Read at your own pace',
        'Highlight paragraphs, search within a document and navigate a collapsible outline. Reopen a recent document where you left off.'
      ],
      [
        '02',
        'Edit in a familiar way',
        'Switch between source and visual editing or scroll both split panes in sync. Choose separate fonts for Chinese, Latin and source text.'
      ],
      [
        '03',
        'Keep your content local',
        'The desktop app reads and writes local files, with automatic drafts and save-conflict prompts. Automatic disk writeback is off by default. The demo processes imported text in your browser.'
      ]
    ],
    editionsTitle: 'Choose your kind of Markdown.',
    editionsIntro: 'The same focus on local documents, with the rendering features you need.',
    liteTag: 'KEEP IT SIMPLE',
    plusTag: 'EXPRESS A LITTLE MORE',
    lite: 'Essential reading and editing for notes, instructions and everyday writing.',
    plus: 'Richer Markdown for formulas, diagrams and detailed technical documents.',
    tableHeading: ['Feature', 'Lite', 'Plus'],
    comparison: [
      ['Folders, tabs and drag and drop', 'Yes', 'Yes'],
      ['Adaptive sidebars, outlines and local document links', 'Yes', 'Yes'],
      ['Source / visual editing / synced split view', 'Yes', 'Yes'],
      ['Paragraph focus, in-document search and saved reading positions', 'Yes', 'Yes'],
      ['Themes, backgrounds and drafts', 'Yes', 'Yes'],
      ['Basic Markdown, code copying and wrapping', 'Yes', 'Yes'],
      ['Frontmatter, footnotes and advanced syntax', '—', 'Yes'],
      ['Math and Mermaid diagrams', '—', 'Yes'],
      ['Heading index, local link checks and HTML export', '—', 'Yes']
    ],
    stepsTitle: 'Three steps back to the page.',
    steps: [
      ['Download', 'Choose Lite or Plus for your system from GitHub Releases.'],
      ['Open', 'Create a document, select files or a folder, or drag several documents into the window.'],
      ['Read and edit', 'Navigate with the outline, switch views, and save your changes locally.']
    ],
    downloadTitle: 'Your next document<br>starts here.',
    downloadIntro:
      'The current public release offers a Windows x64 portable app and a macOS Apple Silicon DMG. Downloads, versions and release notes live on GitHub Releases.',
    releaseNote:
      'Windows builds require WebView2 and are unsigned, so SmartScreen may show an unknown publisher. macOS builds are unsigned and not notarized. Check downloads against SHA256SUMS.txt on the release page.',
    faqTitle: 'A few things to know',
    faqs: [
      [
        'How does the online demo compare to the desktop app?',
        'Try importing, editing, previewing and exporting Markdown in the browser. Download the desktop app for direct local file access, drafts and file associations.'
      ],
      [
        'Are my documents uploaded?',
        'The desktop app reads and writes files on your device. The online demo processes imported text in your browser. Remote images referenced by a document are loaded from their URLs.'
      ],
      [
        'Should I choose Lite or Plus?',
        'Choose Lite for everyday writing and basic Markdown. Choose Plus for math, Mermaid, Frontmatter and more complete syntax rendering.'
      ],
      [
        'Where can I report a problem?',
        'Use GitHub Issues and include your operating system, app version and reproduction steps. Remove private content from any sample document before sharing it.'
      ]
    ],
    footer: 'A lighter place to read and write.',
    issue: 'Report an issue',
    license: 'License',
    menu: 'Toggle navigation',
    skip: 'Skip to content'
  }
};
