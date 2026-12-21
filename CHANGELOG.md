# Changelog

All notable changes to **BookNote Studio** (formerly *Kindle Transformation*) are documented in this file.

## [2.0.5] - 2026-12-20

### Added
- **Expanded Callout Option (`[!note]`)**: Studio now supports three note rendering modes globally and per card: Inline, Collapsible (`[!note]-`), and Expanded (`[!note]`), alongside Smart Layout (`smart-auto`).
- **Incremental External Note Deduplication & Targeted Feedback**: Pasting, dropping files, or running OCR now compares incoming notes against both existing saved notes and inbox cards (ignoring icon/format wrappers). Duplicate imports notify cleanly when all notes are already present, or add only incremental notes and report exact matched highlight indices (e.g. `#1、#5、#8`).

### Improved
- **Scroll Position Preservation**: Editing cards, toggling modes, assigning highlights, or expanding existing notes in Studio no longer jumps panes back to the top.
- **Live Left-to-Right Edit Sync & Multiline Support**: Editing a note card on the left updates the right-side preview in real time, supports `Enter` / `Shift+Enter` line breaks (`Cmd/Ctrl+Enter` to save, `Esc` to cancel), and preserves intentional newlines and blank lines in rendered previews and written Markdown.

## [2.0.4] - 2026-12-20

### Added
- **Color-Following Highlight Markers (`highlightIconMode`)**: Replaced the fixed yellow square highlight icon with dynamic color-mapping markers:
  - Color square (`<span style="color: #xxx">■</span>`, default)
  - Color dot (`<span style="color: #xxx">●</span>`)
  - Nearest colored square emoji (`🟥🟧🟨🟩🟦🟪🟫⬛⬜`, matched automatically from your mapped hex color)
  - None (no icon)
- **Category Label Text Mode (`labelContentMode`)**: Choose how category labels are rendered alongside or instead of icons:
  - No label text (color-only distinction)
  - Short prefix code, e.g. `(H)` / `(T)` / `(Q)` (supports both `■ (H)` and standalone `(H)` / `(T)` when icon is set to None)
  - Full category name, e.g. `(Highlight)` / `(Thought)` (default)

### Improved
- Existing settings with an empty `highlightIcon` automatically migrate to `highlightIconMode = 'none'`.
- BookNote Studio's highlight parser and bare-highlight upgrader now cleanly recognize color-following HTML markers (`■`, `●`), colored square emojis, short prefixes, and color-only highlights.
- Settings UI dynamically hides the Category Label Text Style selector when Category Label Text is set to None, clarifies HTML vs. Emoji marker size/color differences, and updates the live Markdown preview immediately.
- **Clean Studio Startup & Reset**: Closing the Studio workbench clears all loaded book highlights and external notes so reopening always starts fresh.
- **Default `BookNote` Folder & Scoped Search**: Defaults to a `BookNote` folder at vault root (auto-created on import, and automatically tracked if moved or renamed in Obsidian; enter `/` to target vault root). Both Book Search and Bookshelf now scope cleanly to this folder.

## [2.0.3] - 2026-12-20

### Improved
- **Full Internationalization (i18n) for BookNote Studio, Bookshelf, Modals & OCR Settings**: All UI labels, tooltips, empty states, status badges, match reasons, modals (Import Highlights, Book Search, Backup Manager, Custom Cover, OCR Review), and the OCR settings section now dynamically follow the language selected in Plugin Settings (`Auto`, `English`, `简体中文`, `Español`, `日本語`, `Français`, `Deutsch`).
- **Live Language Switching**: Changing the language dropdown in Plugin Settings now immediately refreshes any open BookNote Studio tabs without restarting Obsidian.

## [2.0.2] - 2026-12-20

### Added
- **Clear Studio View Button (`清空`) on Right Highlights Canvas**: Added a view-only `清空` button to the right pane header (matching the left inbox) to clear the currently loaded book from the Studio canvas and unbind temporary card links without modifying or deleting the underlying Markdown file.
- **Evolution Infobook (`docs/infobook.html`)**: Published a standalone editorial infobook documenting the full evolution from *Kindle Transformation v1.0* to *BookNote Studio v2.0*, linked directly from the Live Demo top bar and README.

### Improved
- **Zero Obsidian Scanner Warnings & Recommendations**:
  - Replaced `vault.getFiles()` and `vault.getMarkdownFiles()` vault-wide enumeration calls with scoped `TFolder` traversal (`collectMarkdownFilesInFolder` / `findFileCaseInsensitive`).
  - Eliminated all `@typescript-eslint/no-unsafe-assignment` and `@typescript-eslint/no-unsafe-member-access` warnings in `loadSettings()`, `parseReadingDocuments()`, and `parseThoriumAnnotationJson()` using strict `unknown` type narrowing.

## [2.0.1] - 2026-12-20

### Fixed
- **Obsidian Community Directory Compliance**: Updated `minAppVersion` to `1.8.7`, removed redundant "Obsidian" from `manifest.json` description, replaced `localStorage` usage and clipboard API calls, and fixed regex control-character and floating-promise warnings.

## [2.0.0] - 2026-12-19

