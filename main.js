"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const obsidian_1 = require("obsidian");
const DEFAULT_COLOR_MAP = [
    { letter: 'H', color: '#d38400', label: 'Highlight' },
    { letter: 'Q', color: '#c61700', label: 'Question' },
    { letter: 'L', color: '#7705a8', label: 'Logic' },
    { letter: 'N', color: '#063193', label: 'Note' },
    { letter: 'C', color: '#006225', label: 'Concept' },
    { letter: 'I', color: '#000000', label: 'Important' }
];
const DEFAULT_NATIVE_COLOR_MAP = {
    yellow: 'H',
    pink: 'Q',
    blue: 'N',
    orange: 'I'
};
const DEFAULT_SETTINGS = {
    language: 'auto',
    defaultFolder: '',
    openAfterImport: true,
    existingNoteBehavior: 'incremental',
    backupBeforeModify: true,
    splitClippingsByBook: false,
    includeFrontmatter: true,
    defaultTags: 'reading, highlights',
    notesHeading: 'Reading Notes',
    reviewHeading: 'Book Review',
    layoutMode: 'chapter-list',
    calloutType: 'Highlight',
    calloutFold: 'none',
    labelStyle: 'colored-html',
    noteStyle: 'highlight',
    highlightNumbering: 'none',
    highlightIcon: '🟨',
    noteIcon: '📝',
    useNativeColorFallback: true,
    nativeColorMap: { ...DEFAULT_NATIVE_COLOR_MAP },
    colorMap: DEFAULT_COLOR_MAP
};
const VALID_CALLOUT_FOLDS = ['none', 'open', 'closed'];
const VALID_LABEL_STYLES = ['colored-html', 'bold-markdown', 'tag', 'plain'];
const VALID_NOTE_STYLES = ['highlight', 'italic', 'bold', 'plain'];
const VALID_NUMBERING_MODES = ['none', 'sequential', 'by-label'];
const VALID_EXISTING_BEHAVIORS = ['incremental', 'overwrite-keep-review', 'create-copy'];
const VALID_LAYOUT_MODES = ['chapter-list', 'card-per-highlight'];
const VALID_LANGUAGES = ['auto', 'en', 'zh', 'es', 'ja', 'fr', 'de'];
const NATIVE_COLOR_KEYS = ['yellow', 'pink', 'blue', 'orange'];
const HIGHLIGHT_KEYWORDS = [
    'highlight',
    '标注',
    '標註',
    'ハイライト',
    'markierung',
    'surlignement',
    'subrayado',
    'evidenziazione',
    'destaque',
    '하이라이트',
    'выделение',
    'markering',
    'vurgu',
    'zaznaczenie'
];
const NOTE_KEYWORDS = [
    'note',
    '笔记',
    '筆記',
    'メモ',
    'notiz',
    'nota',
    '메모',
    'заметка',
    'notitie',
    'notunuz',
    'notatka'
];
const BOOKMARK_KEYWORDS = [
    'bookmark',
    '书签',
    '書籤',
    'ブックマーク',
    'lesezeichen',
    'signet',
    'marcador',
    'segnalibro',
    '북마크',
    'закладка',
    'bladwijzer',
    'yer işareti',
    'zakładka'
];
function cloneColorMap(rules) {
    return rules.map((r) => ({
        letter: r.letter,
        color: sanitizeHexColor(r.color),
        label: r.label
    }));
}
function sanitizeHexColor(color) {
    const trimmed = (color || '').trim();
    return /^#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?$/.test(trimmed) ? trimmed : '#d38400';
}
function escapeHtml(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function sanitizeCalloutType(raw) {
    const cleaned = (raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
    return cleaned || 'Highlight';
}
function sanitizeTag(raw) {
    return raw
        .trim()
        .replace(/^#+/, '')
        .replace(/\s+/g, '-')
        .replace(/[^\p{L}\p{N}_/-]/gu, '');
}
function yamlQuote(value) {
    const cleaned = value.replace(/\r?\n/g, ' ').trim();
    return `"${cleaned.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}
function sanitizeFileName(rawName) {
    let cleaned = (rawName || '')
        .replace(/\.(html?|txt|md|annotation|json)$/i, '')
        .replace(/\s*-\s*Notebook$/i, '')
        .replace(/[\u0000-\u001F\u007F]/g, ' ')
        .replace(/[\\/:*?"<>|#^\[\]]/g, '-')
        .replace(/\s+/g, ' ')
        .replace(/^[.\s-]+|[.\s]+$/g, '')
        .trim();
    // Guard against Windows reserved device names
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(cleaned)) {
        cleaned = `${cleaned}-notes`;
    }
    // Cap filename length safely to prevent OS ENAMETOOLONG (even for 3-byte CJK chars)
    if (cleaned.length > 80) {
        cleaned = cleaned.slice(0, 80).replace(/[.\s-]+$/g, '').trim();
    }
    return cleaned || 'Reading Notes';
}
function normalizeLines(text) {
    return text
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
}
function escapeRawHtmlTags(text) {
    // Escape raw HTML-like tags (e.g. <tag>, <div>, </p>) so they never break Obsidian Callouts or Live Preview folding
    return text.replace(/<(?=[a-zA-Z/!])/g, '&lt;');
}
function formatBlockquoteText(text, linePrefix = '>   ') {
    return normalizeLines(text)
        .map((line) => escapeRawHtmlTags(line))
        .join(`\n${linePrefix}`);
}
function formatNoteLines(noteText, noteIcon, style, linePrefix = '>   ') {
    const lines = normalizeLines(noteText);
    if (lines.length === 0)
        return '';
    const wrapLine = (line) => {
        const safeLine = escapeRawHtmlTags(line);
        switch (style) {
            case 'highlight':
                return `==${safeLine.replace(/==/g, '&#61;&#61;')}==`;
            case 'italic':
                return `*${safeLine}*`;
            case 'bold':
                return `**${safeLine}**`;
            case 'plain':
            default:
                return safeLine;
        }
    };
    return (lines
        .map((line, idx) => {
        const prefix = idx === 0 && noteIcon ? `${noteIcon} ` : '';
        return `${linePrefix}${wrapLine(`${prefix}${line}`)}`;
    })
        .join('\n') + '\n');
}
function containsAnyKeyword(text, keywords) {
    const lower = text.toLowerCase();
    return keywords.some((kw) => lower.includes(kw));
}
function extractLocationRange(metaLine) {
    // Matches "Location 123-125", "位置 #123-125", "Loc. 123", Korean/Russian/Dutch/Turkish/Polish, or "page 12"
    const locMatch = metaLine.match(/(?:location|loc\.?|位置|pos\.?|position|posizione|posição|posición|emplacement|위치|место|locatie|konum|lokalizacja)\s*#?(\d+)(?:\s*[-–]\s*(\d+))?/i);
    if (locMatch) {
        const start = parseInt(locMatch[1], 10);
        const end = locMatch[2] ? parseInt(locMatch[2], 10) : start;
        return { start, end };
    }
    const pageMatch = metaLine.match(/(?:page|p\.?|第|페이지|стр\.?|pagina|sayfa|strona)\s*(\d+)(?:\s*[-–]\s*(\d+))?/i);
    if (pageMatch) {
        const start = parseInt(pageMatch[1], 10);
        const end = pageMatch[2] ? parseInt(pageMatch[2], 10) : start;
        return { start, end };
    }
    return null;
}
function readFileText(file, encoding) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            var _a;
            if (typeof ((_a = e.target) === null || _a === void 0 ? void 0 : _a.result) === 'string') {
                resolve(e.target.result);
            }
            else {
                reject(new Error(`Unable to read ${file.name}`));
            }
        };
        reader.onerror = () => reject(new Error(`Failed reading ${file.name}`));
        reader.readAsText(file, encoding);
    });
}
async function readFileWithEncodingFallback(file) {
    const utf8Text = await readFileText(file, 'UTF-8');
    const utf8BadChars = (utf8Text.match(/\uFFFD/g) || []).length;
    if (utf8BadChars < 2) {
        return utf8Text;
    }
    try {
        const gbText = await readFileText(file, 'GB18030');
        const gbBadChars = (gbText.match(/\uFFFD/g) || []).length;
        return gbBadChars < utf8BadChars ? gbText : utf8Text;
    }
    catch (_a) {
        return utf8Text;
    }
}
function normalizeNativeColor(raw) {
    const lower = (raw || '').toLowerCase();
    if (!lower)
        return undefined;
    if (/(?:highlight_)?yellow|黄色|黄|#(?:ffeb|fff5|fff2|f5e|ffd5)/i.test(lower))
        return 'yellow';
    if (/(?:highlight_)?pink|(?:highlight_)?red|(?:highlight_)?purple|粉色|粉|红|紫|#(?:ffc|ffb|f8b|e91|ff8)/i.test(lower))
        return 'pink';
    if (/(?:highlight_)?blue|(?:highlight_)?cyan|(?:highlight_)?green|蓝色|蓝|绿|#(?:b3e|90c|64b|4fc|81c|a5d)/i.test(lower))
        return 'blue';
    if (/(?:highlight_)?orange|(?:highlight_)?amber|橙色|橙|#(?:ffcc|ffb7|ffa|ff9)/i.test(lower))
        return 'orange';
    return undefined;
}
function normalizeForDedup(text) {
    return (text || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/`\[[^\]]+\]`/g, ' ')
        .replace(/^>\s*/gm, ' ')
        .replace(/[*_=~`]/g, '')
        .replace(/[\s\u00A0]+/g, ' ')
        .trim()
        .toLowerCase();
}
function extractExistingNumberingState(existingContent) {
    const state = { seq: 0, byPrefix: {} };
    const seqRegex = /`\[#(\d+)\]`/g;
    let m;
    while ((m = seqRegex.exec(existingContent)) !== null) {
        const n = parseInt(m[1], 10);
        if (n > state.seq)
            state.seq = n;
    }
    const labelRegex = /`\[([^\s#\]]+?)(\d+)\]`/g;
    while ((m = labelRegex.exec(existingContent)) !== null) {
        const key = m[1].toUpperCase();
        const n = parseInt(m[2], 10);
        if (!state.byPrefix[key] || n > state.byPrefix[key]) {
            state.byPrefix[key] = n;
        }
    }
    return state;
}
function getTodayDateString() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}
function getBackupTimestamp() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mi = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${yyyy}${mm}${dd}-${hh}${mi}${ss}`;
}
class KindleTransformationPlugin extends obsidian_1.Plugin {
    constructor() {
        super(...arguments);
        this.settings = {
            ...DEFAULT_SETTINGS,
            nativeColorMap: { ...DEFAULT_NATIVE_COLOR_MAP },
            colorMap: cloneColorMap(DEFAULT_COLOR_MAP)
        };
    }
    async onload() {
        await this.loadSettings();
        this.addRibbonIcon('book', 'Kindle Transformation', () => {
            this.openFilePicker();
        });
        this.addCommand({
            id: 'run-kindle-import',
            name: 'Import Reading Notes (Kindle / Readest / Thorium / TXT / MD)',
            callback: () => {
                this.openFilePicker();
            }
        });
        this.addSettingTab(new KindleTransformationSettingTab(this.app, this));
    }
    async loadSettings() {
        const saved = await this.loadData();
        const validColorMap = saved && Array.isArray(saved.colorMap) && saved.colorMap.length > 0
            ? saved.colorMap
                .filter((item) => Boolean(item) &&
                typeof item.letter === 'string' &&
                typeof item.color === 'string' &&
                typeof item.label === 'string')
                .map((item) => ({
                letter: item.letter.trim().slice(0, 12),
                color: sanitizeHexColor(item.color),
                label: item.label.trim()
            }))
                .filter((item) => item.letter.length > 0)
            : cloneColorMap(DEFAULT_COLOR_MAP);
        const savedNative = (saved === null || saved === void 0 ? void 0 : saved.nativeColorMap) || {};
        const nativeColorMap = {
            yellow: typeof savedNative.yellow === 'string'
                ? savedNative.yellow.trim().slice(0, 12)
                : DEFAULT_NATIVE_COLOR_MAP.yellow,
            pink: typeof savedNative.pink === 'string'
                ? savedNative.pink.trim().slice(0, 12)
                : DEFAULT_NATIVE_COLOR_MAP.pink,
            blue: typeof savedNative.blue === 'string'
                ? savedNative.blue.trim().slice(0, 12)
                : DEFAULT_NATIVE_COLOR_MAP.blue,
            orange: typeof savedNative.orange === 'string'
                ? savedNative.orange.trim().slice(0, 12)
                : DEFAULT_NATIVE_COLOR_MAP.orange
        };
        const migratedBehavior = VALID_EXISTING_BEHAVIORS.includes(saved === null || saved === void 0 ? void 0 : saved.existingNoteBehavior)
            ? saved.existingNoteBehavior
            : typeof (saved === null || saved === void 0 ? void 0 : saved.updateExistingNotes) === 'boolean'
                ? saved.updateExistingNotes
                    ? 'incremental'
                    : 'create-copy'
                : DEFAULT_SETTINGS.existingNoteBehavior;
        this.settings = {
            language: VALID_LANGUAGES.includes(saved === null || saved === void 0 ? void 0 : saved.language) ? saved.language : DEFAULT_SETTINGS.language,
            defaultFolder: typeof (saved === null || saved === void 0 ? void 0 : saved.defaultFolder) === 'string' ? saved.defaultFolder : DEFAULT_SETTINGS.defaultFolder,
            openAfterImport: typeof (saved === null || saved === void 0 ? void 0 : saved.openAfterImport) === 'boolean' ? saved.openAfterImport : DEFAULT_SETTINGS.openAfterImport,
            existingNoteBehavior: migratedBehavior,
            backupBeforeModify: typeof (saved === null || saved === void 0 ? void 0 : saved.backupBeforeModify) === 'boolean'
                ? saved.backupBeforeModify
                : DEFAULT_SETTINGS.backupBeforeModify,
            splitClippingsByBook: typeof (saved === null || saved === void 0 ? void 0 : saved.splitClippingsByBook) === 'boolean'
                ? saved.splitClippingsByBook
                : DEFAULT_SETTINGS.splitClippingsByBook,
            includeFrontmatter: typeof (saved === null || saved === void 0 ? void 0 : saved.includeFrontmatter) === 'boolean' ? saved.includeFrontmatter : DEFAULT_SETTINGS.includeFrontmatter,
            defaultTags: typeof (saved === null || saved === void 0 ? void 0 : saved.defaultTags) === 'string' ? saved.defaultTags : DEFAULT_SETTINGS.defaultTags,
            notesHeading: typeof (saved === null || saved === void 0 ? void 0 : saved.notesHeading) === 'string' ? saved.notesHeading : DEFAULT_SETTINGS.notesHeading,
            reviewHeading: typeof (saved === null || saved === void 0 ? void 0 : saved.reviewHeading) === 'string' ? saved.reviewHeading : DEFAULT_SETTINGS.reviewHeading,
            layoutMode: VALID_LAYOUT_MODES.includes(saved === null || saved === void 0 ? void 0 : saved.layoutMode) ? saved.layoutMode : DEFAULT_SETTINGS.layoutMode,
            calloutType: typeof (saved === null || saved === void 0 ? void 0 : saved.calloutType) === 'string'
                ? sanitizeCalloutType(saved.calloutType)
                : DEFAULT_SETTINGS.calloutType,
            calloutFold: VALID_CALLOUT_FOLDS.includes(saved === null || saved === void 0 ? void 0 : saved.calloutFold) ? saved.calloutFold : DEFAULT_SETTINGS.calloutFold,
            labelStyle: VALID_LABEL_STYLES.includes(saved === null || saved === void 0 ? void 0 : saved.labelStyle) ? saved.labelStyle : DEFAULT_SETTINGS.labelStyle,
            noteStyle: VALID_NOTE_STYLES.includes(saved === null || saved === void 0 ? void 0 : saved.noteStyle) ? saved.noteStyle : DEFAULT_SETTINGS.noteStyle,
            highlightNumbering: VALID_NUMBERING_MODES.includes(saved === null || saved === void 0 ? void 0 : saved.highlightNumbering)
                ? saved.highlightNumbering
                : DEFAULT_SETTINGS.highlightNumbering,
            highlightIcon: typeof (saved === null || saved === void 0 ? void 0 : saved.highlightIcon) === 'string' ? saved.highlightIcon : DEFAULT_SETTINGS.highlightIcon,
            noteIcon: typeof (saved === null || saved === void 0 ? void 0 : saved.noteIcon) === 'string' ? saved.noteIcon : DEFAULT_SETTINGS.noteIcon,
            useNativeColorFallback: typeof (saved === null || saved === void 0 ? void 0 : saved.useNativeColorFallback) === 'boolean'
                ? saved.useNativeColorFallback
                : DEFAULT_SETTINGS.useNativeColorFallback,
            nativeColorMap,
            colorMap: validColorMap.length > 0 ? validColorMap : cloneColorMap(DEFAULT_COLOR_MAP)
        };
    }
    async saveSettings() {
        await this.saveData(this.settings);
    }
    async ensureFolderExists(folderPath) {
        const normalized = (0, obsidian_1.normalizePath)(folderPath.replace(/^\/+|\/+$/g, ''));
        if (!normalized || normalized === '.')
            return;
        const segments = normalized.split('/');
        let current = '';
        for (const segment of segments) {
            current = current ? `${current}/${segment}` : segment;
            if (!this.app.vault.getAbstractFileByPath(current)) {
                await this.app.vault.createFolder(current);
            }
        }
    }
    findExistingFile(candidatePath) {
        const direct = this.app.vault.getAbstractFileByPath(candidatePath);
        if (direct instanceof obsidian_1.TFile)
            return direct;
        const lowerCandidate = candidatePath.toLowerCase();
        return this.app.vault.getFiles().find((f) => f.path.toLowerCase() === lowerCandidate) || null;
    }
    mergeDocumentIntoContent(existingContent, doc) {
        const normalizedExisting = normalizeForDedup(existingContent);
        const seenInBatch = new Set();
        const newHighlights = [];
        let skipped = 0;
        for (const item of doc.highlights) {
            const fp = normalizeForDedup(item.text);
            if (!fp)
                continue;
            const isDup = seenInBatch.has(fp) ||
                (fp.length >= 6 ? normalizedExisting.includes(fp) : normalizedExisting.split('\n').includes(fp));
            if (isDup) {
                skipped++;
                continue;
            }
            seenInBatch.add(fp);
            newHighlights.push(item);
        }
        if (newHighlights.length === 0) {
            return { merged: existingContent, added: 0, skipped };
        }
        const numberingState = extractExistingNumberingState(existingContent);
        const appendedBlocks = this.renderChapterBlocks(newHighlights, numberingState);
        let merged = existingContent;
        const reviewHeading = this.settings.reviewHeading.trim();
        if (reviewHeading) {
            const escapedHeading = reviewHeading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const reviewRegex = new RegExp(`(\\r?\\n|^)##\\s+${escapedHeading}\\s*(?:\\r?\\n|$)`);
            const match = merged.match(reviewRegex);
            if (match && typeof match.index === 'number') {
                const before = merged.slice(0, match.index).replace(/\s+$/, '');
                const after = merged.slice(match.index).replace(/^\r?\n+/, '');
                merged = `${before}\n${appendedBlocks}\n${after}`;
            }
            else {
                merged = `${merged.replace(/\s+$/, '')}\n${appendedBlocks}`;
            }
        }
        else {
            merged = `${merged.replace(/\s+$/, '')}\n${appendedBlocks}`;
        }
        // Update YAML frontmatter highlights count & updated date if present
        if (/^---\r?\n[\s\S]*?\r?\n---/.test(merged)) {
            merged = merged.replace(/^(---\r?\n[\s\S]*?\r?\n---)/, (fmBlock) => {
                let nextFm = fmBlock;
                if (/^highlights:\s*\d+/m.test(nextFm)) {
                    nextFm = nextFm.replace(/^highlights:\s*(\d+)/m, (_full, oldNum) => {
                        return `highlights: ${parseInt(oldNum, 10) + newHighlights.length}`;
                    });
                }
                const today = getTodayDateString();
                if (/^updated:\s*.+/m.test(nextFm)) {
                    nextFm = nextFm.replace(/^updated:\s*.+/m, `updated: ${today}`);
                }
                else if (/^imported:\s*.+/m.test(nextFm)) {
                    nextFm = nextFm.replace(/^(imported:\s*.+)/m, `$1\nupdated: ${today}`);
                }
                return nextFm;
            });
        }
        return { merged, added: newHighlights.length, skipped };
    }
    overwritePreservingReview(existingContent, doc) {
        const freshMarkdown = this.renderMarkdown(doc);
        const reviewHeading = this.settings.reviewHeading.trim();
        if (!reviewHeading) {
            return freshMarkdown;
        }
        const escapedHeading = reviewHeading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const reviewRegex = new RegExp(`(\\r?\\n|^)##\\s+${escapedHeading}\\s*(?:\\r?\\n|$)`);
        const existingMatch = existingContent.match(reviewRegex);
        if (!existingMatch || typeof existingMatch.index !== 'number') {
            return freshMarkdown;
        }
        const preservedReview = existingContent.slice(existingMatch.index).replace(/^\r?\n+/, '');
        const freshMatch = freshMarkdown.match(reviewRegex);
        if (freshMatch && typeof freshMatch.index === 'number') {
            const freshBefore = freshMarkdown.slice(0, freshMatch.index).replace(/\s+$/, '');
            return `${freshBefore}\n\n${preservedReview}`;
        }
        return `${freshMarkdown.replace(/\s+$/, '')}\n\n${preservedReview}`;
    }
    async createBackupCopy(existingFile, existingContent) {
        if (!this.settings.backupBeforeModify)
            return null;
        try {
            const parentPath = existingFile.parent && existingFile.parent.path !== '/' ? existingFile.parent.path : '';
            const backupFolder = parentPath ? (0, obsidian_1.normalizePath)(`${parentPath}/_kt-backups`) : '_kt-backups';
            await this.ensureFolderExists(backupFolder);
            const backupPath = (0, obsidian_1.normalizePath)(`${backupFolder}/${existingFile.basename}_${getBackupTimestamp()}.md`);
            await this.app.vault.create(backupPath, existingContent);
            return backupPath;
        }
        catch (err) {
            console.error('[Kindle Transformation] Backup failed:', err);
            return null;
        }
    }
    getStrings() {
        return I18N[resolveLanguage(this.settings.language)];
    }
    openFilePicker() {
        new TransformationModal(this.app, this.getStrings(), async (files) => {
            let createdNoteCount = 0;
            let updatedNoteCount = 0;
            let overwrittenNoteCount = 0;
            let backupCount = 0;
            let totalAdded = 0;
            let totalSkipped = 0;
            let lastTouchedFile = null;
            const folderPath = this.settings.defaultFolder.trim().replace(/^\/+|\/+$/g, '');
            if (folderPath) {
                await this.ensureFolderExists(folderPath);
            }
            for (const file of files) {
                try {
                    const docs = this.parseReadingDocuments(file.content, file.name);
                    const nonEmptyDocs = docs.filter((d) => d.highlights.length > 0);
                    if (nonEmptyDocs.length === 0) {
                        new obsidian_1.Notice(`⚠️ No highlights found in "${file.name}".`);
                        continue;
                    }
                    const pathExists = (candidate) => {
                        if (this.app.vault.getAbstractFileByPath(candidate))
                            return true;
                        const lowerCandidate = candidate.toLowerCase();
                        return this.app.vault.getFiles().some((f) => f.path.toLowerCase() === lowerCandidate);
                    };
                    for (const parsed of nonEmptyDocs) {
                        const baseName = sanitizeFileName(parsed.bookTitle || file.name);
                        let finalFileName = `${baseName}.md`;
                        let finalPath = folderPath
                            ? (0, obsidian_1.normalizePath)(`${folderPath}/${finalFileName}`)
                            : (0, obsidian_1.normalizePath)(finalFileName);
                        const existingFile = this.settings.existingNoteBehavior !== 'create-copy' ? this.findExistingFile(finalPath) : null;
                        if (existingFile) {
                            const existingContent = await this.app.vault.read(existingFile);
                            lastTouchedFile = existingFile;
                            if (this.settings.existingNoteBehavior === 'overwrite-keep-review') {
                                const rebuilt = this.overwritePreservingReview(existingContent, parsed);
                                if (rebuilt !== existingContent) {
                                    const backupPath = await this.createBackupCopy(existingFile, existingContent);
                                    if (backupPath)
                                        backupCount++;
                                    await this.app.vault.modify(existingFile, rebuilt);
                                    overwrittenNoteCount++;
                                    totalAdded += parsed.highlights.length;
                                }
                                continue;
                            }
                            const { merged, added, skipped } = this.mergeDocumentIntoContent(existingContent, parsed);
                            totalSkipped += skipped;
                            if (added > 0) {
                                const backupPath = await this.createBackupCopy(existingFile, existingContent);
                                if (backupPath)
                                    backupCount++;
                                await this.app.vault.modify(existingFile, merged);
                                updatedNoteCount++;
                                totalAdded += added;
                            }
                            continue;
                        }
                        const markdown = this.renderMarkdown(parsed);
                        let count = 1;
                        while (pathExists(finalPath)) {
                            finalFileName = `${baseName} (${count}).md`;
                            finalPath = folderPath
                                ? (0, obsidian_1.normalizePath)(`${folderPath}/${finalFileName}`)
                                : (0, obsidian_1.normalizePath)(finalFileName);
                            count++;
                        }
                        const created = await this.app.vault.create(finalPath, markdown);
                        lastTouchedFile = created;
                        createdNoteCount++;
                        totalAdded += parsed.highlights.length;
                    }
                }
                catch (e) {
                    const errMsg = e instanceof Error ? e.message : String(e);
                    new obsidian_1.Notice(`⚠️ Failed to import "${file.name}": ${errMsg}`);
                    console.error('[Kindle Transformation]', e);
                }
            }
            if (createdNoteCount > 0 || updatedNoteCount > 0 || overwrittenNoteCount > 0) {
                const dupNote = totalSkipped > 0 ? ` (${totalSkipped} duplicates skipped)` : '';
                const backupNote = backupCount > 0 ? ' · Backup saved in _kt-backups/' : '';
                if (createdNoteCount === 1 && updatedNoteCount === 0 && overwrittenNoteCount === 0 && lastTouchedFile) {
                    new obsidian_1.Notice(`✨ Imported ${totalAdded} highlights to: ${lastTouchedFile.path}`);
                }
                else if (overwrittenNoteCount === 1 && createdNoteCount === 0 && updatedNoteCount === 0 && lastTouchedFile) {
                    new obsidian_1.Notice(`✨ Rebuilt ${totalAdded} highlights (Book Review preserved): ${lastTouchedFile.path}${backupNote}`);
                }
                else if (updatedNoteCount === 1 && createdNoteCount === 0 && overwrittenNoteCount === 0 && lastTouchedFile) {
                    new obsidian_1.Notice(`✨ Appended ${totalAdded} new highlights to: ${lastTouchedFile.path}${dupNote}${backupNote}`);
                }
                else {
                    const summaryParts = [];
                    if (createdNoteCount > 0)
                        summaryParts.push(`${createdNoteCount} created`);
                    if (updatedNoteCount > 0)
                        summaryParts.push(`${updatedNoteCount} updated`);
                    if (overwrittenNoteCount > 0)
                        summaryParts.push(`${overwrittenNoteCount} rebuilt`);
                    new obsidian_1.Notice(`✨ Synced ${totalAdded} highlights (${summaryParts.join(', ')})${dupNote}${backupNote}.`);
                }
                if (this.settings.openAfterImport && lastTouchedFile) {
                    await this.app.workspace.getLeaf(false).openFile(lastTouchedFile);
                }
            }
            else if (totalSkipped > 0 && lastTouchedFile) {
                new obsidian_1.Notice(`✅ Already up to date (${totalSkipped} duplicates skipped).`);
                if (this.settings.openAfterImport) {
                    await this.app.workspace.getLeaf(false).openFile(lastTouchedFile);
                }
            }
        }).open();
    }
    parseReadingDocuments(content, fileName) {
        const trimmed = content.trim();
        const lowerName = fileName.toLowerCase();
        if (lowerName.endsWith('.annotation') ||
            lowerName.endsWith('.json') ||
            (trimmed.startsWith('{') && trimmed.includes('"AnnotationSet"'))) {
            return [this.parseThoriumAnnotationJson(content, fileName)];
        }
        if (lowerName.endsWith('.html') || lowerName.endsWith('.htm') || /^<!doctype html|<html\b/i.test(trimmed)) {
            return [this.parseKindleHTML(content, fileName)];
        }
        if (trimmed.includes('==========')) {
            return this.parseKindleClippings(content, fileName, this.settings.splitClippingsByBook);
        }
        if (trimmed.includes('-------------------') &&
            (/【(?:笔记|Note|标注|Highlight)】/i.test(trimmed) || /\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed))) {
            return [this.parseBooxTxt(content, fileName)];
        }
        if (lowerName.endsWith('.md') || /^#{1,6}\s+|^>\s+/m.test(trimmed)) {
            return [this.parseMarkdownHighlights(content, fileName)];
        }
        return [this.parseGenericPlainText(content, fileName)];
    }
    parseReadingFile(content, fileName) {
        const docs = this.parseReadingDocuments(content, fileName);
        return (docs[0] || {
            source: 'Unknown',
            bookTitle: sanitizeFileName(fileName),
            author: '',
            highlights: []
        });
    }
    parseThoriumAnnotationJson(jsonText, fileName) {
        var _a, _b, _c, _d, _e, _f, _g;
        const data = JSON.parse(jsonText);
        const about = (data === null || data === void 0 ? void 0 : data.about) || {};
        const rawTitle = (typeof about['dc:title'] === 'string' && about['dc:title']) ||
            (typeof (data === null || data === void 0 ? void 0 : data.title) === 'string' && data.title) ||
            sanitizeFileName(fileName);
        let author = '';
        if (Array.isArray(about['dc:creator'])) {
            author = about['dc:creator'].filter((v) => typeof v === 'string').join(', ');
        }
        else if (typeof about['dc:creator'] === 'string') {
            author = about['dc:creator'];
        }
        const items = Array.isArray(data === null || data === void 0 ? void 0 : data.items) ? data.items : [];
        const highlights = [];
        for (const item of items) {
            if (!item || typeof item !== 'object')
                continue;
            if (item.motivation === 'bookmarking')
                continue;
            let highlightText = '';
            const selectors = Array.isArray((_a = item === null || item === void 0 ? void 0 : item.target) === null || _a === void 0 ? void 0 : _a.selector)
                ? item.target.selector
                : ((_b = item === null || item === void 0 ? void 0 : item.target) === null || _b === void 0 ? void 0 : _b.selector)
                    ? [item.target.selector]
                    : [];
            for (const sel of selectors) {
                if (sel && sel.type === 'TextQuoteSelector' && typeof sel.exact === 'string') {
                    highlightText = sel.exact.trim();
                    break;
                }
            }
            let noteText = '';
            if (typeof ((_c = item === null || item === void 0 ? void 0 : item.body) === null || _c === void 0 ? void 0 : _c.value) === 'string') {
                noteText = item.body.value.trim();
            }
            else if (Array.isArray(item === null || item === void 0 ? void 0 : item.body)) {
                noteText = item.body
                    .map((b) => (typeof (b === null || b === void 0 ? void 0 : b.value) === 'string' ? b.value.trim() : ''))
                    .filter(Boolean)
                    .join('\n');
            }
            // If Thorium annotation has a tag and user didn't already put a prefix in noteText, preserve it cleanly
            if (!noteText && typeof ((_d = item === null || item === void 0 ? void 0 : item.body) === null || _d === void 0 ? void 0 : _d.tag) === 'string' && item.body.tag.trim()) {
                noteText = item.body.tag.trim();
            }
            let chapter = '';
            const headings = (_f = (_e = item === null || item === void 0 ? void 0 : item.target) === null || _e === void 0 ? void 0 : _e.meta) === null || _f === void 0 ? void 0 : _f.headings;
            if (Array.isArray(headings) && headings.length > 0) {
                const first = headings[0];
                chapter = typeof first === 'string' ? first.trim() : typeof (first === null || first === void 0 ? void 0 : first.txt) === 'string' ? first.txt.trim() : '';
            }
            else if (typeof headings === 'string') {
                chapter = headings.trim();
            }
            const rawColor = typeof ((_g = item === null || item === void 0 ? void 0 : item.body) === null || _g === void 0 ? void 0 : _g.color) === 'string' ? item.body.color : '';
            const color = normalizeNativeColor(rawColor);
            if (highlightText) {
                highlights.push({
                    chapter,
                    text: highlightText,
                    note: noteText,
                    color
                });
            }
            else if (noteText) {
                highlights.push({
                    chapter,
                    text: noteText,
                    note: '',
                    color
                });
            }
        }
        return {
            source: 'Thorium Reader',
            bookTitle: rawTitle.trim() || sanitizeFileName(fileName),
            author: author.trim(),
            highlights
        };
    }
    parseKindleHTML(htmlString, fileName) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t;
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlString, 'text/html');
        const highlights = [];
        const isLegacyFormat = doc.querySelector('.bodyContainer') !== null;
        if (isLegacyFormat) {
            const bookTitle = ((_b = (_a = doc.querySelector('.bookTitle')) === null || _a === void 0 ? void 0 : _a.textContent) === null || _b === void 0 ? void 0 : _b.trim()) || sanitizeFileName(fileName);
            const author = ((_d = (_c = doc.querySelector('.authors')) === null || _c === void 0 ? void 0 : _c.textContent) === null || _d === void 0 ? void 0 : _d.trim()) || '';
            const elements = Array.from(doc.querySelectorAll('.sectionHeading, .noteHeading, .noteText'));
            let currentChapter = '';
            for (let i = 0; i < elements.length; i++) {
                const el = elements[i];
                if (el.classList.contains('sectionHeading')) {
                    currentChapter = ((_e = el.textContent) === null || _e === void 0 ? void 0 : _e.trim()) || 'Untitled Section';
                }
                else if (el.classList.contains('noteHeading')) {
                    const headingText = ((_f = el.textContent) === null || _f === void 0 ? void 0 : _f.trim()) || '';
                    const highlightSpan = el.querySelector('span[class*="highlight_"]');
                    const hasHighlightSpan = highlightSpan !== null;
                    const isHighlight = hasHighlightSpan || containsAnyKeyword(headingText, HIGHLIGHT_KEYWORDS);
                    const isStandaloneNote = !isHighlight && containsAnyKeyword(headingText, NOTE_KEYWORDS);
                    if (isHighlight) {
                        const textEl = elements[i + 1];
                        const highlightText = (textEl === null || textEl === void 0 ? void 0 : textEl.classList.contains('noteText')) ? ((_g = textEl.textContent) === null || _g === void 0 ? void 0 : _g.trim()) || '' : '';
                        if (!highlightText)
                            continue;
                        const color = normalizeNativeColor(((highlightSpan === null || highlightSpan === void 0 ? void 0 : highlightSpan.getAttribute('class')) || '') + ' ' + headingText);
                        let rawNote = '';
                        const nextHeading = elements[i + 2];
                        if (nextHeading &&
                            nextHeading.classList.contains('noteHeading') &&
                            containsAnyKeyword(nextHeading.textContent || '', NOTE_KEYWORDS) &&
                            !nextHeading.querySelector('span[class*="highlight_"]')) {
                            const noteTextEl = elements[i + 3];
                            if (noteTextEl === null || noteTextEl === void 0 ? void 0 : noteTextEl.classList.contains('noteText')) {
                                rawNote = ((_h = noteTextEl.textContent) === null || _h === void 0 ? void 0 : _h.trim()) || '';
                                i += 2;
                            }
                        }
                        highlights.push({
                            chapter: currentChapter,
                            text: highlightText,
                            note: rawNote,
                            color
                        });
                        i++;
                    }
                    else if (isStandaloneNote) {
                        const noteTextEl = elements[i + 1];
                        const noteText = (noteTextEl === null || noteTextEl === void 0 ? void 0 : noteTextEl.classList.contains('noteText')) ? ((_j = noteTextEl.textContent) === null || _j === void 0 ? void 0 : _j.trim()) || '' : '';
                        if (noteText) {
                            highlights.push({
                                chapter: currentChapter,
                                text: noteText,
                                note: ''
                            });
                            i++;
                        }
                    }
                }
            }
            return {
                source: 'Kindle HTML',
                bookTitle,
                author,
                highlights
            };
        }
        // Newer Kindle app HTML export format (whitespace/case-tolerant inline style matching)
        const styleMatches = (el, pattern) => pattern.test(el.getAttribute('style') || '');
        const allStyledDivs = Array.from(doc.querySelectorAll('div[style]'));
        const newFormatBlocks = allStyledDivs.filter((el) => styleMatches(el, /font-size\s*:\s*14pt/i) || styleMatches(el, /padding-top\s*:\s*0\.5em/i));
        if (newFormatBlocks.length > 0) {
            const titleEl = allStyledDivs.find((el) => styleMatches(el, /font-size\s*:\s*(?:20|18)pt/i)) || doc.querySelector('h1');
            const bookTitle = ((_k = titleEl === null || titleEl === void 0 ? void 0 : titleEl.textContent) === null || _k === void 0 ? void 0 : _k.trim()) || sanitizeFileName(fileName);
            const authorEl = allStyledDivs.find((el) => styleMatches(el, /font-size\s*:\s*16pt/i)) || doc.querySelector('h2');
            const author = ((_l = authorEl === null || authorEl === void 0 ? void 0 : authorEl.textContent) === null || _l === void 0 ? void 0 : _l.trim()) || '';
            let currentChapter = '';
            newFormatBlocks.forEach((block) => {
                var _a, _b, _c;
                if (styleMatches(block, /font-size\s*:\s*14pt/i)) {
                    currentChapter = ((_a = block.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || 'Untitled Section';
                }
                else if (styleMatches(block, /padding-top\s*:\s*0\.5em/i)) {
                    const childDivs = Array.from(block.querySelectorAll('div[style]'));
                    const highlightEl = childDivs.find((el) => styleMatches(el, /font-size\s*:\s*12pt/i));
                    const noteEl = childDivs.find((el) => styleMatches(el, /font-size\s*:\s*11pt/i));
                    const highlightText = ((_b = highlightEl === null || highlightEl === void 0 ? void 0 : highlightEl.textContent) === null || _b === void 0 ? void 0 : _b.trim()) || '';
                    if (highlightText) {
                        const color = normalizeNativeColor((block.getAttribute('style') || '') + ' ' + ((highlightEl === null || highlightEl === void 0 ? void 0 : highlightEl.getAttribute('style')) || ''));
                        highlights.push({
                            chapter: currentChapter,
                            text: highlightText,
                            note: ((_c = noteEl === null || noteEl === void 0 ? void 0 : noteEl.textContent) === null || _c === void 0 ? void 0 : _c.trim()) || '',
                            color
                        });
                    }
                }
            });
            return {
                source: 'Kindle HTML',
                bookTitle,
                author,
                highlights
            };
        }
        // Fallback for Thorium Reader HTML / generic reading HTML exports (blockquote-based)
        const bookTitle = ((_o = (_m = doc.querySelector('h1')) === null || _m === void 0 ? void 0 : _m.textContent) === null || _o === void 0 ? void 0 : _o.trim()) ||
            ((_q = (_p = doc.querySelector('title')) === null || _p === void 0 ? void 0 : _p.textContent) === null || _q === void 0 ? void 0 : _q.trim()) ||
            sanitizeFileName(fileName);
        let currentChapter = '';
        const nodes = Array.from(doc.querySelectorAll('h2, h3, blockquote'));
        for (const node of nodes) {
            const tag = node.tagName.toLowerCase();
            if (tag === 'h2' || tag === 'h3') {
                currentChapter = ((_r = node.textContent) === null || _r === void 0 ? void 0 : _r.trim()) || '';
            }
            else if (tag === 'blockquote') {
                const quoteText = ((_s = node.textContent) === null || _s === void 0 ? void 0 : _s.trim()) || '';
                if (!quoteText)
                    continue;
                let noteText = '';
                const nextSibling = node.nextElementSibling;
                if (nextSibling && (nextSibling.tagName.toLowerCase() === 'p' || nextSibling.tagName.toLowerCase() === 'div')) {
                    const candidate = ((_t = nextSibling.textContent) === null || _t === void 0 ? void 0 : _t.trim()) || '';
                    if (candidate && candidate.length < 2000) {
                        noteText = candidate.replace(/^(?:Note|Comment|笔记|批注)[:：]\s*/i, '').trim();
                    }
                }
                highlights.push({
                    chapter: currentChapter,
                    text: quoteText,
                    note: noteText
                });
            }
        }
        return {
            source: 'Thorium / HTML Export',
            bookTitle,
            author: '',
            highlights
        };
    }
    parseKindleClippings(text, fileName, splitByBook) {
        const rawEntries = text.split(/={5,}/g);
        const buckets = new Map();
        for (const raw of rawEntries) {
            const lines = raw
                .replace(/\uFEFF/g, '')
                .replace(/\r\n/g, '\n')
                .split('\n')
                .map((l) => l.trim())
                .filter((l) => l.length > 0);
            if (lines.length < 3)
                continue;
            const headerLine = lines[0];
            const metaLine = lines[1];
            const bodyText = lines.slice(2).join('\n').trim();
            if (!bodyText)
                continue;
            // Skip bookmarks without meaningful content
            if (containsAnyKeyword(metaLine, BOOKMARK_KEYWORDS) && !containsAnyKeyword(metaLine, HIGHLIGHT_KEYWORDS)) {
                continue;
            }
            let bookName = headerLine;
            let bookAuthor = '';
            const authorMatch = headerLine.match(/^(.*)\(([^()]+)\)\s*$/);
            if (authorMatch) {
                bookName = authorMatch[1].trim();
                bookAuthor = authorMatch[2].trim();
            }
            if (!buckets.has(bookName)) {
                buckets.set(bookName, { title: bookName, author: bookAuthor, items: [] });
            }
            const bucket = buckets.get(bookName);
            if (!bucket.author && bookAuthor) {
                bucket.author = bookAuthor;
            }
            const loc = extractLocationRange(metaLine);
            const isNote = containsAnyKeyword(metaLine, NOTE_KEYWORDS) && !containsAnyKeyword(metaLine, HIGHLIGHT_KEYWORDS);
            if (isNote) {
                // Find matching highlight in this book: prefer overlapping/adjacent location, fallback to latest highlight without note
                let matchedIndex = -1;
                for (let idx = bucket.items.length - 1; idx >= 0; idx--) {
                    const candidate = bucket.items[idx];
                    if (loc && candidate.loc) {
                        const withinRange = loc.start >= candidate.loc.start - 5 && loc.start <= candidate.loc.end + 5;
                        if (withinRange) {
                            matchedIndex = idx;
                            break;
                        }
                    }
                    else if (!candidate.note) {
                        matchedIndex = idx;
                        break;
                    }
                }
                if (matchedIndex === -1 && bucket.items.length > 0 && !bucket.items[bucket.items.length - 1].note) {
                    matchedIndex = bucket.items.length - 1;
                }
                if (matchedIndex !== -1) {
                    const target = bucket.items[matchedIndex];
                    target.note = target.note ? `${target.note}\n${bodyText}` : bodyText;
                }
                else {
                    // Standalone note with no preceding highlight
                    bucket.items.push({
                        chapter: bookName,
                        text: bodyText,
                        note: '',
                        loc
                    });
                }
            }
            else {
                // Auto-deduplicate overlapping re-highlights (Kindle saves partial drag adjustments in My Clippings.txt)
                const prev = bucket.items[bucket.items.length - 1];
                if (prev) {
                    const sameOrCloseLoc = !loc || !prev.loc || (loc.start <= prev.loc.end + 3 && loc.end >= prev.loc.start - 3);
                    if (sameOrCloseLoc && (bodyText.includes(prev.text) || prev.text.includes(bodyText))) {
                        if (bodyText.length >= prev.text.length) {
                            prev.text = bodyText;
                            prev.loc = loc || prev.loc;
                        }
                        continue;
                    }
                }
                bucket.items.push({
                    chapter: bookName,
                    text: bodyText,
                    note: '',
                    loc
                });
            }
        }
        const allBooks = Array.from(buckets.values()).filter((b) => b.items.length > 0);
        if (allBooks.length === 0) {
            return [
                {
                    source: 'Kindle Clippings (.txt)',
                    bookTitle: sanitizeFileName(fileName),
                    author: '',
                    highlights: []
                }
            ];
        }
        if (splitByBook || allBooks.length === 1) {
            return allBooks.map((book) => ({
                source: 'Kindle Clippings (.txt)',
                bookTitle: book.title,
                author: book.author,
                highlights: book.items.map((item) => ({
                    chapter: 'Highlights',
                    text: item.text,
                    note: item.note
                }))
            }));
        }
        // Combined mode: each book becomes a clean chapter/callout section
        const combinedHighlights = [];
        for (const book of allBooks) {
            for (const item of book.items) {
                combinedHighlights.push({
                    chapter: book.title,
                    text: item.text,
                    note: item.note
                });
            }
        }
        return [
            {
                source: 'Kindle Clippings (.txt)',
                bookTitle: sanitizeFileName(fileName),
                author: '',
                highlights: combinedHighlights
            }
        ];
    }
    parseBooxTxt(text, fileName) {
        var _a;
        const cleaned = text.replace(/\uFEFF/g, '').replace(/\r\n/g, '\n');
        const firstLine = ((_a = cleaned.split('\n')[0]) === null || _a === void 0 ? void 0 : _a.trim()) || '';
        let bookTitle = sanitizeFileName(fileName);
        let author = '';
        const titleMatch = firstLine.match(/<<(.+?)>>|《(.+?)》/);
        if (titleMatch) {
            bookTitle = (titleMatch[1] || titleMatch[2] || bookTitle).trim();
        }
        const blocks = cleaned.split(/-{5,}/g);
        const highlights = [];
        let currentChapter = '';
        for (const block of blocks) {
            const lines = block
                .split('\n')
                .map((l) => l.trim())
                .filter((l) => l.length > 0);
            if (lines.length === 0)
                continue;
            const filtered = lines.filter((l) => !/^读书笔记|^Reading Notes/i.test(l) &&
                !/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(l) &&
                !/^(Page|页码|页)\s*\d+/i.test(l));
            if (filtered.length === 0)
                continue;
            const highlightParts = [];
            const noteParts = [];
            let inNote = false;
            for (const line of filtered) {
                if (/^(?:作者|Author)[:：]\s*/i.test(line)) {
                    author = line.replace(/^(?:作者|Author)[:：]\s*/i, '').trim();
                    continue;
                }
                if (/^【(?:笔记|Note)】/i.test(line)) {
                    inNote = true;
                    const rest = line.replace(/^【(?:笔记|Note)】\s*/i, '').trim();
                    if (rest)
                        noteParts.push(rest);
                    continue;
                }
                if (/^【(?:标注|Highlight)】/i.test(line)) {
                    inNote = false;
                    const rest = line.replace(/^【(?:标注|Highlight)】\s*/i, '').trim();
                    if (rest)
                        highlightParts.push(rest);
                    continue;
                }
                if (/^Chapter\s+|^第.{1,8}[章节回部]/i.test(line) && highlightParts.length === 0) {
                    currentChapter = line;
                    continue;
                }
                if (inNote) {
                    noteParts.push(line);
                }
                else {
                    highlightParts.push(line);
                }
            }
            const highlightText = highlightParts.join('\n').trim();
            if (highlightText) {
                highlights.push({
                    chapter: currentChapter,
                    text: highlightText,
                    note: noteParts.join('\n').trim()
                });
            }
        }
        return {
            source: 'Onyx Boox',
            bookTitle,
            author,
            highlights
        };
    }
    parseMarkdownHighlights(text, fileName) {
        const lines = text.replace(/\uFEFF/g, '').replace(/\r\n/g, '\n').split('\n');
        const highlights = [];
        let bookTitle = '';
        let author = '';
        let currentChapter = '';
        let pendingQuote = [];
        let inFrontmatter = false;
        let lastHighlightAcceptsNote = false;
        const flushQuote = () => {
            if (pendingQuote.length > 0) {
                const combined = pendingQuote.join('\n').trim();
                if (combined) {
                    highlights.push({
                        chapter: currentChapter,
                        text: combined,
                        note: ''
                    });
                    lastHighlightAcceptsNote = true;
                }
                pendingQuote = [];
            }
        };
        for (let i = 0; i < lines.length; i++) {
            const rawLine = lines[i];
            const trimmed = rawLine.trim();
            if (i === 0 && trimmed === '---') {
                inFrontmatter = true;
                continue;
            }
            if (inFrontmatter) {
                if (trimmed === '---') {
                    inFrontmatter = false;
                    continue;
                }
                const titleFm = trimmed.match(/^title\s*:\s*["']?(.+?)["']?$/i);
                if (titleFm)
                    bookTitle = titleFm[1].trim();
                const authorFm = trimmed.match(/^author\s*:\s*["']?(.+?)["']?$/i);
                if (authorFm)
                    author = authorFm[1].trim();
                continue;
            }
            if (!trimmed) {
                if (pendingQuote.length > 0) {
                    flushQuote();
                }
                else if (highlights.length > 0 && highlights[highlights.length - 1].note) {
                    lastHighlightAcceptsNote = false;
                }
                continue;
            }
            const h1Match = trimmed.match(/^#\s+(.+)$/);
            if (h1Match && !bookTitle) {
                flushQuote();
                bookTitle = h1Match[1].trim();
                lastHighlightAcceptsNote = false;
                continue;
            }
            const headingMatch = trimmed.match(/^#{2,6}\s+(.+)$/);
            if (headingMatch) {
                flushQuote();
                currentChapter = headingMatch[1].trim();
                lastHighlightAcceptsNote = false;
                continue;
            }
            const authorLine = trimmed.match(/^(?:\*\*)?(?:Author|By|作者)(?:\*\*)?[:：]\s*(.+)$/i);
            if (authorLine && !author && highlights.length === 0) {
                author = authorLine[1].replace(/^\*\*|\*\*$/g, '').trim();
                continue;
            }
            if (trimmed.startsWith('>')) {
                const quoteContent = trimmed.replace(/^>+\s*/, '').trim();
                if (/^\[![^\]]+\]/.test(quoteContent))
                    continue;
                if (quoteContent) {
                    pendingQuote.push(quoteContent);
                }
                continue;
            }
            flushQuote();
            const noteLine = trimmed.match(/^(?:[-*]\s+)?(?:\*\*)?(?:Note|Notes|Comment|笔记|批注)(?:\*\*)?[:：]\s*(.+)$/i);
            if (noteLine && highlights.length > 0 && lastHighlightAcceptsNote) {
                const prev = highlights[highlights.length - 1];
                prev.note = prev.note ? `${prev.note}\n${noteLine[1].trim()}` : noteLine[1].trim();
                continue;
            }
            const bulletMatch = trimmed.match(/^[-*+]\s+(.+)$/);
            if (bulletMatch) {
                const itemText = bulletMatch[1].trim();
                if (itemText) {
                    highlights.push({
                        chapter: currentChapter,
                        text: itemText,
                        note: ''
                    });
                    lastHighlightAcceptsNote = true;
                }
                continue;
            }
            if (highlights.length > 0 && lastHighlightAcceptsNote && !/^[-*_]{3,}$/.test(trimmed)) {
                const prev = highlights[highlights.length - 1];
                prev.note = prev.note ? `${prev.note}\n${trimmed}` : trimmed;
            }
        }
        flushQuote();
        return {
            source: 'Readest / Markdown',
            bookTitle: bookTitle || sanitizeFileName(fileName),
            author,
            highlights
        };
    }
    parseGenericPlainText(text, fileName) {
        const { styleMap, sortedKeys } = this.buildStyleMap();
        const blocks = text
            .replace(/\uFEFF/g, '')
            .replace(/\r\n/g, '\n')
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter((p) => p.length > 0);
        const highlights = [];
        for (const block of blocks) {
            const lines = block
                .split('\n')
                .map((l) => l.trim())
                .filter((l) => l.length > 0);
            if (lines.length === 0)
                continue;
            // If a paragraph block itself starts with Note:/笔记: or a configured shorthand prefix right after a highlight, attach as note
            if (lines.length === 1 && highlights.length > 0 && !highlights[highlights.length - 1].note) {
                const explicitNote = lines[0].match(/^(?:Note|Notes|Comment|笔记|批注)[:：]\s*(.+)$/i);
                if (explicitNote) {
                    highlights[highlights.length - 1].note = explicitNote[1].trim();
                    continue;
                }
                if (this.hasExplicitPrefix(lines[0], styleMap, sortedKeys)) {
                    highlights[highlights.length - 1].note = lines[0];
                    continue;
                }
            }
            // If a multi-line block has a trailing shorthand/note line, split highlight + note
            if (lines.length >= 2) {
                const lastLine = lines[lines.length - 1];
                const explicitNote = lastLine.match(/^(?:Note|Notes|Comment|笔记|批注)[:：]\s*(.+)$/i);
                if (explicitNote) {
                    highlights.push({
                        chapter: '',
                        text: lines.slice(0, -1).join('\n'),
                        note: explicitNote[1].trim()
                    });
                    continue;
                }
                if (this.hasExplicitPrefix(lastLine, styleMap, sortedKeys)) {
                    highlights.push({
                        chapter: '',
                        text: lines.slice(0, -1).join('\n'),
                        note: lastLine
                    });
                    continue;
                }
            }
            highlights.push({
                chapter: '',
                text: lines.join('\n'),
                note: ''
            });
        }
        return {
            source: 'Plain Text (.txt)',
            bookTitle: sanitizeFileName(fileName),
            author: '',
            highlights
        };
    }
    buildStyleMap() {
        const styleMap = {};
        this.settings.colorMap.forEach((item) => {
            const rawPrefix = item.letter.trim();
            const key = rawPrefix.toUpperCase();
            if (key) {
                styleMap[key] = {
                    prefix: rawPrefix,
                    color: sanitizeHexColor(item.color),
                    label: item.label.trim() || rawPrefix
                };
            }
        });
        const sortedKeys = Object.keys(styleMap).sort((a, b) => b.length - a.length);
        const fallbackStyle = styleMap['H'] || { prefix: 'H', color: '#d38400', label: 'Highlight' };
        return { styleMap, sortedKeys, fallbackStyle };
    }
    matchPrefix(rawNote, styleMap, sortedKeys) {
        const cleaned = rawNote.trim();
        if (!cleaned)
            return { matched: false, key: 'H', noteContent: '' };
        const upper = cleaned.toUpperCase();
        const boundaryChars = new Set([':', '：', ' ', '-', '、', '—', '/', '.', ',', '，']);
        for (const key of sortedKeys) {
            if (!upper.startsWith(key))
                continue;
            const nextChar = cleaned.charAt(key.length);
            const isNonAscii = /[^\x00-\x7F]/.test(key);
            const allowImmediateFollow = isNonAscii && (key.length >= 2 || !/[a-z0-9]/i.test(key));
            if (cleaned.length === key.length || boundaryChars.has(nextChar) || allowImmediateFollow) {
                let content = cleaned.substring(key.length).trim();
                if (content.length > 0 && boundaryChars.has(content.charAt(0))) {
                    content = content.substring(1).trim();
                }
                return { matched: Boolean(styleMap[key]), key, noteContent: content };
            }
        }
        return { matched: false, key: 'H', noteContent: cleaned };
    }
    hasExplicitPrefix(rawNote, styleMap, sortedKeys) {
        return this.matchPrefix(rawNote, styleMap, sortedKeys).matched;
    }
    formatSingleHighlight(highlightText, rawNote, highlightColor, numberingState) {
        const { styleMap, sortedKeys, fallbackStyle } = this.buildStyleMap();
        const parsedPrefix = this.matchPrefix(rawNote, styleMap, sortedKeys);
        let resolvedKey = parsedPrefix.key;
        let style = parsedPrefix.matched ? styleMap[parsedPrefix.key] : fallbackStyle;
        const noteContent = parsedPrefix.noteContent;
        if (!parsedPrefix.matched && this.settings.useNativeColorFallback && highlightColor) {
            const mappedRaw = (this.settings.nativeColorMap[highlightColor] || '').trim().toUpperCase();
            if (mappedRaw && styleMap[mappedRaw]) {
                resolvedKey = mappedRaw;
                style = styleMap[mappedRaw];
            }
        }
        let numberBadge = '';
        if (numberingState && this.settings.highlightNumbering !== 'none') {
            if (this.settings.highlightNumbering === 'sequential') {
                numberingState.seq += 1;
                numberBadge = `\`[#${numberingState.seq}]\` `;
            }
            else if (this.settings.highlightNumbering === 'by-label') {
                const prefixKey = resolvedKey.toUpperCase();
                numberingState.byPrefix[prefixKey] = (numberingState.byPrefix[prefixKey] || 0) + 1;
                numberBadge = `\`[${style.prefix}${numberingState.byPrefix[prefixKey]}]\` `;
            }
        }
        const highlightIcon = this.settings.highlightIcon.trim();
        const noteIcon = this.settings.noteIcon.trim();
        const prefix = highlightIcon ? `${highlightIcon} ` : '';
        let labelBadge = '';
        switch (this.settings.labelStyle) {
            case 'colored-html':
                labelBadge = `<span style="color: ${sanitizeHexColor(style.color)}">(${escapeHtml(style.label)})</span>`;
                break;
            case 'bold-markdown':
                labelBadge = `**(${style.label})**`;
                break;
            case 'tag': {
                const tag = sanitizeTag(style.label);
                labelBadge = tag ? `#${tag}` : `(${style.label})`;
                break;
            }
            case 'plain':
            default:
                labelBadge = `(${style.label})`;
                break;
        }
        if (this.settings.layoutMode === 'card-per-highlight') {
            const calloutType = sanitizeCalloutType(this.settings.calloutType);
            const foldMarker = this.settings.calloutFold === 'open' ? '+' : this.settings.calloutFold === 'closed' ? '-' : '';
            const formattedHighlight = formatBlockquoteText(highlightText, '> ');
            let card = `> [!${calloutType}]${foldMarker} ${prefix}${numberBadge}${labelBadge}\n`;
            card += `> ${formattedHighlight}\n`;
            if (noteContent) {
                card += `>\n`;
                card += formatNoteLines(noteContent, noteIcon, this.settings.noteStyle, '> ');
            }
            return card + '\n';
        }
        const formattedHighlight = formatBlockquoteText(highlightText, '>   ');
        let entry = `> - ${prefix}${numberBadge}${labelBadge} ${formattedHighlight}\n`;
        if (noteContent) {
            entry += formatNoteLines(noteContent, noteIcon, this.settings.noteStyle, '>   ');
        }
        return entry;
    }
    renderChapterBlocks(highlights, numberingState) {
        const calloutType = sanitizeCalloutType(this.settings.calloutType);
        const foldMarker = this.settings.calloutFold === 'open' ? '+' : this.settings.calloutFold === 'closed' ? '-' : '';
        const chapterGroups = [];
        for (const item of highlights) {
            const chapterName = item.chapter.trim();
            const lastGroup = chapterGroups[chapterGroups.length - 1];
            if (lastGroup && lastGroup.chapter === chapterName) {
                lastGroup.items.push(item);
            }
            else {
                chapterGroups.push({ chapter: chapterName, items: [item] });
            }
        }
        const sections = [];
        for (const group of chapterGroups) {
            if (group.items.length === 0)
                continue;
            const title = group.chapter || 'Highlights';
            let section = '';
            if (group.chapter) {
                section += `\n### ${title}\n`;
            }
            else {
                section += '\n';
            }
            if (this.settings.layoutMode === 'card-per-highlight') {
                for (const item of group.items) {
                    section += this.formatSingleHighlight(item.text, item.note, item.color, numberingState);
                }
            }
            else {
                section += `> [!${calloutType}]${foldMarker} ${title}\n`;
                for (const item of group.items) {
                    section += this.formatSingleHighlight(item.text, item.note, item.color, numberingState);
                }
            }
            sections.push(section);
        }
        return sections.join('');
    }
    renderMarkdown(doc) {
        const parts = [];
        if (this.settings.includeFrontmatter) {
            const fmLines = ['---', `title: ${yamlQuote(doc.bookTitle)}`];
            if (doc.author) {
                fmLines.push(`author: ${yamlQuote(doc.author)}`);
            }
            fmLines.push(`source: ${yamlQuote(doc.source)}`);
            fmLines.push(`imported: ${getTodayDateString()}`);
            fmLines.push(`highlights: ${doc.highlights.length}`);
            const tags = this.settings.defaultTags
                .split(',')
                .map((t) => sanitizeTag(t))
                .filter((t) => t.length > 0);
            if (tags.length > 0) {
                fmLines.push('tags:');
                tags.forEach((t) => fmLines.push(`  - ${t}`));
            }
            fmLines.push('---', '');
            parts.push(fmLines.join('\n'));
        }
        const notesHeading = this.settings.notesHeading.trim();
        if (notesHeading) {
            parts.push(`## ${notesHeading}\n`);
        }
        const numberingState = { seq: 0, byPrefix: {} };
        parts.push(this.renderChapterBlocks(doc.highlights, numberingState));
        const reviewHeading = this.settings.reviewHeading.trim();
        if (reviewHeading) {
            parts.push(`\n## ${reviewHeading}\n`);
        }
        return parts.join('');
    }
}
exports.default = KindleTransformationPlugin;
function resolveLanguage(pref) {
    if (pref !== 'auto')
        return pref;
    let locale = 'en';
    try {
        if (typeof window !== 'undefined' && window.localStorage) {
            const obsLang = window.localStorage.getItem('language');
            if (obsLang)
                locale = obsLang;
        }
        if (locale === 'en' && typeof navigator !== 'undefined' && navigator.language) {
            locale = navigator.language;
        }
    }
    catch (_a) {
        locale = 'en';
    }
    const lower = locale.toLowerCase();
    if (lower.startsWith('zh'))
        return 'zh';
    if (lower.startsWith('es'))
        return 'es';
    if (lower.startsWith('ja'))
        return 'ja';
    if (lower.startsWith('fr'))
        return 'fr';
    if (lower.startsWith('de'))
        return 'de';
    return 'en';
}
const I18N = {
    en: {
        languageName: 'Language',
        languageDesc: 'Choose the display language for plugin settings and import dialogs.',
        languageAuto: 'Auto (Follow Obsidian)',
        guideSummary: '📘 Quick Guidebook — How to use Kindle Transformation',
        guideIntro: 'Built for zero-friction reading on e-ink devices (Kindle, Readest, Thorium Reader, Onyx Boox) and plain text:',
        guideBullets: [
            '1. Tag while reading: Type a single letter (e.g. "Q", "L"), a Chinese/custom word (e.g. "疑问"), or just highlight with Kindle colors—no slow typing needed.',
            '2. Import & Sync: Click the book icon in the left ribbon and drop your .html, My Clippings.txt, .md, .annotation, or .txt export.',
            '3. Incremental Updates: Re-importing the same book only appends new highlights before your Book Review without overwriting manual edits.',
            '4. Label Styles: Choose Colored HTML spans for visual scanning, or Bold / #tag / Plain text for 100% pure Markdown.'
        ],
        guideV2Tip: '💡 Preparing for v2.0.0: If you plan to auto-match handwritten paper notebooks or external notes (Word/Markdown/TXT/Notes) in v2.0.0, turn on "Highlight numbering" below so every highlight gets a stable anchor ID.',
        modalSubtitle: 'Supports Kindle (.html / My Clippings.txt), Readest (.md), Thorium Reader (.annotation / .html), Onyx Boox & plain .txt.',
        modalDropLabel: 'Drop reading export file(s) here or click to browse',
        modalInvalidFile: 'Please select valid .html, .htm, .txt, .md, .annotation, or .json export files.',
        modalSelectedOne: 'Selected: ',
        modalSelectedMany: 'Selected files: ',
        modalButton: 'Transform Now',
        modalNoFile: 'Please select or drop at least one reading export file.',
        modalReadError: '⚠️ Failed to read one or more selected files.',
        secImport: 'Import & File Output',
        saveFolderName: 'Save folder',
        saveFolderDesc: 'Target folder relative to vault root (e.g. Reading/Kindle). Leave blank for vault root.',
        existingBehaviorName: 'When a book note already exists',
        existingBehaviorDesc: 'Choose whether to append only new highlights, rebuild all highlights with your latest settings (while keeping your Book Review), or create a copy.',
        existingIncremental: 'Incremental sync (append new highlights, skip duplicates)',
        existingOverwriteKeepReview: 'Overwrite & rebuild highlights (preserve Book Review)',
        existingCreateCopy: 'Create a new copy (Book (1).md)',
        backupName: 'Auto-backup before modifying existing notes',
        backupDesc: 'Save a timestamped snapshot in _kt-backups/ before incremental sync or overwrite so you can roll back anytime.',
        openAfterName: 'Open imported note automatically',
        openAfterDesc: 'Open the newly created or updated Markdown note right after import.',
        splitClippingsName: 'Split multi-book My Clippings.txt into separate notes',
        splitClippingsDesc: 'When enabled, creates one Markdown file per book. When disabled, groups books as chapters in one note.',
        frontmatterName: 'Include YAML frontmatter',
        frontmatterDesc: 'Add title, author, source, import date, highlight count, and tags as Obsidian Properties.',
        defaultTagsName: 'Default frontmatter tags',
        defaultTagsDesc: 'Comma-separated tags added to YAML frontmatter (e.g. reading, highlights).',
        secStructure: 'Structure & Safe Formatting',
        layoutModeName: 'Highlight layout style',
        layoutModeDesc: 'Group highlights as bullet lists inside chapter Callouts, or give each highlight its own Callout card under chapter headings.',
        layoutChapterList: 'Chapter Callout + bullet list (compact outline)',
        layoutCardPerHighlight: 'Chapter headings + individual Callout card per highlight',
        notesHeadingName: 'Notes section heading',
        notesHeadingDesc: 'Top-level heading placed at the start of imported notes (leave blank to omit).',
        reviewHeadingName: 'Review section heading',
        reviewHeadingDesc: 'Trailing heading appended at the bottom for your summary/review (leave blank to omit).',
        calloutTypeName: 'Callout type',
        calloutTypeDesc: 'Obsidian callout identifier for chapter blocks (e.g. Highlight, quote, note, info).',
        calloutFoldName: 'Callout folding behavior',
        calloutFoldDesc: 'Choose whether chapter callouts are static, expanded (+), or collapsed (-) by default.',
        foldNone: 'Default (not foldable)',
        foldOpen: 'Foldable, expanded (+)',
        foldClosed: 'Foldable, collapsed (-)',
        numberingName: 'Highlight numbering (recommended for v2.0.0 note matching)',
        numberingDesc: 'Add a unique index badge to each highlight. Recommended if you plan to auto-match handwritten or external notes in upcoming v2.0.0.',
        numNone: 'Off',
        numSeq: 'Sequential (`[#1]`, `[#2]`, ...)',
        numByLabel: 'By prefix (`[Q1]`, `[L1]`, ...)',
        labelStyleName: 'Label rendering style',
        labelStyleDesc: 'Choose colored HTML spans or pure Markdown (bold, Obsidian #tag, or plain text).',
        labelColored: 'Colored label (HTML span)',
        labelBold: 'Bold label (pure Markdown)',
        labelTag: 'Obsidian #tag (pure Markdown)',
        labelPlain: 'Plain text (pure Markdown)',
        noteStyleName: 'Personal note style',
        noteStyleDesc: 'How your personal notes under each highlight are styled (multi-line safe).',
        noteHighlight: 'Highlighted (==note==)',
        noteItalic: 'Italic (*note*)',
        noteBold: 'Bold (**note**)',
        notePlain: 'Plain text',
        iconsName: 'Highlight & note icons',
        iconsDesc: 'Optional emoji/icon prefixes for highlights and personal notes (leave blank for none).',
        secPrefix: 'Custom Prefix & Color Mapping',
        prefixDesc: 'Use single letters (e.g. "Q"), multi-letter codes (e.g. "TODO"), Chinese/custom words (e.g. "疑问"), or emojis as prefixes. Works identically across all supported formats.',
        prefixPlaceholder: 'Q / 疑问',
        labelPlaceholder: 'Label name',
        deleteBtn: 'Delete',
        addLabelBtn: 'Add new label',
        resetBtn: 'Reset defaults',
        resetNotice: 'Prefix and color mappings reset to defaults.',
        nativeColorName: 'Use native reader highlight colors as fallback',
        nativeColorDesc: 'When no custom prefix is written in a note, map Kindle/Thorium native highlight colors (Yellow, Pink, Blue, Orange) to a prefix above.',
        colorYellow: '🟨 Yellow →',
        colorPink: '🩷 Pink →',
        colorBlue: '🟦 Blue →',
        colorOrange: '🟧 Orange →',
        secPreview: 'Live Markdown Preview',
        previewSample1: 'Typing long notes on e-ink is slow—just tap a letter like "Q" or a keyword like "疑问".',
        previewSample2: 'Or highlight in Pink on Kindle without typing anything to trigger native color mapping.',
        previewSample3: 'Add a short keyword after your prefix for deeper review in your paper notebook.',
        previewNote3: 'L: Core argument to expand later'
    },
    zh: {
        languageName: '语言 / Language',
        languageDesc: '切换插件设置面板与导入弹窗的显示语言（立即生效）。',
        languageAuto: '自动（跟随 Obsidian 语言）',
        guideSummary: '📘 使用指南 — 快速上手 Kindle Transformation',
        guideIntro: '专为墨水屏低摩擦阅读（Kindle、Readest、Thorium Reader、文石 Boox）与纯文本笔记打造：',
        guideBullets: [
            '1. 阅读时轻打标：在 Kindle 批注里只需敲一个字母（如 Q、L）、自定义中文词（如“疑问”），或直接用 Kindle 原生 4 色高亮即可分类。',
            '2. 一键导入：点击左侧栏书本图标，拖入 .html、My Clippings.txt、.md、.annotation 或 .txt 文件即可自动生成结构化笔记。',
            '3. 增量同步不丢书评：同一本书读完再导时，只把新高亮追加到「书评区」之前，自动跳过重复高亮，绝不覆盖你手写的内容。',
            '4. 标签样式按需选：彩色 HTML 适合快速扫读；加粗 / #标签 / 纯文本则是 100% 纯 Markdown，迁移更清爽。'
        ],
        guideV2Tip: '💡 v2.0.0 提前准备建议：如果你计划在接下来的 v2.0.0 中导入纸质手写笔记或 Word/Markdown/TXT/备忘录并自动按序号回填，强烈建议先开启下方的「高亮序号锚点」，让每条高亮自带唯一编号。',
        modalSubtitle: '支持 Kindle（.html / My Clippings.txt）、Readest（.md）、Thorium Reader（.annotation / .html）、文石 Boox 与纯文本 .txt。',
        modalDropLabel: '将阅读导出文件拖到这里，或点击选择文件',
        modalInvalidFile: '请选择有效的 .html、.htm、.txt、.md、.annotation 或 .json 导出文件。',
        modalSelectedOne: '已选择：',
        modalSelectedMany: '已选择多个文件：',
        modalButton: '立即转换导入',
        modalNoFile: '请先选择或拖入至少一个阅读导出文件。',
        modalReadError: '⚠️ 读取所选文件失败。',
        secImport: '导入与文件输出',
        saveFolderName: '保存文件夹',
        saveFolderDesc: '相对于笔记库根目录的保存路径（例如 Reading/Kindle），留空则保存在根目录。',
        existingBehaviorName: '同名书笔记已存在时的处理方式',
        existingBehaviorDesc: '可选择增量追加新高亮、按最新设置覆盖重建高亮区（自动保留书评区），或另存新副本。',
        existingIncremental: '增量追加（仅补充新高亮，自动去重）',
        existingOverwriteKeepReview: '覆盖重建高亮区（按最新设置刷新，保留书评）',
        existingCreateCopy: '新建副本（如 书名 (1).md）',
        backupName: '修改已有笔记前自动备份（可随时回溯）',
        backupDesc: '在增量更新或覆盖重建前，自动在 _kt-backups/ 目录保存带时间戳的快照，防止误操作。',
        openAfterName: '导入后自动打开笔记',
        openAfterDesc: '导入或增量更新完成后，自动在编辑区打开该 Markdown 笔记。',
        splitClippingsName: '将多本书的 My Clippings.txt 拆分为独立文件',
        splitClippingsDesc: '开启后每本书生成单独的 Markdown 文件；关闭则合并为一份笔记并按书名分章节。',
        frontmatterName: '生成 YAML 属性（Frontmatter）',
        frontmatterDesc: '自动写入书名、作者、来源、导入日期、高亮总数与标签，方便 Obsidian Properties 和 Dataview 检索。',
        defaultTagsName: '默认属性标签',
        defaultTagsDesc: '用英文逗号分隔的默认标签（例如 reading, highlights）。',
        secStructure: '排版结构与安全格式化',
        layoutModeName: '高亮排版布局模式',
        layoutModeDesc: '选择经典的「章节 Callout + 无序列表」紧凑大纲，或「章节标题 + 逐条独立 Callout 卡片」。',
        layoutChapterList: '章节 Callout + 无序列表（经典紧凑大纲）',
        layoutCardPerHighlight: '章节标题 + 逐条独立 Callout 卡片（卡片化）',
        notesHeadingName: '正文笔记标题',
        notesHeadingDesc: '放在笔记开头的二级标题（例如 Reading Notes 或 读书笔记），留空则省略。',
        reviewHeadingName: '书评 / 复盘区标题',
        reviewHeadingDesc: '放在笔记末尾的二级标题（增量更新会自动把新高亮插在此标题之前），留空则省略。',
        calloutTypeName: 'Callout 卡片类型',
        calloutTypeDesc: '章节卡片使用的 Obsidian Callout 标识（如 Highlight、quote、note、info）。',
        calloutFoldName: 'Callout 折叠行为',
        calloutFoldDesc: '控制章节卡片默认是固定展开、可折叠默认展开 (+)，还是可折叠默认收起 (-)。',
        foldNone: '默认（不可折叠）',
        foldOpen: '可折叠，默认展开 (+)',
        foldClosed: '可折叠，默认收起 (-)',
        numberingName: '高亮序号锚点（推荐为 v2.0.0 笔记整理开启）',
        numberingDesc: '为每条高亮生成唯一编号。如果你打算在 v2.0.0 中自动对应手写/Word/备忘录笔记，建议现在就开启。',
        numNone: '关闭',
        numSeq: '全局顺序编号（`[#1]`、`[#2]`...）',
        numByLabel: '按前缀分类编号（`[Q1]`、`[L1]`...）',
        labelStyleName: '标签渲染样式',
        labelStyleDesc: '选择彩色 HTML 标签，或纯 Markdown 样式（加粗、Obsidian #标签、纯文本）。',
        labelColored: '彩色标签（HTML span，视觉区分最明显）',
        labelBold: '加粗标签（纯 Markdown）',
        labelTag: 'Obsidian #标签（纯 Markdown，支持标签检索）',
        labelPlain: '纯文本标签（纯 Markdown，最简洁）',
        noteStyleName: '个人批注样式',
        noteStyleDesc: '高亮下方你自己的想法/笔记的显示样式（多行批注也完全安全）。',
        noteHighlight: '高亮底色 (==笔记==)',
        noteItalic: '斜体 (*笔记*)',
        noteBold: '加粗 (**笔记**)',
        notePlain: '纯文本',
        iconsName: '高亮与批注图标',
        iconsDesc: '可选的高亮前缀图标和批注前缀图标（留空则不显示图标）。',
        secPrefix: '自定义前缀与颜色映射',
        prefixDesc: '支持单字母（如 Q）、多字母（如 TODO）、中文关键词（如 疑问、核心）或 Emoji 作为批注前缀。所有导入格式通用。',
        prefixPlaceholder: 'Q / 疑问',
        labelPlaceholder: '标签名称',
        deleteBtn: '删除',
        addLabelBtn: '新增标签规则',
        resetBtn: '恢复默认',
        resetNotice: '前缀与颜色映射已恢复默认设置。',
        nativeColorName: '启用阅读器原生高亮颜色兜底映射',
        nativeColorDesc: '当高亮没有写任何自定义前缀时，自动将 Kindle / Thorium 的原生颜色（黄/粉/蓝/橙）映射到上方对应前缀。',
        colorYellow: '🟨 黄色 →',
        colorPink: '🩷 粉色 →',
        colorBlue: '🟦 蓝色 →',
        colorOrange: '🟧 橙色 →',
        secPreview: 'Markdown 实时预览',
        previewSample1: '在墨水屏上打长笔记太慢，只需敲一个字母（如 Q）或中文词（如“疑问”）即可完成分类。',
        previewSample2: '或者在 Kindle 上直接用粉色高亮、不打字，也能自动按原生颜色归类。',
        previewSample3: '也可以在前缀后写几个关键词，方便之后在本子上深度展开。',
        previewNote3: 'L: 核心论点，回头在纸质本展开'
    },
    es: {
        languageName: 'Idioma / Language',
        languageDesc: 'Elige el idioma de la interfaz para los ajustes y la ventana de importación.',
        languageAuto: 'Automático (seguir a Obsidian)',
        guideSummary: '📘 Guía rápida — Cómo usar Kindle Transformation',
        guideIntro: 'Diseñado para lectura sin fricción en lectores e-ink (Kindle, Readest, Thorium Reader, Onyx Boox) y texto plano:',
        guideBullets: [
            '1. Etiqueta al leer: Escribe una letra (ej. "Q", "L"), una palabra personalizada o usa los colores nativos de Kindle.',
            '2. Importar y sincronizar: Haz clic en el icono del libro y arrastra tu archivo .html, My Clippings.txt, .md, .annotation o .txt.',
            '3. Sincronización incremental: Al reimportar el mismo libro solo se añaden subrayados nuevos antes de tu reseña sin borrar tus ediciones.',
            '4. Estilos de etiqueta: Elige etiquetas HTML en color o Markdown puro (negrita, #etiqueta o texto plano).'
        ],
        guideV2Tip: '💡 Consejo para v2.0.0: Si planeas emparejar notas manuscritas o externas (Word/Markdown/TXT) automáticamente en v2.0.0, activa "Numeración de subrayados" abajo.',
        modalSubtitle: 'Compatible con Kindle (.html / My Clippings.txt), Readest (.md), Thorium Reader (.annotation / .html), Onyx Boox y .txt.',
        modalDropLabel: 'Arrastra tus archivos de lectura aquí o haz clic para explorar',
        modalInvalidFile: 'Selecciona archivos válidos .html, .htm, .txt, .md, .annotation o .json.',
        modalSelectedOne: 'Seleccionado: ',
        modalSelectedMany: 'Archivos seleccionados: ',
        modalButton: 'Transformar ahora',
        modalNoFile: 'Selecciona o arrastra al menos un archivo de exportación.',
        modalReadError: '⚠️ Error al leer uno o más archivos seleccionados.',
        secImport: 'Importación y salida de archivos',
        saveFolderName: 'Carpeta de destino',
        saveFolderDesc: 'Carpeta relativa a la raíz de la bóveda (ej. Lecturas/Kindle). Déjalo vacío para la raíz.',
        existingBehaviorName: 'Si la nota del libro ya existe',
        existingBehaviorDesc: 'Elige añadir solo nuevos subrayados, reconstruirlos con tus ajustes actuales (conservando tu reseña) o crear una copia.',
        existingIncremental: 'Sincronización incremental (añadir nuevos, omitir duplicados)',
        existingOverwriteKeepReview: 'Sobrescribir y reconstruir subrayados (conservar reseña)',
        existingCreateCopy: 'Crear una copia nueva (Libro (1).md)',
        backupName: 'Copia de seguridad automática antes de modificar',
        backupDesc: 'Guarda una copia con marca de tiempo en _kt-backups/ antes de actualizar o sobrescribir.',
        openAfterName: 'Abrir nota automáticamente tras importar',
        openAfterDesc: 'Abre la nota Markdown creada o actualizada inmediatamente después de importar.',
        splitClippingsName: 'Dividir My Clippings.txt por libro en notas separadas',
        splitClippingsDesc: 'Activado: crea una nota por libro. Desactivado: agrupa los libros como capítulos en una sola nota.',
        frontmatterName: 'Incluir propiedades YAML (frontmatter)',
        frontmatterDesc: 'Añade título, autor, fuente, fecha, número de subrayados y etiquetas como Propiedades de Obsidian.',
        defaultTagsName: 'Etiquetas YAML por defecto',
        defaultTagsDesc: 'Etiquetas separadas por comas (ej. reading, highlights).',
        secStructure: 'Estructura y formato seguro',
        layoutModeName: 'Estilo de diseño',
        layoutModeDesc: 'Agrupa subrayados en listas por capítulo o usa una tarjeta Callout individual por subrayado.',
        layoutChapterList: 'Callout por capítulo + lista con viñetas',
        layoutCardPerHighlight: 'Títulos de capítulo + tarjeta Callout por subrayado',
        notesHeadingName: 'Encabezado de notas',
        notesHeadingDesc: 'Encabezado inicial de la nota (déjalo vacío para omitir).',
        reviewHeadingName: 'Encabezado de reseña',
        reviewHeadingDesc: 'Encabezado final para tu resumen o reseña (déjalo vacío para omitir).',
        calloutTypeName: 'Tipo de Callout',
        calloutTypeDesc: 'Identificador del Callout de Obsidian para cada capítulo (ej. Highlight, quote, note).',
        calloutFoldName: 'Plegado de Callout',
        calloutFoldDesc: 'Elige si los bloques son estáticos, expandidos (+) o contraídos (-) por defecto.',
        foldNone: 'Por defecto (no plegable)',
        foldOpen: 'Plegable, expandido (+)',
        foldClosed: 'Plegable, contraído (-)',
        numberingName: 'Numeración de subrayados (recomendado para v2.0.0)',
        numberingDesc: 'Añade un identificador único a cada subrayado. Recomendado si planeas vincular notas manuscritas o externas en v2.0.0.',
        numNone: 'Desactivado',
        numSeq: 'Secuencial (`[#1]`, `[#2]`, ...)',
        numByLabel: 'Por prefijo (`[Q1]`, `[L1]`, ...)',
        labelStyleName: 'Estilo de etiqueta',
        labelStyleDesc: 'Elige etiquetas HTML con color o Markdown puro (negrita, #etiqueta o texto plano).',
        labelColored: 'Etiqueta en color (HTML span)',
        labelBold: 'Etiqueta en negrita (Markdown puro)',
        labelTag: '#etiqueta de Obsidian (Markdown puro)',
        labelPlain: 'Texto plano (Markdown puro)',
        noteStyleName: 'Estilo de nota personal',
        noteStyleDesc: 'Cómo se muestran tus notas debajo de cada subrayado.',
        noteHighlight: 'Resaltado (==nota==)',
        noteItalic: 'Cursiva (*nota*)',
        noteBold: 'Negrita (**nota**)',
        notePlain: 'Texto plano',
        iconsName: 'Iconos de subrayado y nota',
        iconsDesc: 'Emojis o iconos opcionales al inicio de cada subrayado y nota.',
        secPrefix: 'Prefijos personalizados y mapa de colores',
        prefixDesc: 'Usa letras (ej. "Q"), palabras clave (ej. "TODO") o emojis como prefijos. Funciona igual en todos los formatos.',
        prefixPlaceholder: 'Q / Idea',
        labelPlaceholder: 'Nombre de etiqueta',
        deleteBtn: 'Eliminar',
        addLabelBtn: 'Añadir etiqueta',
        resetBtn: 'Restablecer',
        resetNotice: 'Mapa de prefijos y colores restablecido.',
        nativeColorName: 'Usar colores nativos del lector como respaldo',
        nativeColorDesc: 'Si no escribes un prefijo, asigna automáticamente los colores nativos de Kindle/Thorium (amarillo, rosa, azul, naranja).',
        colorYellow: '🟨 Amarillo →',
        colorPink: '🩷 Rosa →',
        colorBlue: '🟦 Azul →',
        colorOrange: '🟧 Naranja →',
        secPreview: 'Vista previa de Markdown en vivo',
        previewSample1: 'Escribir en tinta electrónica es lento: basta con una letra como "Q".',
        previewSample2: 'O subraya en rosa en Kindle sin escribir nada para aplicar el color nativo.',
        previewSample3: 'Añade una palabra clave breve para desarrollarla luego en tu cuaderno.',
        previewNote3: 'L: Argumento central para ampliar luego'
    },
    ja: {
        languageName: '言語 / Language',
        languageDesc: '設定画面とインポート画面の表示言語を選択します。',
        languageAuto: '自動（Obsidian に合わせる）',
        guideSummary: '📘 クイックガイド — Kindle Transformation の使い方',
        guideIntro: 'Kindle・Readest・Thorium Reader・Onyx Boox 向けの高速ハイライト整理ツール：',
        guideBullets: [
            '1. 読書中に簡単タグ付け：1文字（Q、L など）や任意のキーワード、または Kindle 標準の4色ハイライトで自動分類。',
            '2. ドラッグ＆ドロップで変換：左リボンの本アイコンから .html / My Clippings.txt / .md / .annotation / .txt を読み込み。',
            '3. 差分インポート：同じ本を再読み込みしても重複を除外し、感想欄の手前に新規ハイライトのみ追記します。',
            '4. ラベル形式：カラー HTML または純粋な Markdown（太字・#タグ・プレーン）を選択可能。'
        ],
        guideV2Tip: '💡 v2.0.0 への準備：今後の v2.0.0 で手書きノートや外部メモ（Word/Markdown/TXT）を番号で自動照合する予定なら、下の「ハイライト番号」をオンにしておくことをおすすめします。',
        modalSubtitle: 'Kindle (.html / My Clippings.txt)、Readest (.md)、Thorium Reader (.annotation / .html)、Onyx Boox、.txt に対応。',
        modalDropLabel: 'エクスポートファイルをここにドロップ、またはクリックして選択',
        modalInvalidFile: '有効な .html / .htm / .txt / .md / .annotation / .json ファイルを選択してください。',
        modalSelectedOne: '選択済み：',
        modalSelectedMany: '選択ファイル：',
        modalButton: '変換してインポート',
        modalNoFile: '少なくとも1つのファイルを選択してください。',
        modalReadError: '⚠️ ファイルの読み込みに失敗しました。',
        secImport: 'インポートとファイル出力',
        saveFolderName: '保存先フォルダ',
        saveFolderDesc: '保管庫ルートからの相対パス（例: Reading/Kindle）。空欄でルートに保存。',
        existingBehaviorName: '同名ノートが既に存在する場合',
        existingBehaviorDesc: '新規のみ追記、最新設定で再構築（感想欄は保持）、または別名コピーから選択します。',
        existingIncremental: '差分更新（新規ハイライトのみ追記・重複スキップ）',
        existingOverwriteKeepReview: 'ハイライトを上書き再構築（感想欄は保持）',
        existingCreateCopy: '新規コピーを作成（本 (1).md）',
        backupName: '更新前に自動バックアップを保存',
        backupDesc: '差分更新・上書きの前に _kt-backups/ へ日時付きスナップショットを保存します。',
        openAfterName: 'インポート後に自動で開く',
        openAfterDesc: '作成・更新した Markdown ノートをすぐに開きます。',
        splitClippingsName: 'My Clippings.txt を本ごとに分割',
        splitClippingsDesc: 'オンで1冊1ファイル作成。オフで1ファイルに章としてまとめます。',
        frontmatterName: 'YAML フロントマターを含める',
        frontmatterDesc: 'タイトル・著者・出典・日付・ハイライト数・タグを Properties として追加します。',
        defaultTagsName: 'デフォルトタグ',
        defaultTagsDesc: 'カンマ区切りのタグ（例: reading, highlights）。',
        secStructure: '構造とフォーマット',
        layoutModeName: 'ハイライトのレイアウト',
        layoutModeDesc: '章ごとの Callout 内リスト表示、またはハイライトごとの個別 Callout カード表示を選択します。',
        layoutChapterList: '章 Callout + 箇条書きリスト（コンパクト）',
        layoutCardPerHighlight: '章見出し + ハイライト別 Callout カード',
        notesHeadingName: 'ノート見出し',
        notesHeadingDesc: 'ノート先頭の見出し（空欄で省略）。',
        reviewHeadingName: 'レビュー見出し',
        reviewHeadingDesc: 'ノート末尾のまとめ見出し（空欄で省略）。',
        calloutTypeName: 'Callout タイプ',
        calloutTypeDesc: '章ブロックに使う Obsidian Callout 名（例: Highlight, quote, note）。',
        calloutFoldName: 'Callout 折りたたみ',
        calloutFoldDesc: 'デフォルトの開閉状態を選択します。',
        foldNone: '標準（折りたたみなし）',
        foldOpen: '折りたたみ可・展開 (+)',
        foldClosed: '折りたたみ可・格納 (-)',
        numberingName: 'ハイライト番号（v2.0.0 の自動照合におすすめ）',
        numberingDesc: '各ハイライトに一意の番号を付与します。v2.0.0 で手書き・外部メモを自動紐付けする予定がある場合に有効にしてください。',
        numNone: 'オフ',
        numSeq: '通し番号 (`[#1]`, `[#2]`, ...)',
        numByLabel: 'プレフィックス別 (`[Q1]`, `[L1]`, ...)',
        labelStyleName: 'ラベル表示形式',
        labelStyleDesc: 'カラー HTML または純粋な Markdown を選択します。',
        labelColored: 'カラーラベル (HTML span)',
        labelBold: '太字ラベル (純 Markdown)',
        labelTag: 'Obsidian #タグ (純 Markdown)',
        labelPlain: 'プレーンテキスト (純 Markdown)',
        noteStyleName: 'メモのスタイル',
        noteStyleDesc: 'ハイライト下の個人メモの装飾形式。',
        noteHighlight: 'ハイライト (==メモ==)',
        noteItalic: '斜体 (*メモ*)',
        noteBold: '太字 (**メモ**)',
        notePlain: 'プレーンテキスト',
        iconsName: 'ハイライト・メモアイコン',
        iconsDesc: '任意の絵文字プレフィックス（空欄で非表示）。',
        secPrefix: 'カスタムプレフィックスと配色',
        prefixDesc: '1文字（Q）、単語（TODO）、日本語キーワード、絵文字をプレフィックスに設定できます。',
        prefixPlaceholder: 'Q / 疑問',
        labelPlaceholder: 'ラベル名',
        deleteBtn: '削除',
        addLabelBtn: 'ルールを追加',
        resetBtn: '初期化',
        resetNotice: 'プレフィックスと配色を初期化しました。',
        nativeColorName: 'リーダー標準色をフォールバックに使用',
        nativeColorDesc: 'プレフィックス未入力時、Kindle/Thorium のハイライト色（黄・ピンク・青・オレンジ）で自動分類します。',
        colorYellow: '🟨 黄色 →',
        colorPink: '🩷 ピンク →',
        colorBlue: '🟦 青 →',
        colorOrange: '🟧 オレンジ →',
        secPreview: 'Markdown ライブプレビュー',
        previewSample1: 'E-ink での長文入力は大変なので、Q などの1文字だけで分類できます。',
        previewSample2: '文字を打たずピンクでハイライトするだけでも標準色マッピングが機能します。',
        previewSample3: '短いキーワードを添えて後で紙ノートに深掘りすることもできます。',
        previewNote3: 'L: 後で詳しく整理する要点'
    },
    fr: {
        languageName: 'Langue / Language',
        languageDesc: 'Choisissez la langue d’affichage des paramètres et de la fenêtre d’import.',
        languageAuto: 'Automatique (suivre Obsidian)',
        guideSummary: '📘 Guide rapide — Utiliser Kindle Transformation',
        guideIntro: 'Conçu pour une lecture fluide sur liseuses (Kindle, Readest, Thorium Reader, Onyx Boox) et texte brut :',
        guideBullets: [
            '1. Taguez en lisant : Saisissez une lettre (ex. « Q », « L »), un mot-clé personnalisé ou utilisez les couleurs Kindle.',
            '2. Importez en un clic : Cliquez sur l’icône livre et déposez vos fichiers .html, My Clippings.txt, .md, .annotation ou .txt.',
            '3. Sync incrémentale : Réimporter le même livre ajoute uniquement les nouveaux surlignages avant votre synthèse.',
            '4. Styles d’étiquette : Choisissez des balises HTML colorées ou du Markdown pur.'
        ],
        guideV2Tip: '💡 Conseil v2.0.0 : Si vous prévoyez d’associer des notes manuscrites ou externes (Word/Markdown/TXT) dans la v2.0.0, activez « Numérotation des surlignages » ci-dessous.',
        modalSubtitle: 'Compatible Kindle (.html / My Clippings.txt), Readest (.md), Thorium Reader (.annotation / .html), Onyx Boox & .txt.',
        modalDropLabel: 'Déposez vos fichiers ici ou cliquez pour parcourir',
        modalInvalidFile: 'Veuillez sélectionner des fichiers .html, .htm, .txt, .md, .annotation ou .json valides.',
        modalSelectedOne: 'Sélectionné : ',
        modalSelectedMany: 'Fichiers sélectionnés : ',
        modalButton: 'Transformer maintenant',
        modalNoFile: 'Veuillez sélectionner au moins un fichier.',
        modalReadError: '⚠️ Impossible de lire un ou plusieurs fichiers.',
        secImport: 'Importation et fichiers',
        saveFolderName: 'Dossier de destination',
        saveFolderDesc: 'Dossier relatif à la racine du coffre (ex. Lectures/Kindle). Vide = racine.',
        existingBehaviorName: 'Si la note du livre existe déjà',
        existingBehaviorDesc: 'Ajouter les nouveautés, reconstruire les surlignages avec vos réglages actuels (en gardant votre synthèse) ou créer une copie.',
        existingIncremental: 'Sync incrémentale (ajouter les nouveautés, ignorer les doublons)',
        existingOverwriteKeepReview: 'Écraser et reconstruire (conserver la synthèse)',
        existingCreateCopy: 'Créer une copie (Livre (1).md)',
        backupName: 'Sauvegarde auto avant modification',
        backupDesc: 'Enregistre un instantané daté dans _kt-backups/ avant toute mise à jour ou réécriture.',
        openAfterName: 'Ouvrir la note automatiquement',
        openAfterDesc: 'Ouvre la note créée ou mise à jour juste après l’import.',
        splitClippingsName: 'Diviser My Clippings.txt par livre',
        splitClippingsDesc: 'Activé : une note par livre. Désactivé : livres regroupés en chapitres.',
        frontmatterName: 'Inclure le frontmatter YAML',
        frontmatterDesc: 'Ajoute titre, auteur, source, date, compteur et tags dans les Propriétés Obsidian.',
        defaultTagsName: 'Tags YAML par défaut',
        defaultTagsDesc: 'Tags séparés par des virgules (ex. reading, highlights).',
        secStructure: 'Structure et mise en forme',
        layoutModeName: 'Mode de mise en page',
        layoutModeDesc: 'Liste à puces par chapitre ou carte Callout individuelle pour chaque surlignage.',
        layoutChapterList: 'Callout par chapitre + liste à puces',
        layoutCardPerHighlight: 'Titres de chapitre + carte Callout par surlignage',
        notesHeadingName: 'Titre de la section notes',
        notesHeadingDesc: 'Titre en haut de la note (laisser vide pour omettre).',
        reviewHeadingName: 'Titre de la section synthèse',
        reviewHeadingDesc: 'Titre en bas de la note pour votre résumé (laisser vide pour omettre).',
        calloutTypeName: 'Type de Callout',
        calloutTypeDesc: 'Identifiant du Callout Obsidian pour les chapitres (ex. Highlight, quote, note).',
        calloutFoldName: 'Pliage du Callout',
        calloutFoldDesc: 'Choisissez si les blocs sont fixes, dépliés (+) ou repliés (-).',
        foldNone: 'Par défaut (non pliable)',
        foldOpen: 'Pliable, déplié (+)',
        foldClosed: 'Pliable, replié (-)',
        numberingName: 'Numérotation des surlignages (recommandé pour v2.0.0)',
        numberingDesc: 'Ajoute un identifiant unique à chaque surlignage pour associer facilement vos notes manuscrites ou externes en v2.0.0.',
        numNone: 'Désactivé',
        numSeq: 'Séquentiel (`[#1]`, `[#2]`, ...)',
        numByLabel: 'Par préfixe (`[Q1]`, `[L1]`, ...)',
        labelStyleName: 'Style d’étiquette',
        labelStyleDesc: 'Choisissez des balises HTML colorées ou du Markdown pur.',
        labelColored: 'Étiquette colorée (HTML span)',
        labelBold: 'Étiquette en gras (Markdown pur)',
        labelTag: '#tag Obsidian (Markdown pur)',
        labelPlain: 'Texte brut (Markdown pur)',
        noteStyleName: 'Style des notes personnelles',
        noteStyleDesc: 'Apparence de vos notes sous chaque surlignage.',
        noteHighlight: 'Surligné (==note==)',
        noteItalic: 'Italique (*note*)',
        noteBold: 'Gras (**note**)',
        notePlain: 'Texte brut',
        iconsName: 'Icônes de surlignage et de note',
        iconsDesc: 'Emojis optionnels avant les surlignages et notes.',
        secPrefix: 'Préfixes personnalisés et couleurs',
        prefixDesc: 'Utilisez une lettre (« Q »), un mot (« TODO ») ou un emoji comme préfixe.',
        prefixPlaceholder: 'Q / Idée',
        labelPlaceholder: 'Nom de l’étiquette',
        deleteBtn: 'Supprimer',
        addLabelBtn: 'Ajouter',
        resetBtn: 'Réinitialiser',
        resetNotice: 'Préfixes et couleurs réinitialisés.',
        nativeColorName: 'Utiliser les couleurs natives en secours',
        nativeColorDesc: 'Sans préfixe saisi, associe les couleurs Kindle/Thorium (jaune, rose, bleu, orange) à vos règles.',
        colorYellow: '🟨 Jaune →',
        colorPink: '🩷 Rose →',
        colorBlue: '🟦 Bleu →',
        colorOrange: '🟧 Orange →',
        secPreview: 'Aperçu Markdown en direct',
        previewSample1: 'Tapez simplement « Q » sur liseuse pour classer vos passages.',
        previewSample2: 'Ou surlignez en rose sur Kindle pour activer le mappage natif.',
        previewSample3: 'Ajoutez un mot-clé court pour approfondir sur carnet papier.',
        previewNote3: 'L: Idée clé à développer plus tard'
    },
    de: {
        languageName: 'Sprache / Language',
        languageDesc: 'Wähle die Anzeigesprache für Einstellungen und Import-Dialog.',
        languageAuto: 'Automatisch (wie Obsidian)',
        guideSummary: '📘 Kurzanleitung — So nutzt du Kindle Transformation',
        guideIntro: 'Entwickelt für schnelles Markieren auf E-Readern (Kindle, Readest, Thorium Reader, Onyx Boox) und Textdateien:',
        guideBullets: [
            '1. Beim Lesen markieren: Tippe einen Buchstaben (z. B. „Q“, „L“), ein eigenes Stichwort oder nutze Kindle-Farben.',
            '2. Importieren: Klicke auf das Buch-Symbol und ziehe .html, My Clippings.txt, .md, .annotation oder .txt hinein.',
            '3. Inkrementelles Update: Beim erneuten Import werden nur neue Markierungen vor deiner Rezension ergänzt.',
            '4. Label-Stil: Farbige HTML-Tags oder reines Markdown (Fett, #Tag oder Klartext).'
        ],
        guideV2Tip: '💡 Tipp für v2.0.0: Wenn du in v2.0.0 handschriftliche oder externe Notizen (Word/Markdown/TXT) automatisch zuordnen möchtest, aktiviere unten „Markierungs-Nummerierung“.',
        modalSubtitle: 'Unterstützt Kindle (.html / My Clippings.txt), Readest (.md), Thorium Reader (.annotation / .html), Onyx Boox & .txt.',
        modalDropLabel: 'Exportdatei(en) hier ablegen oder zum Auswählen klicken',
        modalInvalidFile: 'Bitte gültige .html-, .htm-, .txt-, .md-, .annotation- oder .json-Dateien wählen.',
        modalSelectedOne: 'Ausgewählt: ',
        modalSelectedMany: 'Ausgewählte Dateien: ',
        modalButton: 'Jetzt umwandeln',
        modalNoFile: 'Bitte mindestens eine Datei auswählen.',
        modalReadError: '⚠️ Fehler beim Lesen der ausgewählten Dateien.',
        secImport: 'Import & Dateiausgabe',
        saveFolderName: 'Zielordner',
        saveFolderDesc: 'Ordner relativ zum Vault-Stammverzeichnis (z. B. Reading/Kindle). Leer = Stammverzeichnis.',
        existingBehaviorName: 'Wenn die Buchnotiz bereits existiert',
        existingBehaviorDesc: 'Neue Markierungen anhängen, mit aktuellen Einstellungen neu aufbauen (Fazit bleibt erhalten) oder Kopie anlegen.',
        existingIncremental: 'Inkrementell ergänzen (Duplikate überspringen)',
        existingOverwriteKeepReview: 'Markierungen neu aufbauen (Fazit behalten)',
        existingCreateCopy: 'Neue Kopie erstellen (Buch (1).md)',
        backupName: 'Automatisches Backup vor Änderungen',
        backupDesc: 'Speichert vor jedem Update oder Neuaufbau eine Kopie in _kt-backups/.',
        openAfterName: 'Notiz nach Import automatisch öffnen',
        openAfterDesc: 'Öffnet die erstellte oder aktualisierte Markdown-Notiz direkt nach dem Import.',
        splitClippingsName: 'My Clippings.txt pro Buch aufteilen',
        splitClippingsDesc: 'Aktiviert: eine Datei pro Buch. Deaktiviert: Bücher als Kapitel in einer Notiz.',
        frontmatterName: 'YAML-Frontmatter einfügen',
        frontmatterDesc: 'Fügt Titel, Autor, Quelle, Datum, Anzahl und Tags als Obsidian Properties hinzu.',
        defaultTagsName: 'Standard-Tags',
        defaultTagsDesc: 'Kommagetrennte Tags (z. B. reading, highlights).',
        secStructure: 'Struktur & Formatierung',
        layoutModeName: 'Layout-Stil',
        layoutModeDesc: 'Aufzählungsliste pro Kapitel-Callout oder eigene Callout-Karte pro Markierung.',
        layoutChapterList: 'Kapitel-Callout + Aufzählungsliste',
        layoutCardPerHighlight: 'Kapitelüberschrift + eigene Callout-Karte pro Markierung',
        notesHeadingName: 'Überschrift für Notizen',
        notesHeadingDesc: 'Überschrift am Anfang der Notiz (leer lassen zum Ausblenden).',
        reviewHeadingName: 'Überschrift für Fazit/Review',
        reviewHeadingDesc: 'Überschrift am Ende der Notiz (leer lassen zum Ausblenden).',
        calloutTypeName: 'Callout-Typ',
        calloutTypeDesc: 'Obsidian Callout-Bezeichner für Kapitelblöcke (z. B. Highlight, quote, note).',
        calloutFoldName: 'Callout-Klappverhalten',
        calloutFoldDesc: 'Wähle, ob Kapitelblöcke fest, ausgeklappt (+) oder eingeklappt (-) sind.',
        foldNone: 'Standard (nicht klappbar)',
        foldOpen: 'Klappbar, ausgeklappt (+)',
        foldClosed: 'Klappbar, eingeklappt (-)',
        numberingName: 'Markierungs-Nummerierung (empfohlen für v2.0.0)',
        numberingDesc: 'Vergibt eine eindeutige Nummer pro Markierung, um in v2.0.0 handschriftliche oder externe Notizen automatisch zuzuordnen.',
        numNone: 'Aus',
        numSeq: 'Fortlaufend (`[#1]`, `[#2]`, ...)',
        numByLabel: 'Nach Präfix (`[Q1]`, `[L1]`, ...)',
        labelStyleName: 'Label-Darstellung',
        labelStyleDesc: 'Farbiges HTML oder reines Markdown (Fett, #Tag, Klartext).',
        labelColored: 'Farbiges Label (HTML span)',
        labelBold: 'Fettes Label (reines Markdown)',
        labelTag: 'Obsidian #Tag (reines Markdown)',
        labelPlain: 'Klartext (reines Markdown)',
        noteStyleName: 'Stil persönlicher Notizen',
        noteStyleDesc: 'Darstellung deiner Notizen unter jeder Markierung.',
        noteHighlight: 'Hervorgehoben (==Notiz==)',
        noteItalic: 'Kursiv (*Notiz*)',
        noteBold: 'Fett (**Notiz**)',
        notePlain: 'Klartext',
        iconsName: 'Markierungs- & Notiz-Symbole',
        iconsDesc: 'Optionale Emojis vor Markierungen und Notizen.',
        secPrefix: 'Eigene Präfixe & Farbzuordnung',
        prefixDesc: 'Nutze Einzelbuchstaben („Q“), Wörter („TODO“) oder Emojis als Präfix.',
        prefixPlaceholder: 'Q / Frage',
        labelPlaceholder: 'Label-Name',
        deleteBtn: 'Löschen',
        addLabelBtn: 'Regel hinzufügen',
        resetBtn: 'Zurücksetzen',
        resetNotice: 'Präfix- und Farbzuordnung zurückgesetzt.',
        nativeColorName: 'Native Reader-Farben als Fallback nutzen',
        nativeColorDesc: 'Ohne Präfix werden Kindle-/Thorium-Farben (Gelb, Pink, Blau, Orange) automatisch zugeordnet.',
        colorYellow: '🟨 Gelb →',
        colorPink: '🩷 Pink →',
        colorBlue: '🟦 Blau →',
        colorOrange: '🟧 Orange →',
        secPreview: 'Live-Markdown-Vorschau',
        previewSample1: 'Auf E-Ink reicht ein Buchstabe wie „Q“ zur schnellen Klassifizierung.',
        previewSample2: 'Oder markiere einfach in Pink auf dem Kindle für die native Farbzuordnung.',
        previewSample3: 'Füge ein kurzes Stichwort für dein Papiernotizbuch hinzu.',
        previewNote3: 'L: Kernargument später ausarbeiten'
    }
};
class TransformationModal extends obsidian_1.Modal {
    constructor(app, strings, callback) {
        super(app);
        this.selectedFiles = [];
        this.strings = strings;
        this.callback = callback;
    }
    onOpen() {
        const { contentEl } = this;
        const t = this.strings;
        contentEl.empty();
        const container = contentEl.createDiv({ cls: 'kt-modal-container' });
        container.createEl('h2', { text: 'Kindle Transformation', cls: 'kt-modal-title' });
        container.createEl('p', {
            text: t.modalSubtitle,
            cls: 'kt-modal-subtitle'
        });
        const uploadBox = container.createEl('label', { cls: 'kt-upload-box' });
        const icon = uploadBox.createSpan({ text: '📖', cls: 'kt-upload-icon' });
        const labelText = uploadBox.createSpan({
            text: t.modalDropLabel,
            cls: 'kt-upload-label'
        });
        const input = uploadBox.createEl('input', {
            type: 'file',
            cls: 'kt-file-input',
            attr: { accept: '.html,.htm,.txt,.md,.annotation,.json', multiple: 'multiple' }
        });
        const handleFiles = (fileList) => {
            const accepted = Array.from(fileList).filter((f) => /\.(html?|txt|md|annotation|json)$/i.test(f.name));
            if (accepted.length === 0) {
                new obsidian_1.Notice(t.modalInvalidFile);
                return;
            }
            this.selectedFiles = accepted;
            labelText.setText(accepted.length === 1
                ? `${t.modalSelectedOne}${accepted[0].name}`
                : `${t.modalSelectedMany}${accepted.map((f) => f.name).join(', ')}`);
            uploadBox.addClass('is-selected');
            icon.addClass('is-selected');
        };
        input.onchange = () => {
            if (input.files && input.files.length > 0) {
                handleFiles(input.files);
            }
        };
        uploadBox.ondragover = (e) => {
            e.preventDefault();
            uploadBox.addClass('is-dragover');
        };
        uploadBox.ondragleave = () => {
            uploadBox.removeClass('is-dragover');
        };
        uploadBox.ondrop = (e) => {
            var _a;
            e.preventDefault();
            uploadBox.removeClass('is-dragover');
            if ((_a = e.dataTransfer) === null || _a === void 0 ? void 0 : _a.files.length) {
                handleFiles(e.dataTransfer.files);
            }
        };
        const btn = container.createEl('button', {
            text: t.modalButton,
            cls: 'kt-submit-btn'
        });
        btn.onclick = async () => {
            if (this.selectedFiles.length === 0) {
                new obsidian_1.Notice(t.modalNoFile);
                return;
            }
            try {
                const loadedFiles = await Promise.all(this.selectedFiles.map(async (file) => ({
                    content: await readFileWithEncodingFallback(file),
                    name: file.name
                })));
                this.callback(loadedFiles);
                this.close();
            }
            catch (err) {
                new obsidian_1.Notice(t.modalReadError);
                console.error('[Kindle Transformation]', err);
            }
        };
    }
    onClose() {
        this.contentEl.empty();
    }
}
class KindleTransformationSettingTab extends obsidian_1.PluginSettingTab {
    constructor(app, plugin) {
        super(app, plugin);
        this.plugin = plugin;
    }
    display() {
        const { containerEl } = this;
        containerEl.empty();
        const t = this.plugin.getStrings();
        let previewCodeEl = null;
        const updatePreview = () => {
            if (!previewCodeEl)
                return;
            const calloutType = sanitizeCalloutType(this.plugin.settings.calloutType);
            const fold = this.plugin.settings.calloutFold === 'open'
                ? '+'
                : this.plugin.settings.calloutFold === 'closed'
                    ? '-'
                    : '';
            const previewState = { seq: 0, byPrefix: {} };
            const body = this.plugin.formatSingleHighlight(t.previewSample1, 'Q', 'yellow', previewState) +
                this.plugin.formatSingleHighlight(t.previewSample2, '', 'pink', previewState) +
                this.plugin.formatSingleHighlight(t.previewSample3, t.previewNote3, undefined, previewState);
            const sample = this.plugin.settings.layoutMode === 'card-per-highlight'
                ? `### Chapter 1\n${body}`
                : `### Chapter 1\n> [!${calloutType}]${fold} Chapter 1\n${body}`;
            previewCodeEl.setText(sample.trim());
        };
        // 1st setting at the very top: Language selector
        new obsidian_1.Setting(containerEl)
            .setName(t.languageName)
            .setDesc(t.languageDesc)
            .addDropdown((dd) => dd
            .addOption('auto', t.languageAuto)
            .addOption('zh', '简体中文')
            .addOption('en', 'English')
            .addOption('es', 'Español')
            .addOption('ja', '日本語')
            .addOption('fr', 'Français')
            .addOption('de', 'Deutsch')
            .setValue(this.plugin.settings.language)
            .onChange(async (val) => {
            this.plugin.settings.language = val;
            await this.plugin.saveSettings();
            this.display();
        }));
        // Built-in collapsible Quick Guidebook
        const guideEl = containerEl.createEl('details', { cls: 'kt-guidebook' });
        guideEl.createEl('summary', { text: t.guideSummary });
        const guideBody = guideEl.createDiv({ cls: 'kt-guidebook-body' });
        guideBody.createEl('p', { text: t.guideIntro });
        const ul = guideBody.createEl('ul');
        t.guideBullets.forEach((line) => ul.createEl('li', { text: line }));
        guideBody.createDiv({ text: t.guideV2Tip, cls: 'kt-guidebook-tip' });
        new obsidian_1.Setting(containerEl).setName(t.secImport).setHeading();
        new obsidian_1.Setting(containerEl)
            .setName(t.saveFolderName)
            .setDesc(t.saveFolderDesc)
            .addText((text) => text
            .setPlaceholder('Reading/Kindle')
            .setValue(this.plugin.settings.defaultFolder)
            .onChange(async (val) => {
            this.plugin.settings.defaultFolder = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.existingBehaviorName)
            .setDesc(t.existingBehaviorDesc)
            .addDropdown((dd) => dd
            .addOption('incremental', t.existingIncremental)
            .addOption('overwrite-keep-review', t.existingOverwriteKeepReview)
            .addOption('create-copy', t.existingCreateCopy)
            .setValue(this.plugin.settings.existingNoteBehavior)
            .onChange(async (val) => {
            this.plugin.settings.existingNoteBehavior = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.backupName)
            .setDesc(t.backupDesc)
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.backupBeforeModify).onChange(async (val) => {
            this.plugin.settings.backupBeforeModify = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.openAfterName)
            .setDesc(t.openAfterDesc)
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.openAfterImport).onChange(async (val) => {
            this.plugin.settings.openAfterImport = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.splitClippingsName)
            .setDesc(t.splitClippingsDesc)
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.splitClippingsByBook).onChange(async (val) => {
            this.plugin.settings.splitClippingsByBook = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.frontmatterName)
            .setDesc(t.frontmatterDesc)
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.includeFrontmatter).onChange(async (val) => {
            this.plugin.settings.includeFrontmatter = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.defaultTagsName)
            .setDesc(t.defaultTagsDesc)
            .addText((text) => text
            .setPlaceholder('reading, highlights')
            .setValue(this.plugin.settings.defaultTags)
            .onChange(async (val) => {
            this.plugin.settings.defaultTags = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl).setName(t.secStructure).setHeading();
        new obsidian_1.Setting(containerEl)
            .setName(t.layoutModeName)
            .setDesc(t.layoutModeDesc)
            .addDropdown((dd) => dd
            .addOption('chapter-list', t.layoutChapterList)
            .addOption('card-per-highlight', t.layoutCardPerHighlight)
            .setValue(this.plugin.settings.layoutMode)
            .onChange(async (val) => {
            this.plugin.settings.layoutMode = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.notesHeadingName)
            .setDesc(t.notesHeadingDesc)
            .addText((text) => text
            .setPlaceholder('Reading Notes')
            .setValue(this.plugin.settings.notesHeading)
            .onChange(async (val) => {
            this.plugin.settings.notesHeading = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.reviewHeadingName)
            .setDesc(t.reviewHeadingDesc)
            .addText((text) => text
            .setPlaceholder('Book Review')
            .setValue(this.plugin.settings.reviewHeading)
            .onChange(async (val) => {
            this.plugin.settings.reviewHeading = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.calloutTypeName)
            .setDesc(t.calloutTypeDesc)
            .addText((text) => text
            .setPlaceholder('Highlight')
            .setValue(this.plugin.settings.calloutType)
            .onChange(async (val) => {
            this.plugin.settings.calloutType = sanitizeCalloutType(val);
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.calloutFoldName)
            .setDesc(t.calloutFoldDesc)
            .addDropdown((dd) => dd
            .addOption('none', t.foldNone)
            .addOption('open', t.foldOpen)
            .addOption('closed', t.foldClosed)
            .setValue(this.plugin.settings.calloutFold)
            .onChange(async (val) => {
            this.plugin.settings.calloutFold = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.numberingName)
            .setDesc(t.numberingDesc)
            .addDropdown((dd) => dd
            .addOption('none', t.numNone)
            .addOption('sequential', t.numSeq)
            .addOption('by-label', t.numByLabel)
            .setValue(this.plugin.settings.highlightNumbering)
            .onChange(async (val) => {
            this.plugin.settings.highlightNumbering = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.labelStyleName)
            .setDesc(t.labelStyleDesc)
            .addDropdown((dd) => dd
            .addOption('colored-html', t.labelColored)
            .addOption('bold-markdown', t.labelBold)
            .addOption('tag', t.labelTag)
            .addOption('plain', t.labelPlain)
            .setValue(this.plugin.settings.labelStyle)
            .onChange(async (val) => {
            this.plugin.settings.labelStyle = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.noteStyleName)
            .setDesc(t.noteStyleDesc)
            .addDropdown((dd) => dd
            .addOption('highlight', t.noteHighlight)
            .addOption('italic', t.noteItalic)
            .addOption('bold', t.noteBold)
            .addOption('plain', t.notePlain)
            .setValue(this.plugin.settings.noteStyle)
            .onChange(async (val) => {
            this.plugin.settings.noteStyle = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.iconsName)
            .setDesc(t.iconsDesc)
            .addText((text) => text
            .setPlaceholder('🟨')
            .setValue(this.plugin.settings.highlightIcon)
            .onChange(async (val) => {
            this.plugin.settings.highlightIcon = val;
            await this.plugin.saveSettings();
            updatePreview();
        }))
            .addText((text) => text
            .setPlaceholder('📝')
            .setValue(this.plugin.settings.noteIcon)
            .onChange(async (val) => {
            this.plugin.settings.noteIcon = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl).setName(t.secPrefix).setHeading();
        containerEl.createEl('p', {
            text: t.prefixDesc,
            cls: 'setting-item-description'
        });
        const mapContainer = containerEl.createDiv({ cls: 'kt-color-map' });
        const drawMap = () => {
            mapContainer.empty();
            this.plugin.settings.colorMap.forEach((item, index) => {
                const row = mapContainer.createDiv({ cls: 'kt-color-row' });
                const letterInput = row.createEl('input', {
                    type: 'text',
                    value: item.letter,
                    cls: 'kt-letter-input',
                    attr: { maxlength: '12', placeholder: t.prefixPlaceholder, 'aria-label': 'Prefix' }
                });
                letterInput.onchange = async () => {
                    item.letter = letterInput.value.trim().slice(0, 12);
                    letterInput.value = item.letter;
                    await this.plugin.saveSettings();
                    updatePreview();
                };
                const colorInput = row.createEl('input', {
                    type: 'color',
                    value: sanitizeHexColor(item.color),
                    cls: 'kt-color-input',
                    attr: { 'aria-label': 'Label color' }
                });
                colorInput.onchange = async () => {
                    item.color = sanitizeHexColor(colorInput.value);
                    await this.plugin.saveSettings();
                    updatePreview();
                };
                const labelInput = row.createEl('input', {
                    type: 'text',
                    value: item.label,
                    cls: 'kt-label-input',
                    attr: { placeholder: t.labelPlaceholder }
                });
                labelInput.onchange = async () => {
                    item.label = labelInput.value.trim();
                    await this.plugin.saveSettings();
                    updatePreview();
                };
                const delBtn = row.createEl('button', { text: t.deleteBtn });
                delBtn.onclick = async () => {
                    this.plugin.settings.colorMap.splice(index, 1);
                    await this.plugin.saveSettings();
                    drawMap();
                    updatePreview();
                };
            });
        };
        drawMap();
        new obsidian_1.Setting(containerEl)
            .addButton((btn) => btn.setButtonText(t.addLabelBtn).onClick(async () => {
            this.plugin.settings.colorMap.push({ letter: 'X', color: '#3b82f6', label: 'Custom' });
            await this.plugin.saveSettings();
            drawMap();
            updatePreview();
        }))
            .addButton((btn) => btn.setButtonText(t.resetBtn).onClick(async () => {
            this.plugin.settings.colorMap = cloneColorMap(DEFAULT_COLOR_MAP);
            this.plugin.settings.nativeColorMap = { ...DEFAULT_NATIVE_COLOR_MAP };
            await this.plugin.saveSettings();
            drawMap();
            updatePreview();
            new obsidian_1.Notice(t.resetNotice);
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.nativeColorName)
            .setDesc(t.nativeColorDesc)
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.useNativeColorFallback).onChange(async (val) => {
            this.plugin.settings.useNativeColorFallback = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        const nativeGrid = containerEl.createDiv({ cls: 'kt-native-color-grid' });
        const colorLabels = {
            yellow: t.colorYellow,
            pink: t.colorPink,
            blue: t.colorBlue,
            orange: t.colorOrange
        };
        NATIVE_COLOR_KEYS.forEach((colorKey) => {
            const itemEl = nativeGrid.createDiv({ cls: 'kt-native-color-item' });
            itemEl.createSpan({ text: colorLabels[colorKey] });
            const prefixInput = itemEl.createEl('input', {
                type: 'text',
                value: this.plugin.settings.nativeColorMap[colorKey],
                attr: { maxlength: '12', placeholder: DEFAULT_NATIVE_COLOR_MAP[colorKey] }
            });
            prefixInput.onchange = async () => {
                this.plugin.settings.nativeColorMap[colorKey] = prefixInput.value.trim().slice(0, 12);
                prefixInput.value = this.plugin.settings.nativeColorMap[colorKey];
                await this.plugin.saveSettings();
                updatePreview();
            };
        });
        new obsidian_1.Setting(containerEl).setName(t.secPreview).setHeading();
        const previewBox = containerEl.createDiv({ cls: 'kt-preview-box' });
        previewCodeEl = previewBox.createEl('pre', { cls: 'kt-preview-code' });
        updatePreview();
    }
}
