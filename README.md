# Kindle Transformation for Obsidian 📖✨

Turn highlights from **Kindle** (both wireless `.html` and USB `My Clippings.txt`), **Readest**, **Thorium Reader**, and **Onyx Boox** into clean, structured, color-coded Obsidian notes—powered by a **1-letter shorthand tagging workflow** built for deep readers.

Works 100% locally on both **Desktop and Mobile** Obsidian—no Amazon login, no cloud subscription, no cables required.

## 💡 Why Kindle Transformation? (What Makes It Different)

Most Obsidian Kindle plugins simply dump a flat wall of undifferentiated yellow highlights, or require Amazon cloud logins, paid sync services, or a USB cable.

**Kindle Transformation was built around a real e-ink reading bottleneck:**
- **Typing on a Kindle or e-ink screen is painfully slow.** Instead of writing long paragraphs while reading, you simply tap **one single letter** (e.g. `Q` for Question, `L` for Logic, `C` for Concept, `I` for Important) as a note on your highlight.
- **Compress while reading, decompress while reviewing.** When you import your file into Obsidian, those tiny 1-letter markers automatically expand into color-coded, chapter-grouped callouts—giving you an instant visual skeleton of the book's core ideas so you can reflect in Obsidian or write deeper notes in a physical notebook.
- **Full parity across readers & formats.** Whether you export wirelessly via **Kindle HTML**, plug in a USB cable for **`My Clippings.txt`**, read on **Readest**, or study EPUBs in **Thorium Reader**, the exact same shorthand tagging, color mapping, and callout formatting apply automatically.

## 📚 Supported Readers & Formats

| Reader / Source | File Format | Key Capabilities |
| :--- | :--- | :--- |
| **Kindle App (Wireless)** | `.html`, `.htm` | Legacy & new Kindle HTML exports; extracts title, author & chapters; supports EN, ZH, JA, DE, FR, ES, IT, PT |
| **Kindle E-Reader (USB)** | `My Clippings.txt` | Full shorthand parity, smart location-based note pairing, auto-deduplication of overlapping re-highlights, optional split-by-book |
| **Readest** | `.md` | Parses YAML metadata, chapter headings, blockquotes & multi-line personal notes |
| **Thorium Reader** | `.annotation`, `.html` | Native Readium Web Annotation JSON (`.annotation`) and HTML exports with headings, quotes & notes |
| **Onyx Boox & Generic** | `.txt`, `.md` | Parses Boox `-------------------` exports (`【标注】`/`【笔记】`) and plain text files with shorthand notes |

## 🚀 Detailed Usage Guide

### Step 1: Tag Highlights Effortlessly While Reading (Optional but Powerful)

When you highlight a passage in Kindle, Readest, or Thorium Reader, attach a quick note using **either**:
- **Single-letter mode (fastest on Kindle e-ink)**: Just type `Q` (no colon or extra text needed!). It categorizes the highlight as **Question** without creating an empty note line.
- **Prefix + short keyword mode**: Type `L: Core thesis of chapter 2` (supports `:`, `：`, `-`, or space). It categorizes the highlight as **Logic** and formats your keyword cleanly underneath.

Default shorthand map (100% customizable in Settings, supports 1–4 character prefixes):

| Prefix | Category | Default Color | When to Use |
| :---: | :--- | :---: | :--- |
| `H` | Highlight | `#d38400` | Default for highlights with no prefix |
| `Q` | Question | `#c61700` | Doubts, questions, counterarguments to explore |
| `L` | Logic | `#7705a8` | Core argument, reasoning structure, thesis |
| `N` | Note | `#063193` | Personal reflection or cross-reference |
| `C` | Concept | `#006225` | Key definition, framework, or vocabulary |
| `I` | Important | `#000000` | Must-remember quote or takeaway |

### Step 2: Export Your File from Your Reader

- **Kindle App (Wireless HTML — no cable needed)**: Open your book → **Notebook** → **Export Notebook** → email the `.html` file to yourself and download it.
- **Kindle E-Reader (USB `My Clippings.txt`)**: Connect Kindle via USB → copy `documents/My Clippings.txt`. *(Enable "Split multi-book My Clippings.txt into separate notes" in Settings if you want one Obsidian note per book.)*
- **Readest**: Open your book's annotations panel → **Export** as Markdown (`.md`).
- **Thorium Reader**: Open the Annotations panel → **Export** as `.annotation` (recommended) or `.html`.
- **Onyx Boox**: Export reading notes as `.txt`.

### Step 3: Import into Obsidian

1. Click the **Book (📖)** icon in Obsidian's left ribbon, or open the Command Palette and run **`Kindle Transformation: Import Reading Notes`**.
2. **Drag and drop** one or multiple export files into the modal (or click to browse).
3. Click **Transform Now**. Your note(s) will be created in your target folder (with automatic nested folder creation and duplicate-safe naming) and opened automatically.

### Example Output

Input on Kindle/Readest/Thorium:
- Highlight 1 + Note: `Q`
- Highlight 2 + Note: `L: Core argument to expand in my paper notebook`

Generated Obsidian Markdown (default settings):

```markdown
---
title: "Thinking, Fast and Slow"
author: "Daniel Kahneman"
source: "Kindle HTML"
imported: 2026-12-19
highlights: 2
tags:
  - reading
  - highlights
---
## Reading Notes

### Chapter 1
> [!Highlight] Chapter 1
> - 🟨 <span style="color: #c61700">(Question)</span> Typing long notes on e-ink is slow—just tap a single letter like "Q".
> - 🟨 <span style="color: #7705a8">(Logic)</span> Or add a short keyword after the letter for deeper review later.
>   ==📝 Core argument to expand in my paper notebook==

## Book Review
```

Prefer **100% pure Markdown** with zero HTML `<span>` tags? Switch **Label rendering style** in Settings to **Bold label** (`**(Logic)**`) or **Obsidian `#tag`** (`#Logic`).

## ⚙️ Safe Customization Settings

Go to **Settings → Kindle Transformation** (with a built-in **Live Markdown Preview** at the bottom):

- **Import & File Output**: Save folder (supports nested paths like `Reading/Kindle`), auto-open after import, split multi-book `My Clippings.txt` into separate notes, YAML frontmatter toggle, and default tags.
- **Structure & Safe Formatting**: Notes/Review headings, Callout type (`Highlight`, `quote`, `note`, etc.) & fold state (`none`, `+`, `-`), Label style (colored HTML, bold Markdown, `#tag`, plain), multi-line safe Personal Note style (`==highlight==`, `*italic*`, `**bold**`, plain), and optional emoji icons.
- **Shorthand Prefix & Color Mapping**: Add, edit, delete, or reset 1–4 character prefix rules anytime—all colors, tags, and HTML labels are strictly validated and escaped for safety.

## 📦 Installation

### From Obsidian Community Plugins (Recommended)
1. Open **Settings → Community plugins → Browse**.
2. Search for **Kindle Transformation**.
3. Click **Install**, then **Enable**.

### Manual Installation
1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/Tristan0929/Kindle-Transformation/releases).
2. Place them in `<YourVault>/.obsidian/plugins/kindle-transformation/`.
3. Reload Obsidian and enable **Kindle Transformation** under Community plugins.

## 🙏 Credits

Inspired by [l2xu/kindle_html_importer](https://github.com/l2xu/kindle_html_importer), with gratitude for the original Kindle HTML parsing foundation. Maintained by **Tj** ([@Tristan0929](https://github.com/Tristan0929)).
