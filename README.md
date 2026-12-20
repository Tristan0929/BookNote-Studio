# BookNote Studio

> **All-in-one reading notes workbench for Obsidian** — import highlights from Kindle, WeRead (微信读书), KOReader, Readest, Thorium & Boox, align external or handwritten OCR notes via drag-and-drop, and organize your library in a visual Bookshelf & Kanban.
>
> *Formerly **Kindle Transformation** — existing users upgrading to v2.0.0 keep all settings, notes, and plugin ID (`kindle-transformation`) seamlessly.*

<p align="center">
  <img src="docs/assets/booknote-studio-demo.gif" alt="BookNote Studio Interactive Workbench Demo" width="100%" />
</p>

<p align="center">
  <a href="docs/index.html"><strong>🎮 Try the Interactive Web Demo (No Install Required)</strong></a>
  &nbsp;·&nbsp;
  <a href="#-中文完整使用教程"><strong>📖 中文完整使用教程</strong></a>
  &nbsp;·&nbsp;
  <a href="#-english-user-guide"><strong>📖 English User Guide</strong></a>
</p>

---

## ✨ Visual Showcase

| Split-Pane Notes Alignment Workbench | Visual Bookshelf & Reading Kanban |
| :---: | :---: |
| ![Workbench Showcase](docs/assets/workbench-showcase.png) | ![Bookshelf Showcase](docs/assets/bookshelf-showcase.png) |
| Drag external notes (`.docx` / `.md` / `.txt` / OCR) onto highlights, toggle inline vs. collapsible callouts, and preview existing notes without overwriting. | Filter books inside your reading folder, customize covers, track reading status (`Want to Read` / `Reading` / `Finished`), and jump straight into the Workbench. |

---

<a id="-中文完整使用教程"></a>

## 📖 中文完整使用教程

**BookNote Studio** 不再只是一个 Kindle 导入脚本，而是专为深度阅读者打造的 **Obsidian 读书笔记工作台**：
从「阅读时零打断轻打标」→「多平台书摘统一导入」→「双栏拖拽对齐外部/手写笔记」→「可视化书架与看板复盘」，打通完整的阅读知识流。

### 1. 安装与首次配置

1. **社区插件市场安装**：在 Obsidian 打开 `设置 → 第三方插件 → 浏览`，搜索 **BookNote Studio**（旧版名为 Kindle Transformation）安装并启用。
2. **设置目标书单文件夹**：打开 `设置 → BookNote Studio`，设置「输出文件夹」（例如 `Reading/Books`）。
   - 书架视图会自动只扫描该文件夹中的书籍笔记，保持干净不杂乱。
   - 备份文件夹 `_kt-backups/` 不会在安装时自动创建，只会在你首次执行「写入并备份」时自动生成在目标文件夹内。
3. **（推荐）开启高亮序号锚点**：如果你打算配合纸质书手写笔记、Word 或备忘录在工作台做回填，建议开启设置中的「高亮序号锚点」，让每条高亮自动拥有唯一编号（如 `#1`、`#2`），后续可一键智能匹配。

---

### 2. 第一步：阅读时「轻打标」与多平台书摘导入

#### 阅读时如何低摩擦打标？
在墨水屏或手机阅读器上打长批注非常打断心流。BookNote Studio 支持**首字速记（Shorthand Tagging）**与**原生颜色映射**：
- **单字母/自定义中文前缀**：在批注里只需敲一个字母（如 `Q` 表示疑问、`L` 表示逻辑、`C` 表示核心概念、`R` 表示金句），或自定义中文词（如 `疑问`、`观点`），导出时会自动转为彩色标签或纯 Markdown 标签。
- **原生颜色兜底**：即使懒得打字，直接用阅读器自带的 4 色高亮（黄 / 粉 / 蓝 / 橙），也会自动映射为对应的语义分类。

#### 支持导入哪些阅读器？
点击 Obsidian 左侧栏的 **BookNote Studio 图标** 打开工作台，在右侧面板**直接拖入文件**或点击「导入 / 粘贴书摘」，支持以下全部格式：