### Added
- **Split-Pane External Note Alignment Workbench (`ItemView`)**: Open directly inside an Obsidian tab via the left ribbon layers icon or Command Palette (`Open External Note Alignment Workbench (v2.0)`). Drag and drop external note cards from the left inbox onto any chapter highlight on the right, or use quick-assign dropdowns.
- **Unified IR Zero-Dependency Parsers**: Import external notes from **Microsoft Word (`.docx`)** (pure-TS ZIP + XML parser that also reads Word highlight/font colors), **Markdown (`.md`)**, **Plain Text (`.txt`)**, or **Clipboard / Apple Notes** paste.
- **Dual-Layout Target Parser & No-Numbering Purity**: Reads both **Chapter Callout + bullet list** and **individual Callout card** book notes. When highlight numbering is off, uses screen-only virtual indices (`#1`, `#2`…) for alignment and never injects `[#N]` into the final Markdown.
- **Hybrid Auto-Matching + Bare Highlight Classification Upgrade**: L1 exact anchor matching (`#1`, `1.`, `Q1`, `疑问1`), L2 keyword/chapter fuzzy matching, and L3 unassigned tray. Attaching a prefixed or colored external note to a bare `(Highlight)` automatically upgrades its label.
- **Long/Short Adaptive Rendering**: Global 3-mode selector (**Smart Auto**: single-line ≤80 chars → inline highlight, multi-line or >80 chars → collapsible block; **Always Inline**; **Always Collapsible**) plus per-card `内联 / 折叠` toggle. Renders indented foldable sub-bullets inside Chapter Callouts and nested `> > [!note]-` sub-callouts inside card-per-highlight layouts.
- **Safe Write-Back with Dedup & Auto-Backup**: Saves a `_kt-backups/` snapshot before writing, appends `<!-- kt-ext:<hash> -->` fingerprints to prevent duplicate insertion, and leaves `## Book Review` untouched.

## [1.6.2] - 2026-12-19

### Added
- **Three-Way Existing Note Handling**: Replaced the binary incremental toggle with a 3-mode selector when a book note already exists: **Incremental sync** (append new highlights, skip duplicates), **Overwrite & rebuild highlights (preserve Book Review)** (re-renders all highlights with your latest numbering/style/layout settings while keeping your Book Review intact), and **Create a new copy**.
- **Automatic Backups Before Modifying (`_kt-backups/`)**: Optionally saves a timestamped snapshot inside `_kt-backups/` before any incremental update or overwrite so you can roll back anytime.
- **Highlight Layout Mode**: Choose between the classic **Chapter Callout + bullet list** (compact outline) and **Chapter headings + individual Callout card per highlight** (card-per-highlight under chapter headings), with live preview in Settings.

### Fixed
- **Foldable Callout (`+` / `-`) Breakage on Raw Angle Brackets**: Escaped raw HTML-like tags (e.g. `<tag>`, `<div>`, `</script>`) and `==` inside highlight and note text so technical quotes or special symbols never break Obsidian Callouts in Live Preview.

## [1.6.1] - 2026-12-19

### Added
- **Multi-Language UI Switcher (6 Languages + Auto)**: Switch the entire settings panel, guidebook, and import modal instantly between Auto (Follow Obsidian), Simplified Chinese, English, Spanish, Japanese, French, and German—placed first in Settings.
- **Built-in Collapsible Quick Guidebook**: In-app quick-start guide right inside Settings, including a reminder to enable highlight numbering if you plan to auto-match external/handwritten notes in upcoming v2.0.0.

## [1.6.0] - 2026-12-19

### Added
- **Incremental Sync & Auto-Deduplication**: Re-importing a book updates the existing Markdown note in place, appending only new highlights right before your Book Review section while preserving all manual edits and skipping duplicates.
- **Flexible Custom Prefixes (Any Language)**: Shorthand prefix rules now support up to 12 characters—single letters (`Q`, `L`), multi-letter codes (`TODO`), Chinese or any non-ASCII keywords (`疑问`, `核心`), and emojis.
- **Native Highlight Color Fallback**: Automatically maps Kindle's native 4 highlight colors (Yellow, Pink, Blue, Orange) and Thorium Reader colors to your configured labels whenever no explicit prefix is written in the note.
- **Optional Highlight Numbering**: Add sequential (`[#1]`, `[#2]`) or per-prefix (`[Q1]`, `[L1]`) anchor badges to highlights to pair with handwritten paper notebooks or external notes (recommended for v2.0.0).
- **Release Quality & Attestation**: Automated GitHub build provenance attestation for all release assets (`main.js`, `manifest.json`, `styles.css`) and structured release notes.

### Improved
- **Newer Kindle App HTML Tolerance**: Whitespace- and case-tolerant inline style parsing (`font-size: 14pt`, `padding-top: 0.5em`, etc.).
- **Expanded Multi-Language Support**: Added Traditional Chinese, Korean, Russian, Dutch, Turkish, and Polish highlight/note/bookmark/location parsing.
- **Automatic GB18030 Encoding Fallback**: Automatically recovers legacy GBK/GB18030 Chinese `.txt`/`.html` exports when UTF-8 decoding produces replacement characters.

## [1.5.1] - 2026-12-19

### Fixed
- Hardened filename sanitization against long titles (>80 chars), control characters, `#^[]`, leading/trailing dots, and Windows reserved device names (`CON`, `PRN`, etc.).
- Added case-insensitive duplicate file checks and surfaced detailed error messages on import failure.

## [1.5.0] - 2026-12-19

### Added
- Full multi-reader support: Kindle Legacy & New HTML, Kindle USB `My Clippings.txt` (with shorthand parity and auto-deduplication), Readest (`.md`), Thorium Reader (`.annotation` JSON & `.html`), Onyx Boox (`.txt`), and plain text.
- Safe Markdown customization: YAML frontmatter Properties, Callout folding, pure Markdown label styles, multi-line-safe note formatting, and Live Markdown Preview in Settings.
