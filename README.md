# BookNote Studio

**An all-in-one reading notes studio and visual bookshelf for Obsidian** — import highlights from Kindle, WeRead, KOReader, Kobo, Readest, Thorium Reader, Onyx Boox, and Moon+ Reader, align external Word / Markdown / handwritten OCR notes onto your highlights via drag-and-drop, and manage your reading library in Grid or Kanban view.

> **🚀 [Try the Interactive Live Demo (No Installation Required) →](https://tristan0929.github.io/BookNote-Studio/)** · **📘 [Evolution Infobook (v1.0 → v2.0)](https://tristan0929.github.io/BookNote-Studio/infobook.html#evolution)** *(also linked from the Live Demo header)*
>
> *Upgrading from Kindle Transformation v1.x?* Your plugin ID (`kindle-transformation`) stays identical—update directly inside Obsidian with zero data loss and all settings preserved.

<p align="center">
  <img src="docs/assets/booknote-studio-demo.gif" alt="BookNote Studio Interactive Demo" width="900" />
</p>

<details>
<summary><strong>🇨🇳 点击展开完整中文使用教程（BookNote Studio v2.0.2）</strong></summary>

<br/>

**BookNote Studio**（原 *Kindle Transformation*）是专为 Obsidian 打造的一站式读书笔记 Studio 与可视化书架：支持全平台阅读器书摘统一导入、Word/Markdown/手写拍照 OCR 笔记分屏拖拽对齐、智能层级缩进与可折叠 Callout 排版，以及可视化书架与看板管理。

👉 **[在线免安装体验交互版 Demo](https://tristan0929.github.io/BookNote-Studio/)** · 📘 **[查看 v1.0 → v2.0 完整项目演进手册（Infobook）](docs/infobook.html)**（也可在 Demo 页顶部直接点击「📘 演进手册」打开）

### 1. 全平台阅读器导入（拖入 / 粘贴统一入口）
打开 BookNote Studio（点击左侧书本图标或命令面板搜索 `Open BookNote Studio`），直接将导出文件拖入右侧画布，或点击「📥 导入或粘贴书摘」：

| 平台 / 阅读器 | 支持格式 | 导出方式 |
| :--- | :--- | :--- |
| **Kindle** | `.html` / `My Clippings.txt` | Kindle App 邮件导出笔记本，或 USB 连接拷贝 `documents/My Clippings.txt` |
| **微信读书 (WeRead)** | `.txt` / 直接复制粘贴 | 书架内「导出笔记」复制到剪贴板，直接粘贴即可 |
| **KOReader** | `.json` / `.md` / `.txt` | 插件导出 JSON 或 Markdown 书摘 |
| **Kobo / Readest / Thorium** | `.md` / `.txt` / `.annotation` | 导出标注文件直接拖入 |
| **文石 Boox / 静读天下** | `.txt` / `.mrexpt` | 阅读器内导出读书笔记直接拖入 |

### 2. 阅读时零摩擦打标
阅读时在批注里只需敲一个字母（如 `Q` 疑问、`L` 逻辑、`C` 概念），或输入自定义中文词，甚至完全不打字直接使用阅读器原生多色高亮，导入时自动归类并渲染为彩色标签、加粗或 `#标签`。建议在设置中开启**「高亮序号锚点」**，让每条高亮拥有唯一编号（`#1`、`Q1`），后续写 Word 或纸质笔记时只要标上 `#1` 就能一键自动对齐。

### 3. 分屏 Studio：外部笔记拖拽对齐 & 实时预览
- **左侧笔记收件箱**：直接拖入 `.docx`（Word）、`.md`、`.txt` 或手写/截图图片（支持直接 `Cmd+V` 粘贴截图唤起 OCR）。
- **一键智能匹配 + 手动拖拽**：点击「✨ 智能匹配」按序号锚点或关键词自动对齐，也可直接把任意笔记卡片拖到右侧目标高亮上。
- **智能层级与真折叠块**：
  - 平铺短评自动按同级并列内联写入；带有 `1. / 2. / 3.` 或子要点的笔记自动智能识别缩进层级。
  - 无论你的书笔记是**章节大纲**还是**独立卡片**布局，选择「折叠」都会生成 Obsidian 原生可折叠 Callout，并支持在预览框里**逐条自定义折叠小总结标题**。
  - 全局切换「智能排版 / 全部内联 / 全部折叠」后，仍可对单条笔记单独修改。
- **已有笔记预览（`👁️ 已有笔记`）**：右侧顶部一键展开/收起全书已写入的笔记，或点击单条高亮上的 `📝 已有 N 条笔记` 胶囊按需查看，预览状态下依然支持继续拖入增量追加（指纹去重，绝不重复覆盖）。

### 4. 双引擎手写与截图 OCR
- **macOS 本地离线引擎（免费）**：直接调用 Apple Vision 框架，无需联网与 API Key。
- **云端多模态视觉模型（高精准连笔字）**：支持 OpenAI 兼容接口（DeepSeek / Gemini / OpenAI / 硅基流动等），在设置中附带配置指南与快捷跳转链接；支持按数字编号自动合并手写段落，识别后可直接在线修改再导入。

### 5. 可视化书架与安全增量同步
- 顶部切换 `📚 书架`，仅扫描你设定的书笔记文件夹，支持**网格视图**与**看板视图（想读 / 在读 / 已读）**，支持自定义封面渐变配色，点击书籍封面直达 Studio。
- 每次增量导入只追加新高亮到「书评区（`## Book Review`）」之前，绝不覆盖手写书评；写入与写前备份可自由开关，并在设置中支持一键批量清理 `_kt-backups`。

</details>

---

## Visual Showcase

| Split-Pane Studio (Drag-and-Drop Alignment & Live Preview) | Visual Bookshelf & Kanban |
| :---: | :---: |
| ![BookNote Studio Split-Pane View](docs/assets/workbench-showcase.png) | ![BookNote Studio Bookshelf](docs/assets/bookshelf-showcase.png) |

---

## Core Features

### 1. Unified Multi-Reader Highlight Import
Open **BookNote Studio** from the left ribbon book icon or Command Palette (`Open BookNote Studio`). Drop export files directly onto the right canvas or paste highlights from your clipboard:

| Reader / Platform | Supported Formats | How to Export |
| :--- | :--- | :--- |
| **Kindle** | `.html`, `My Clippings.txt` | Export Notebook via Kindle App email, or copy `documents/My Clippings.txt` over USB |
| **WeRead (微信读书)** | `.txt` / Clipboard Paste | Export notes inside WeRead and paste directly into the Studio import dialog |
| **KOReader** | `.json`, `.md`, `.txt` | Export highlights via KOReader's built-in export plugin |
| **Kobo / Readest / Thorium** | `.md`, `.txt`, `.annotation` | Export annotations and drop directly onto the Studio canvas |
| **Onyx Boox / Moon+ Reader** | `.txt`, `.mrexpt` | Export reading notes from the reader and drop into Studio |

### 2. Zero-Friction Shorthand Tagging & Native Colors
While reading on an e-ink screen, type a single letter in your note (`Q` for Question, `L` for Logic, `C` for Concept), any custom keyword, or simply use your reader's native highlight colors. BookNote Studio automatically classifies and styles each highlight into your preferred layout (**Chapter Outline** or **Individual Highlight Cards**).

> **Pro Tip:** Enable **Highlight Numbering** in plugin settings so every highlight receives a stable anchor (`#1`, `Q1`). When you later write notes in Word, Markdown, or on paper, prefixing a note with `#1` lets Studio auto-match it with one click.

### 3. Split-Pane Studio: External Notes, Smart Indentation & Foldable Callouts
- **External Notes Inbox**: Drag `.docx` (Word), `.md`, `.txt`, or handwritten/screenshot images (or press `Cmd+V` / `Ctrl+V` to paste a screenshot directly into OCR).
- **Hybrid Auto-Match + Drag-and-Drop**: Click **✨ Smart Match** to align notes by anchor ID or keyword similarity, or drag any card onto any highlight on the right.
- **Smart Hierarchy & Native Foldable Callouts**:
  - Flat notes render cleanly as parallel sibling notes marked only by your chosen note icon (no noisy "External Note" boilerplate).
  - Structured notes with lead-in lines and numbered/bulleted sub-points (`1. / 2. / 3.`, `-`, `①`) are automatically detected and cleanly indented.
  - Collapsible notes render as **native Obsidian foldable Callouts** (`> > [!note]-`) in **both** Chapter Outline and Card layouts—and you can customize each block's summary title directly in the Studio live preview before writing.
  - Even when global mode is set to *All Inline* or *All Collapsible*, every individual card can still be toggled independently.
- **Existing Notes Preview (`👁️ 已有笔记`)**: Toggle all previously written notes across the book from the right header, or click an individual highlight's pill (`📝 已有 N 条笔记`) to inspect what's already written—while continuing to drag-and-drop new incremental notes with built-in hash deduplication.

### 4. Dual-Engine Handwritten & Screenshot OCR
- **macOS Offline Vision OCR (Free)**: Uses Apple's native Vision framework locally with zero network calls or API keys.
- **Cloud Vision LLM OCR (High-Accuracy Cursive Handwriting)**: Supports any OpenAI-compatible Vision API (OpenAI, Gemini, DeepSeek, SiliconFlow, etc.) with an in-settings setup guidebook and quick links. Automatically merges numbered handwritten lines and lets you edit recognized text before importing.

### 5. Visual Bookshelf & Safe Incremental Sync
- Switch to **📚 Bookshelf** to browse only your configured book-notes folder in **Grid** or **Kanban** (*To Read / Reading / Finished*) views, customize gradient book covers, and jump straight into Studio with one click.
- **Book Review Protection**: Incremental imports always append new highlights *above* your `## Book Review` heading, never touching your own essays or reflections.
- **Optional Backups & Batch Cleanup**: Toggle write-before-backup freely right in the toolbar, and batch-delete old `_kt-backups` snapshots from Settings whenever you're done organizing.

---

## Installation

1. In Obsidian, go to **Settings → Community plugins → Browse**.
2. Search for **BookNote Studio** (or `kindle-transformation`).
3. Click **Install**, then **Enable**.

For manual installation, download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub Release into `<YourVault>/.obsidian/plugins/kindle-transformation/`.

## License

MIT License © [Tj (Tristan0929)](https://github.com/Tristan0929)