| 平台 / 阅读器 | 支持格式 | 导出方式 |
| :--- | :--- | :--- |
| **Kindle** | `.html`（Kindle App 导出）、`My Clippings.txt` | Kindle App 导出笔记本 HTML，或连接数据线复制 `documents/My Clippings.txt` |
| **微信读书 (WeRead)** | 直接复制书摘文本粘贴 / `.md` / `.txt` | 在微信读书 App 或网页版「导出笔记 → 复制到剪贴板」，直接粘贴即可 |
| **KOReader** | `.md` / `.json` / `.txt` | KOReader 插件导出 Markdown 或 JSON 书摘文件，直接拖入 |
| **Readest / Thorium** | `.md` / `.annotation` / `.txt` | 导出标注文件后直接拖入 |
| **文石 Boox** | `.txt` / `.md` | 导出阅读笔记文本后直接拖入 |
| **任意纯文本 / Markdown** | `.md` / `.txt` | 支持直接拖拽文件或粘贴文本 |

> **增量同步机制**：同一本书读到一半导入一次，读完再导入一次？BookNote Studio 会自动识别已有高亮并跳过重复项，仅将新书摘追加到「书评区」之前，**绝不会覆盖你手写的书评和已有批注**。

---

### 3. 第二步：双栏工作台——拖拽对齐外部笔记（核心功能）

很多人看书时习惯在 **Word (`.docx`)**、**Apple Notes / 备忘录**、**Markdown 草稿** 或 **纸质笔记本** 上写长段思考，但这些想法和电子书高亮是割裂的。BookNote Studio 的双栏工作台专门解决这个问题：

1. **右侧载入目标书籍**：点击顶部书名选择器，或直接从「可视化书架」点击一本书进入工作台。
2. **左侧导入外部笔记**：
   - 将 `.docx`（Microsoft Word，支持识别高亮底色与字体颜色）、`.md`、`.txt` 直接**拖入左侧任意区域**；
   - 或者直接粘贴文本、使用 **OCR 拍照识字**（详见第 4 节）。
   - 左侧会自动将长文按段落或序号拆分为一张张**可编辑、可拖拽的笔记卡片**；点击卡片上的编辑按钮可随时微调文字。
3. **拖拽绑定 & 智能匹配**：
   - **手动拖拽**：按住左侧任意笔记卡片，直接拖放到右侧对应的书摘高亮卡片上即可绑定。
   - **✨ 智能匹配**：如果外部笔记带有序号（如 `1.`、`#2`、`P35`）或包含原文关键词，点击顶部「智能匹配」即可批量自动对齐。
4. **自由切换排版方式（全局 + 单条微调）**：
   - 顶部支持选择默认写入格式：**智能排版**（短评内联、长文折叠）、**全部内联** 或 **全部折叠**。
   - **单条独立覆盖**：即使全局选了「全部内联」或「全部折叠」，依然可以在右侧每张已绑定的卡片上单独点击「改折叠 / 改内联」，灵活决定哪条展开、哪条收起。
5. **👁️ 已有笔记预览（防止遗漏与重复覆盖）**：
   - 右侧顶部新增 **「👁️ 已有笔记 (N)」** 全局开关，可一键展开或收起当前书籍中所有已经写入过的批注与外部笔记。
   - 也可以在单条高亮卡片上点击 **「📝 已有 N 条笔记 ▾」** 胶囊，按需单独展开查看该条高亮下已经写了什么。
   - 无论是展开预览还是折叠状态，都可以直接继续往高亮卡片上拖入新笔记，系统会自动**增量追加**，不会覆盖原有内容。
6. **写入与备份解耦 + 批量清理备份**：
   - **「写入笔记」**：直接增量写入当前书籍，不额外生成备份文件，适合高频微调。
   - **「写入并备份」**：写入前在目标文件夹的 `_kt-backups/` 中生成时间戳快照，随时可回滚。
   - 点击顶部 **「🗂️ 管理备份」**，可一键查看、勾选并批量删除不再需要的历史备份文件。

---

### 4. 第三步：双引擎 OCR——手写纸质笔记与截图一键识别

对着纸质书写的连笔手写笔记、思维导图或网页截图，无需离开 Obsidian 即可直接识别为左侧笔记卡片：

1. 在工作台左侧点击 **「📷 图片 / OCR」** 打开识别弹窗。
2. **拖入图片** 或直接按 **`Cmd/Ctrl + V`** 粘贴剪贴板截图（支持连续添加多张图片）。
3. **选择识别引擎**：
   - **macOS 本地 Vision OCR（免费离线）**：零配置、隐私安全，适合清晰印刷体与工整手写体。
   - **多模态大模型 Vision API（强烈推荐用于潦草手写体）**：支持 **OpenAI / Gemini / DeepSeek / 硅基流动 / 任意 OpenAI 兼容接口**。在 `设置 → BookNote Studio → OCR 识别配置` 中内置了详细的 **API 配置指南与直达跳转链接**，配置后对连笔中文、中英混排、涂改手写笔记识别准确率极高。
4. **手写体智能断句**：勾选序号合并规则后，系统会按 `1.` / `②` 或明显空行自动合并同一条手写笔记，避免因纸张换行导致的句子断裂。
5. **安全防误删**：在识别结果区修改好文字后，即使删掉上方原图也不会清空已编辑的文本，只有点击「导入左侧外部笔记」或主动「清空」才会重置。

---

### 5. 第四步：可视化书架 & 阅读状态看板

点击工作台顶部的 **「📚 书架」** 切换视图：
- **网格书架 & 状态看板**：直观浏览所选阅读文件夹下的全部书籍，每张书籍卡片实时展示高亮数量与外部笔记数量。
- **阅读状态管理**：支持切换 `想读` / `在读` / `已读`，按状态筛选书籍进度。
- **自定义封面**：点击卡片右下角调色盘按钮，支持自定义封面图片或精选质感渐变封面。
- **一键进入工作台**：点击任意书籍卡片，自动载入该书并跳转回双栏对齐工作台。

---

### 6. 网页免安装体验版（Interactive Web Demo）

想在安装前先体验拖拽对齐、智能排版与书架切换？
本仓库 `docs/index.html` 内置了完整的交互式网页体验版：
- 本地克隆仓库后直接用浏览器打开 `docs/index.html` 即可体验；
- 开启 GitHub Pages（`main` 分支 `/docs` 目录）后，访客可直接在线点击链接体验。

---

<a id="-english-user-guide"></a>

## 📖 English User Guide

**BookNote Studio** turns Obsidian into a complete reading notes workbench:

1. **Low-Friction Shorthand Tagging**: While reading on Kindle or e-ink devices, type a single letter (`Q`, `L`, `C`, `R`) or custom word in a note—or simply use native highlight colors—to automatically categorize highlights on import.
2. **Multi-Reader Import & Incremental Sync**: Drag and drop or paste highlights from **Kindle** (`.html`, `My Clippings.txt`), **WeRead**, **KOReader**, **Readest**, **Thorium**, **Boox**, or plain Markdown/TXT. Re-importing the same book appends only new highlights above your review section and never overwrites existing notes.
3. **Split-Pane Drag-and-Drop Workbench**:
   - Drop external notes (`.docx` with highlight/font color detection, `.md`, `.txt`) into the left pane and drag cards onto matching highlights on the right—or click **Smart Match** to align by anchor numbers (`#1`, `#2`) and keywords.
   - Switch globally between **Smart Layout**, **All Inline**, and **All Collapsible**, and override individual cards anytime.
   - Use the **👁️ Existing Notes** toggle (or per-highlight `📝 N notes ▾` pills) to inspect already-written notes right inside the workbench while continuing to drag-and-drop new incremental additions.
   - Choose **Write** or **Write & Backup**, and batch-clean snapshots in `_kt-backups/` from the Backup Manager.
4. **Dual-Engine OCR for Handwritten Notes**: Paste screenshots (`Cmd/Ctrl + V`) or drop photos of handwritten notebook pages. Use offline **macOS Vision OCR** or configure any **OpenAI-compatible / Gemini Vision API** (with built-in setup guide in Settings) for messy cursive handwriting.
5. **Visual Bookshelf & Kanban**: Browse all books in your chosen reading folder with custom covers, highlight/note counters, and reading status filters, and click any book to jump directly into the workbench.

---

## 🛠️ Development

```bash
npm install
npm run dev      # Watch mode
npm run build    # Type-check and bundle main.js
```

## 📄 License

MIT License.
