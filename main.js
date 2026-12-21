"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mergeOcrLinesByNumbering = exports.applyExternalNotesToMarkdown = exports.analyzeNoteStructure = exports.resolveCardRenderMode = exports.autoMatchExternalNotes = exports.parseTargetMarkdownHighlights = exports.parseExternalNotesToIR = exports.extractDocxTextWithColors = exports.VIEW_TYPE_EXTERNAL_WORKBENCH = void 0;
const obsidian_1 = require("obsidian");
exports.VIEW_TYPE_EXTERNAL_WORKBENCH = 'kt-external-workbench';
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
    defaultFolder: 'BookNote',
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
    highlightIconMode: 'color-square',
    labelContentMode: 'full',
    labelStyle: 'colored-html',
    noteStyle: 'highlight',
    highlightNumbering: 'none',
    highlightIcon: '🟨',
    noteIcon: '📝',
    useNativeColorFallback: true,
    nativeColorMap: { ...DEFAULT_NATIVE_COLOR_MAP },
    colorMap: DEFAULT_COLOR_MAP,
    ocrEngine: 'macos-vision',
    ocrApiEndpoint: 'https://api.openai.com/v1/chat/completions',
    ocrApiKey: '',
    ocrModel: 'gpt-4o-mini',
    ocrCustomPrompt: '',
    bookShelfMeta: {}
};
const VALID_CALLOUT_FOLDS = ['none', 'open', 'closed'];
const VALID_LABEL_STYLES = ['colored-html', 'bold-markdown', 'tag', 'plain'];
const VALID_HIGHLIGHT_ICON_MODES = ['color-square', 'color-dot', 'color-emoji', 'none'];
const VALID_LABEL_CONTENT_MODES = ['none', 'prefix', 'full'];
const VALID_NOTE_STYLES = ['highlight', 'italic', 'bold', 'plain'];
const VALID_NUMBERING_MODES = ['none', 'sequential', 'by-label'];
const VALID_EXISTING_BEHAVIORS = ['incremental', 'overwrite-keep-review', 'create-copy'];
const VALID_LAYOUT_MODES = ['chapter-list', 'card-per-highlight'];
const VALID_LANGUAGES = ['auto', 'en', 'zh', 'es', 'ja', 'fr', 'de'];
const VALID_OCR_ENGINES = ['macos-vision', 'openai-compatible', 'gemini'];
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
function asRecord(val) {
    return val && typeof val === 'object' && !Array.isArray(val) ? val : null;
}
function isOneOf(val, allowed) {
    return typeof val === 'string' && allowed.includes(val);
}
function collectMarkdownFilesInFolder(folder, skipBackups = false) {
    const result = [];
    for (const child of folder.children) {
        if (child instanceof obsidian_1.TFile) {
            if (child.extension === 'md')
                result.push(child);
        }
        else if (child instanceof obsidian_1.TFolder) {
            if (skipBackups && child.name === '_kt-backups')
                continue;
            result.push(...collectMarkdownFilesInFolder(child, skipBackups));
        }
    }
    return result;
}
function collectBackupFilesInFolder(folder) {
    const result = [];
    for (const child of folder.children) {
        if (child instanceof obsidian_1.TFolder) {
            if (child.name === '_kt-backups') {
                result.push(...collectMarkdownFilesInFolder(child, false));
            }
            else {
                result.push(...collectBackupFilesInFolder(child));
            }
        }
    }
    return result;
}
function findFileCaseInsensitive(app, candidatePath) {
    const direct = app.vault.getAbstractFileByPath(candidatePath);
    if (direct instanceof obsidian_1.TFile)
        return direct;
    const slashIdx = candidatePath.lastIndexOf('/');
    const parentPath = slashIdx >= 0 ? candidatePath.slice(0, slashIdx) : '';
    const parentAbs = parentPath ? app.vault.getAbstractFileByPath(parentPath) : app.vault.getRoot();
    if (!(parentAbs instanceof obsidian_1.TFolder))
        return null;
    const lowerCandidate = candidatePath.toLowerCase();
    for (const child of parentAbs.children) {
        if (child instanceof obsidian_1.TFile && child.path.toLowerCase() === lowerCandidate) {
            return child;
        }
    }
    return null;
}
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
const COLOR_EMOJI_PALETTE = [
    { emoji: '🟥', r: 217, g: 43, b: 43 },
    { emoji: '🟧', r: 230, g: 115, b: 25 },
    { emoji: '🟨', r: 224, g: 168, b: 16 },
    { emoji: '🟩', r: 22, g: 148, b: 68 },
    { emoji: '🟦', r: 28, g: 92, b: 212 },
    { emoji: '🟪', r: 138, g: 43, b: 196 },
    { emoji: '🟫', r: 139, g: 90, b: 43 },
    { emoji: '⬛', r: 28, g: 28, b: 32 },
    { emoji: '⬜', r: 235, g: 235, b: 240 }
];
function hexToNearestColorEmoji(hex) {
    const clean = sanitizeHexColor(hex);
    const r = parseInt(clean.slice(1, 3), 16);
    const g = parseInt(clean.slice(3, 5), 16);
    const b = parseInt(clean.slice(5, 7), 16);
    let best = COLOR_EMOJI_PALETTE[2].emoji;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const item of COLOR_EMOJI_PALETTE) {
        const dr = r - item.r;
        const dg = g - item.g;
        const db = b - item.b;
        const dist = dr * dr + dg * dg + db * db;
        if (dist < bestDist) {
            bestDist = dist;
            best = item.emoji;
        }
    }
    return best;
}
function buildHighlightMarker(colorHex, mode) {
    switch (mode) {
        case 'color-square':
            return `<span style="color: ${sanitizeHexColor(colorHex)}">■</span>`;
        case 'color-dot':
            return `<span style="color: ${sanitizeHexColor(colorHex)}">●</span>`;
        case 'color-emoji':
            return hexToNearestColorEmoji(colorHex);
        case 'none':
        default:
            return '';
    }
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
        .replace(/\.(html?|txt|md|annotation|json|mrexpt)$/i, '')
        .replace(/\s*-\s*Notebook$/i, '')
        .split('')
        .map((ch) => {
        const code = ch.charCodeAt(0);
        return code <= 31 || code === 127 ? ' ' : ch;
    })
        .join('')
        .replace(/[\\/:*?"<>|#^[\]]/g, '-')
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
        this.registerView(exports.VIEW_TYPE_EXTERNAL_WORKBENCH, (leaf) => new ExternalNoteWorkbenchView(leaf, this));
        this.addRibbonIcon('book', 'BookNote Studio', () => {
            void this.openWorkbench();
        });
        this.addCommand({
            id: 'open-external-workbench',
            name: 'Open Studio',
            callback: () => {
                void this.openWorkbench();
            }
        });
        this.addCommand({
            id: 'run-kindle-import',
            name: 'Quick Import Reading Notes Modal (Kindle / Readest / Thorium / TXT / MD)',
            callback: () => {
                this.openFilePicker();
            }
        });
        this.registerEvent(this.app.vault.on('rename', (file, oldPath) => {
            if (!(file instanceof obsidian_1.TFolder))
                return;
            const currentEffective = this.getEffectiveFolderPath();
            if (!currentEffective)
                return;
            if ((0, obsidian_1.normalizePath)(oldPath) === (0, obsidian_1.normalizePath)(currentEffective)) {
                this.settings.defaultFolder = file.path;
                void this.saveSettings().then(() => {
                    this.refreshOpenWorkbenches();
                });
            }
        }));
        this.addSettingTab(new KindleTransformationSettingTab(this.app, this));
    }
    getEffectiveFolderPath() {
        const raw = this.settings.defaultFolder.trim();
        if (raw === '/')
            return '';
        const cleaned = raw.replace(/^\/+|\/+$/g, '');
        return cleaned || 'BookNote';
    }
    async openWorkbench() {
        const existing = this.app.workspace.getLeavesOfType(exports.VIEW_TYPE_EXTERNAL_WORKBENCH);
        if (existing.length > 0) {
            await this.app.workspace.revealLeaf(existing[0]);
            return;
        }
        const leaf = this.app.workspace.getLeaf('tab');
        await leaf.setViewState({ type: exports.VIEW_TYPE_EXTERNAL_WORKBENCH, active: true });
        await this.app.workspace.revealLeaf(leaf);
    }
    async loadSettings() {
        const rawLoaded = await this.loadData();
        const saved = asRecord(rawLoaded);
        const rawColorMap = saved && Array.isArray(saved.colorMap) ? saved.colorMap : null;
        const validColorMap = rawColorMap && rawColorMap.length > 0
            ? rawColorMap
                .map((item) => {
                const rec = asRecord(item);
                if (!rec || typeof rec.letter !== 'string' || typeof rec.color !== 'string' || typeof rec.label !== 'string') {
                    return null;
                }
                const letter = rec.letter.trim().slice(0, 12);
                if (!letter)
                    return null;
                return {
                    letter,
                    color: sanitizeHexColor(rec.color),
                    label: rec.label.trim()
                };
            })
                .filter((item) => item !== null)
            : cloneColorMap(DEFAULT_COLOR_MAP);
        const savedNative = asRecord(saved === null || saved === void 0 ? void 0 : saved.nativeColorMap);
        const nativeColorMap = {
            yellow: typeof (savedNative === null || savedNative === void 0 ? void 0 : savedNative.yellow) === 'string'
                ? savedNative.yellow.trim().slice(0, 12)
                : DEFAULT_NATIVE_COLOR_MAP.yellow,
            pink: typeof (savedNative === null || savedNative === void 0 ? void 0 : savedNative.pink) === 'string'
                ? savedNative.pink.trim().slice(0, 12)
                : DEFAULT_NATIVE_COLOR_MAP.pink,
            blue: typeof (savedNative === null || savedNative === void 0 ? void 0 : savedNative.blue) === 'string'
                ? savedNative.blue.trim().slice(0, 12)
                : DEFAULT_NATIVE_COLOR_MAP.blue,
            orange: typeof (savedNative === null || savedNative === void 0 ? void 0 : savedNative.orange) === 'string'
                ? savedNative.orange.trim().slice(0, 12)
                : DEFAULT_NATIVE_COLOR_MAP.orange
        };
        const migratedBehavior = isOneOf(saved === null || saved === void 0 ? void 0 : saved.existingNoteBehavior, VALID_EXISTING_BEHAVIORS)
            ? saved.existingNoteBehavior
            : typeof (saved === null || saved === void 0 ? void 0 : saved.updateExistingNotes) === 'boolean'
                ? saved.updateExistingNotes
                    ? 'incremental'
                    : 'create-copy'
                : DEFAULT_SETTINGS.existingNoteBehavior;
        const rawMeta = asRecord(saved === null || saved === void 0 ? void 0 : saved.bookShelfMeta);
        const bookShelfMeta = {};
        if (rawMeta) {
            for (const [k, v] of Object.entries(rawMeta)) {
                const entry = asRecord(v);
                if (!entry)
                    continue;
                const meta = {};
                if (entry.status === 'reading' || entry.status === 'reviewing' || entry.status === 'done') {
                    meta.status = entry.status;
                }
                if (typeof entry.coverUrl === 'string')
                    meta.coverUrl = entry.coverUrl;
                if (typeof entry.coverTheme === 'string')
                    meta.coverTheme = entry.coverTheme;
                bookShelfMeta[k] = meta;
            }
        }
        this.settings = {
            language: isOneOf(saved === null || saved === void 0 ? void 0 : saved.language, VALID_LANGUAGES) ? saved.language : DEFAULT_SETTINGS.language,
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
            layoutMode: isOneOf(saved === null || saved === void 0 ? void 0 : saved.layoutMode, VALID_LAYOUT_MODES) ? saved.layoutMode : DEFAULT_SETTINGS.layoutMode,
            calloutType: typeof (saved === null || saved === void 0 ? void 0 : saved.calloutType) === 'string'
                ? sanitizeCalloutType(saved.calloutType)
                : DEFAULT_SETTINGS.calloutType,
            calloutFold: isOneOf(saved === null || saved === void 0 ? void 0 : saved.calloutFold, VALID_CALLOUT_FOLDS) ? saved.calloutFold : DEFAULT_SETTINGS.calloutFold,
            highlightIconMode: isOneOf(saved === null || saved === void 0 ? void 0 : saved.highlightIconMode, VALID_HIGHLIGHT_ICON_MODES)
                ? saved.highlightIconMode
                : typeof (saved === null || saved === void 0 ? void 0 : saved.highlightIcon) === 'string' && saved.highlightIcon.trim() === ''
                    ? 'none'
                    : DEFAULT_SETTINGS.highlightIconMode,
            labelContentMode: isOneOf(saved === null || saved === void 0 ? void 0 : saved.labelContentMode, VALID_LABEL_CONTENT_MODES)
                ? saved.labelContentMode
                : DEFAULT_SETTINGS.labelContentMode,
            labelStyle: isOneOf(saved === null || saved === void 0 ? void 0 : saved.labelStyle, VALID_LABEL_STYLES) ? saved.labelStyle : DEFAULT_SETTINGS.labelStyle,
            noteStyle: isOneOf(saved === null || saved === void 0 ? void 0 : saved.noteStyle, VALID_NOTE_STYLES) ? saved.noteStyle : DEFAULT_SETTINGS.noteStyle,
            highlightNumbering: isOneOf(saved === null || saved === void 0 ? void 0 : saved.highlightNumbering, VALID_NUMBERING_MODES)
                ? saved.highlightNumbering
                : DEFAULT_SETTINGS.highlightNumbering,
            highlightIcon: typeof (saved === null || saved === void 0 ? void 0 : saved.highlightIcon) === 'string' ? saved.highlightIcon : DEFAULT_SETTINGS.highlightIcon,
            noteIcon: typeof (saved === null || saved === void 0 ? void 0 : saved.noteIcon) === 'string' ? saved.noteIcon : DEFAULT_SETTINGS.noteIcon,
            useNativeColorFallback: typeof (saved === null || saved === void 0 ? void 0 : saved.useNativeColorFallback) === 'boolean'
                ? saved.useNativeColorFallback
                : DEFAULT_SETTINGS.useNativeColorFallback,
            nativeColorMap,
            colorMap: validColorMap.length > 0 ? validColorMap : cloneColorMap(DEFAULT_COLOR_MAP),
            ocrEngine: isOneOf(saved === null || saved === void 0 ? void 0 : saved.ocrEngine, VALID_OCR_ENGINES) ? saved.ocrEngine : DEFAULT_SETTINGS.ocrEngine,
            ocrApiEndpoint: typeof (saved === null || saved === void 0 ? void 0 : saved.ocrApiEndpoint) === 'string' ? saved.ocrApiEndpoint : DEFAULT_SETTINGS.ocrApiEndpoint,
            ocrApiKey: typeof (saved === null || saved === void 0 ? void 0 : saved.ocrApiKey) === 'string' ? saved.ocrApiKey : DEFAULT_SETTINGS.ocrApiKey,
            ocrModel: typeof (saved === null || saved === void 0 ? void 0 : saved.ocrModel) === 'string' ? saved.ocrModel : DEFAULT_SETTINGS.ocrModel,
            ocrCustomPrompt: typeof (saved === null || saved === void 0 ? void 0 : saved.ocrCustomPrompt) === 'string' ? saved.ocrCustomPrompt : DEFAULT_SETTINGS.ocrCustomPrompt,
            bookShelfMeta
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
        return findFileCaseInsensitive(this.app, candidatePath);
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
    getBackupFolderPath(existingFile) {
        const configuredFolder = this.getEffectiveFolderPath();
        if (configuredFolder) {
            return (0, obsidian_1.normalizePath)(`${configuredFolder}/_kt-backups`);
        }
        const parentPath = existingFile && existingFile.parent && existingFile.parent.path !== '/' ? existingFile.parent.path : '';
        return parentPath ? (0, obsidian_1.normalizePath)(`${parentPath}/_kt-backups`) : '_kt-backups';
    }
    getBackupFiles(forBook) {
        const backupFolderPath = this.getBackupFolderPath(forBook);
        const targetFolder = this.app.vault.getAbstractFileByPath(backupFolderPath);
        let allBackups = [];
        if (targetFolder instanceof obsidian_1.TFolder) {
            allBackups = collectMarkdownFilesInFolder(targetFolder, false);
        }
        else if (!forBook && !this.getEffectiveFolderPath()) {
            allBackups = collectBackupFilesInFolder(this.app.vault.getRoot());
        }
        const filtered = forBook
            ? allBackups.filter((f) => f.basename.startsWith(`${forBook.basename}_`))
            : allBackups;
        return filtered.sort((a, b) => b.stat.mtime - a.stat.mtime);
    }
    async createBackupCopy(existingFile, existingContent, force = false) {
        if (!force && !this.settings.backupBeforeModify)
            return null;
        try {
            // Lazy creation: _kt-backups is only created on actual backup write, never on plugin install/load
            const backupFolder = this.getBackupFolderPath(existingFile);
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
    async createManualBackup(existingFile) {
        const existingContent = await this.app.vault.read(existingFile);
        return this.createBackupCopy(existingFile, existingContent, true);
    }
    getStrings() {
        return I18N[resolveLanguage(this.settings.language)];
    }
    getStudioStrings() {
        return I18N_STUDIO[resolveLanguage(this.settings.language)];
    }
    refreshOpenWorkbenches() {
        const leaves = this.app.workspace.getLeavesOfType(exports.VIEW_TYPE_EXTERNAL_WORKBENCH);
        for (const leaf of leaves) {
            if (leaf.view instanceof ExternalNoteWorkbenchView) {
                leaf.view.render();
            }
        }
    }
    openFilePicker() {
        new TransformationModal(this.app, this.getStrings(), async (files) => {
            await this.importReadingFiles(files, this.settings.openAfterImport);
        }).open();
    }
    async importReadingFiles(files, openInEditor = true) {
        let createdNoteCount = 0;
        let updatedNoteCount = 0;
        let overwrittenNoteCount = 0;
        let backupCount = 0;
        let totalAdded = 0;
        let totalSkipped = 0;
        let lastTouchedFile = null;
        const folderPath = this.getEffectiveFolderPath();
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
                    return findFileCaseInsensitive(this.app, candidate) !== null;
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
            if (openInEditor && lastTouchedFile) {
                await this.app.workspace.getLeaf(false).openFile(lastTouchedFile);
            }
        }
        else if (totalSkipped > 0 && lastTouchedFile) {
            new obsidian_1.Notice(`✅ Already up to date (${totalSkipped} duplicates skipped).`);
            if (openInEditor) {
                await this.app.workspace.getLeaf(false).openFile(lastTouchedFile);
            }
        }
        return lastTouchedFile;
    }
    parseReadingDocuments(content, fileName) {
        const trimmed = content.trim();
        const lowerName = fileName.toLowerCase();
        if (lowerName.endsWith('.annotation') ||
            lowerName.endsWith('.json') ||
            (trimmed.startsWith('{') && (trimmed.includes('"AnnotationSet"') || trimmed.includes('"entries"')))) {
            try {
                const parsed = JSON.parse(trimmed);
                const parsedObj = asRecord(parsed);
                if (parsedObj && Array.isArray(parsedObj.entries)) {
                    return [this.parseKOReaderJson(parsedObj, fileName)];
                }
            }
            catch (_a) {
                // Fall through to Thorium parser
            }
            return [this.parseThoriumAnnotationJson(content, fileName)];
        }
        if (lowerName.endsWith('.html') || lowerName.endsWith('.htm') || /^<!doctype html|<html\b/i.test(trimmed)) {
            return [this.parseKindleHTML(content, fileName)];
        }
        if (trimmed.includes('==========')) {
            return this.parseKindleClippings(content, fileName, this.settings.splitClippingsByBook);
        }
        if (lowerName.endsWith('.mrexpt') || /(?:^|\n)#\r?\n\d+\r?\n/.test(trimmed)) {
            return [this.parseMoonReaderExport(content, fileName)];
        }
        if (trimmed.includes('-------------------') &&
            (/【(?:笔记|Note|标注|Highlight)】/i.test(trimmed) || /\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed))) {
            return [this.parseBooxTxt(content, fileName)];
        }
        if (trimmed.includes('◆') || /来自微信读书|\d{4}\/\d{1,2}\/\d{1,2}\s*发表想法/.test(trimmed)) {
            return [this.parseWeReadText(content, fileName)];
        }
        const appleSidebarDateMatches = trimmed.match(/^(?:Today|Yesterday|今天|昨天|\d{4}年\d{1,2}月\d{1,2}日|[A-Z][a-z]{2,8}\s+\d{1,2},?\s+\d{4}|\d{1,2}\s+[A-Z][a-z]{2,8}\s+\d{4})$/gim);
        if (/Excerpt From|摘录来自|摘錄來自/i.test(trimmed) ||
            (appleSidebarDateMatches &&
                (appleSidebarDateMatches.length >= 2 ||
                    (appleSidebarDateMatches.length >= 1 && /Highlights\s*&\s*Notes|高亮与笔记|重點與附註/i.test(trimmed))))) {
            return [this.parseAppleBooksText(content, fileName)];
        }
        if (lowerName.endsWith('.md') || /^#{1,6}\s+|^>\s+/m.test(trimmed)) {
            return [this.parseMarkdownHighlights(content, fileName)];
        }
        return [this.parseGenericPlainText(content, fileName)];
    }
    parseKOReaderJson(data, fileName) {
        const rawTitle = (typeof (data === null || data === void 0 ? void 0 : data.title) === 'string' && data.title.trim()) || sanitizeFileName(fileName);
        const author = typeof (data === null || data === void 0 ? void 0 : data.author) === 'string' ? data.author.trim() : '';
        const entries = Array.isArray(data === null || data === void 0 ? void 0 : data.entries) ? data.entries : [];
        const highlights = [];
        for (const entry of entries) {
            if (!entry || typeof entry !== 'object')
                continue;
            const rec = entry;
            const text = typeof rec.text === 'string' ? rec.text.trim() : '';
            const note = typeof rec.note === 'string' ? rec.note.trim() : '';
            const chapter = typeof rec.chapter === 'string' ? rec.chapter.trim() : '';
            const color = typeof rec.color === 'string' ? normalizeNativeColor(rec.color) : undefined;
            if (text) {
                highlights.push({ chapter, text, note, color });
            }
            else if (note) {
                highlights.push({ chapter, text: note, note: '', color });
            }
        }
        return {
            source: 'KOReader',
            bookTitle: rawTitle,
            author,
            highlights
        };
    }
    parseWeReadText(text, fileName) {
        const lines = text.replace(/\uFEFF/g, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
        let bookTitle = '';
        let author = '';
        let currentChapter = '';
        const highlights = [];
        let i = 0;
        while (i < lines.length && !lines[i].trim())
            i++;
        const headerLines = [];
        while (i < lines.length) {
            const t = lines[i].trim();
            if (!t) {
                i++;
                continue;
            }
            if (t.startsWith('◆') || t.startsWith('>>') || /发表想法/.test(t))
                break;
            if (/^\d+\s*个笔记$|^共\s*\d+\s*条笔记$|^来自微信读书$|^微信读书$/.test(t)) {
                i++;
                continue;
            }
            headerLines.push(t);
            i++;
            if (headerLines.length >= 2)
                break;
        }
        if (headerLines.length >= 1) {
            bookTitle = headerLines[0].replace(/^《|》$/g, '').trim();
        }
        if (headerLines.length >= 2) {
            author = headerLines[1].replace(/^(?:作者|Author)[:：]\s*/i, '').trim();
        }
        let pendingThought = [];
        let inThought = false;
        while (i < lines.length) {
            const t = lines[i].trim();
            i++;
            if (!t)
                continue;
            if (/^来自微信读书$|^微信读书$|^\d+\s*个笔记$|^共\s*\d+\s*条笔记$/.test(t))
                continue;
            if (t.startsWith('◆')) {
                currentChapter = t.replace(/^◆+\s*/, '').trim();
                inThought = false;
                pendingThought = [];
                continue;
            }
            if (/^\d{4}[/.-]\d{1,2}[/.-]\d{1,2}\s*发表想法/.test(t) || /^发表想法[:：]?$/.test(t)) {
                inThought = true;
                pendingThought = [];
                continue;
            }
            if (/^原文[:：]/.test(t)) {
                const quote = t.replace(/^原文[:：]\s*/, '').trim();
                const note = pendingThought.join('\n').trim();
                if (quote) {
                    highlights.push({ chapter: currentChapter, text: quote, note });
                }
                else if (note) {
                    highlights.push({ chapter: currentChapter, text: note, note: '' });
                }
                inThought = false;
                pendingThought = [];
                continue;
            }
            if (inThought && !t.startsWith('>>')) {
                pendingThought.push(t);
                continue;
            }
            if (t.startsWith('>>')) {
                inThought = false;
                pendingThought = [];
                const quote = t.replace(/^>>+\s*/, '').trim();
                if (quote) {
                    highlights.push({ chapter: currentChapter, text: quote, note: '' });
                }
                continue;
            }
            const inlineNote = t.match(/^(?:想法|笔记|批注|注|Note)[:：]\s*(.+)$/i);
            if (inlineNote && highlights.length > 0) {
                const prev = highlights[highlights.length - 1];
                prev.note = prev.note ? `${prev.note}\n${inlineNote[1].trim()}` : inlineNote[1].trim();
                continue;
            }
            if (highlights.length > 0) {
                const prev = highlights[highlights.length - 1];
                prev.note = prev.note ? `${prev.note}\n${t}` : t;
            }
            else {
                highlights.push({ chapter: currentChapter, text: t, note: '' });
            }
        }
        return {
            source: 'WeRead (微信读书)',
            bookTitle: bookTitle || sanitizeFileName(fileName),
            author,
            highlights
        };
    }
    parseAppleBooksText(text, fileName) {
        const cleaned = text.replace(/\uFEFF/g, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        let bookTitle = '';
        let author = '';
        const highlights = [];
        // macOS Apple Books sidebar copy-paste (blocks delimited by Today / Yesterday / date lines)
        if (!/Excerpt From|摘录来自|摘錄來自/i.test(cleaned)) {
            const sidebarBlocks = cleaned.split(/^(?:Today|Yesterday|今天|昨天|\d{4}年\d{1,2}月\d{1,2}日|[A-Z][a-z]{2,8}\s+\d{1,2},?\s+\d{4}|\d{1,2}\s+[A-Z][a-z]{2,8}\s+\d{4})$/im);
            for (const rawBlock of sidebarBlocks) {
                const lines = rawBlock
                    .split('\n')
                    .map((l) => l.replace(/\t\d{1,5}$/, '').trim())
                    .filter((l) => l.length > 0 &&
                    !/^(?:Highlights\s*&\s*Notes|高亮与笔记|重點與附註)$/i.test(l) &&
                    !/^\d{1,5}$/.test(l));
                if (lines.length === 0)
                    continue;
                const explicitNoteIdx = lines.findIndex((l) => /^(?:Note|Notes|笔记|批注)[:：]\s*/i.test(l));
                let quoteText = '';
                let noteText = '';
                if (explicitNoteIdx !== -1) {
                    quoteText = lines
                        .slice(0, explicitNoteIdx)
                        .map((l) => l.replace(/^[“"「『]+|[”"」』]+$/g, '').trim())
                        .join('\n')
                        .trim();
                    noteText = lines
                        .slice(explicitNoteIdx)
                        .map((l, idx) => (idx === 0 ? l.replace(/^(?:Note|Notes|笔记|批注)[:：]\s*/i, '').trim() : l))
                        .join('\n')
                        .trim();
                }
                else if (lines.length >= 2) {
                    quoteText = lines[0].replace(/^[“"「『]+|[”"」』]+$/g, '').trim();
                    noteText = lines.slice(1).join('\n').trim();
                }
                else {
                    quoteText = lines[0].replace(/^[“"「『]+|[”"」』]+$/g, '').trim();
                }
                if (quoteText) {
                    highlights.push({ chapter: '', text: quoteText, note: noteText });
                }
            }
            return {
                source: 'Apple Books',
                bookTitle: bookTitle || sanitizeFileName(fileName),
                author,
                highlights
            };
        }
        const chunks = cleaned.split(/(?:This material may be protected by copyright\.?|此材料可能受版权保护[。.]?|此資料可能受版權保護[。.]?|^-{3,}$)/im);
        for (const rawChunk of chunks) {
            const chunk = rawChunk.trim();
            if (!chunk)
                continue;
            const excerptIdx = chunk.search(/(?:^|\n)(?:Excerpt From|摘录来自|摘錄來自)\b/i);
            let bodyPart = chunk;
            if (excerptIdx !== -1) {
                bodyPart = chunk.slice(0, excerptIdx).trim();
                const metaLines = chunk
                    .slice(excerptIdx)
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean);
                if (metaLines.length >= 2 && !bookTitle) {
                    bookTitle = metaLines[1].replace(/^《|》$/g, '').trim();
                }
                if (metaLines.length >= 3 && !author) {
                    author = metaLines[2].trim();
                }
            }
            if (!bodyPart)
                continue;
            const lines = bodyPart.split('\n').map((l) => l.trim()).filter(Boolean);
            const quoteParts = [];
            const noteParts = [];
            let inNote = false;
            for (const line of lines) {
                const noteM = line.match(/^(?:Note|Notes|笔记|批注)[:：]\s*(.+)$/i);
                if (noteM) {
                    inNote = true;
                    noteParts.push(noteM[1].trim());
                    continue;
                }
                if (inNote) {
                    noteParts.push(line);
                }
                else {
                    quoteParts.push(line.replace(/^[“"「『]+|[”"」』]+$/g, '').trim());
                }
            }
            const quoteText = quoteParts.filter(Boolean).join('\n').trim();
            if (quoteText) {
                highlights.push({ chapter: '', text: quoteText, note: noteParts.join('\n').trim() });
            }
        }
        return {
            source: 'Apple Books',
            bookTitle: bookTitle || sanitizeFileName(fileName),
            author,
            highlights
        };
    }
    parseMoonReaderExport(text, fileName) {
        const cleaned = text.replace(/\uFEFF/g, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        const blocks = cleaned.split(/(?:^|\n)#\n/);
        let bookTitle = '';
        const highlights = [];
        for (const block of blocks) {
            const fields = block.split('\n');
            if (fields.length < 10)
                continue;
            if (!/^\d+$/.test((fields[0] || '').trim()))
                continue;
            if (!bookTitle && fields[1] && fields[1].trim()) {
                bookTitle = fields[1].trim();
            }
            const decodeBr = (s) => (s || '').replace(/<BR\s*\/?>/gi, '\n').trim();
            const f11 = decodeBr(fields[11] || '');
            const f12 = decodeBr(fields[12] || '');
            let highlightText = '';
            let noteText = '';
            if (f12) {
                highlightText = f12;
                noteText = f11;
            }
            else if (f11) {
                highlightText = f11;
            }
            if (highlightText) {
                highlights.push({ chapter: '', text: highlightText, note: noteText });
            }
        }
        return {
            source: 'Moon+ Reader (静读天下)',
            bookTitle: bookTitle || sanitizeFileName(fileName),
            author: '',
            highlights
        };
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
        const rawData = JSON.parse(jsonText);
        const data = asRecord(rawData);
        const about = asRecord(data === null || data === void 0 ? void 0 : data.about);
        const rawTitle = (typeof (about === null || about === void 0 ? void 0 : about['dc:title']) === 'string' && about['dc:title']) ||
            (typeof (data === null || data === void 0 ? void 0 : data.title) === 'string' && data.title) ||
            sanitizeFileName(fileName);
        let author = '';
        const rawCreator = about === null || about === void 0 ? void 0 : about['dc:creator'];
        if (Array.isArray(rawCreator)) {
            author = rawCreator.filter((v) => typeof v === 'string').join(', ');
        }
        else if (typeof rawCreator === 'string') {
            author = rawCreator;
        }
        const items = Array.isArray(data === null || data === void 0 ? void 0 : data.items) ? data.items : [];
        const highlights = [];
        for (const rawItem of items) {
            const item = asRecord(rawItem);
            if (!item)
                continue;
            if (item.motivation === 'bookmarking')
                continue;
            let highlightText = '';
            const target = asRecord(item.target);
            const rawSelector = target === null || target === void 0 ? void 0 : target.selector;
            const selectors = Array.isArray(rawSelector)
                ? rawSelector
                : rawSelector
                    ? [rawSelector]
                    : [];
            for (const rawSel of selectors) {
                const sel = asRecord(rawSel);
                if (sel && sel.type === 'TextQuoteSelector' && typeof sel.exact === 'string') {
                    highlightText = sel.exact.trim();
                    break;
                }
            }
            let noteText = '';
            const bodyObj = asRecord(item.body);
            if (typeof (bodyObj === null || bodyObj === void 0 ? void 0 : bodyObj.value) === 'string') {
                noteText = bodyObj.value.trim();
            }
            else if (Array.isArray(item.body)) {
                noteText = item.body
                    .map((rawB) => {
                    const b = asRecord(rawB);
                    return typeof (b === null || b === void 0 ? void 0 : b.value) === 'string' ? b.value.trim() : '';
                })
                    .filter(Boolean)
                    .join('\n');
            }
            // If Thorium annotation has a tag and user didn't already put a prefix in noteText, preserve it cleanly
            if (!noteText && typeof (bodyObj === null || bodyObj === void 0 ? void 0 : bodyObj.tag) === 'string' && bodyObj.tag.trim()) {
                noteText = bodyObj.tag.trim();
            }
            let chapter = '';
            const targetMeta = asRecord(target === null || target === void 0 ? void 0 : target.meta);
            const headings = targetMeta === null || targetMeta === void 0 ? void 0 : targetMeta.headings;
            if (Array.isArray(headings) && headings.length > 0) {
                const first = headings[0];
                const firstObj = asRecord(first);
                chapter = typeof first === 'string' ? first.trim() : typeof (firstObj === null || firstObj === void 0 ? void 0 : firstObj.txt) === 'string' ? firstObj.txt.trim() : '';
            }
            else if (typeof headings === 'string') {
                chapter = headings.trim();
            }
            const rawColor = typeof (bodyObj === null || bodyObj === void 0 ? void 0 : bodyObj.color) === 'string' ? bodyObj.color : '';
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
            const isNonAscii = Array.from(key).some((ch) => ch.charCodeAt(0) > 127);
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
        const marker = buildHighlightMarker(style.color, this.settings.highlightIconMode);
        const noteIcon = this.settings.noteIcon.trim();
        const labelBadge = buildStyledLabelBadge(style, this.settings.labelStyle, this.settings.labelContentMode);
        const headerTokens = [marker, numberBadge.trim(), labelBadge].filter((tok) => tok.length > 0);
        const headerPrefix = headerTokens.join(' ');
        if (this.settings.layoutMode === 'card-per-highlight') {
            const calloutType = sanitizeCalloutType(this.settings.calloutType);
            const foldMarker = this.settings.calloutFold === 'open' ? '+' : this.settings.calloutFold === 'closed' ? '-' : '';
            const formattedHighlight = formatBlockquoteText(highlightText, '> ');
            const cardHeader = headerPrefix || style.label;
            let card = `> [!${calloutType}]${foldMarker} ${cardHeader}\n`;
            card += `> ${formattedHighlight}\n`;
            if (noteContent) {
                card += `>\n`;
                card += formatNoteLines(noteContent, noteIcon, this.settings.noteStyle, '> ');
            }
            return card + '\n';
        }
        const formattedHighlight = formatBlockquoteText(highlightText, '>   ');
        let entry = headerPrefix ? `> - ${headerPrefix} ${formattedHighlight}\n` : `> - ${formattedHighlight}\n`;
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
        const obsLang = typeof obsidian_1.getLanguage === 'function' ? (0, obsidian_1.getLanguage)() : '';
        if (obsLang) {
            locale = obsLang;
        }
        else if (typeof navigator !== 'undefined' && navigator.language) {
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
        guideSummary: '📘 Quick Guidebook — How to use BookNote Studio',
        guideIntro: 'Your all-in-one Obsidian reading studio for Kindle, WeRead, KOReader, Readest, Thorium Reader, Onyx Boox, and handwritten/external notes:',
        guideBullets: [
            '1. Multi-Reader Import: Drop or paste highlights from Kindle (.html / My Clippings.txt), WeRead, KOReader (.json), Readest, Thorium, Boox, or Moon+ Reader.',
            '2. Zero-Friction Tagging: Type a single letter (Q, L, C), custom word, or use native reader highlight colors to categorize automatically.',
            '3. Split-Pane Studio & OCR: Drag Word (.docx), Markdown, or handwritten/screenshot photos (Cmd+V OCR) onto book highlights with smart inline/collapsible formatting.',
            '4. Visual Bookshelf & Safe Sync: Track reading progress in Grid or Kanban view; incremental sync preserves your Book Review and supports one-click backup management.'
        ],
        guideV2Tip: '💡 Pro Tip: Turn on "Highlight numbering" below so every highlight gets a stable anchor ID (#1, Q1) for instant auto-matching with Word, Markdown, or handwritten OCR notes in BookNote Studio.',
        modalSubtitle: 'Supports Kindle (.html / My Clippings.txt), WeRead, KOReader (.json), Readest (.md), Thorium (.annotation), Boox & Moon+ Reader.',
        modalDropLabel: 'Drop reading export file(s) here or click to browse',
        modalInvalidFile: 'Please select valid .html, .htm, .txt, .md, .annotation, or .json export files.',
        modalSelectedOne: 'Selected: ',
        modalSelectedMany: 'Selected files: ',
        modalButton: 'Transform Now',
        modalNoFile: 'Please select or drop at least one reading export file.',
        modalReadError: '⚠️ Failed to read one or more selected files.',
        secImport: 'Import & File Output',
        saveFolderName: 'Save folder',
        saveFolderDesc: 'Defaults to "BookNote" at vault root (auto-tracks moves); use "/" for root. Scopes Search & Bookshelf.',
        existingBehaviorName: 'When a book note already exists',
        existingBehaviorDesc: 'When a note exists: append new highlights, rebuild with latest styles (keeps review), or save a copy.',
        existingIncremental: 'Incremental sync (append new only)',
        existingOverwriteKeepReview: 'Overwrite & rebuild (keep review)',
        existingCreateCopy: 'Create a new copy (Book (1).md)',
        backupName: 'Auto-backup before modifying existing notes',
        backupDesc: 'Lazily creates _kt-backups/ inside your Save folder (or vault root if blank) only when an existing note is actually modified.',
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
        layoutModeDesc: 'Group highlights in chapter Callouts, or give each highlight its own Callout card.',
        layoutChapterList: 'Chapter Callout + bullet list',
        layoutCardPerHighlight: 'Card per highlight (Callout cards)',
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
        numberingName: 'Highlight numbering (recommended for auto-matching)',
        numberingDesc: 'Add a unique index badge to each highlight so external Word/Markdown/OCR notes can auto-match by #1 or Q1.',
        numNone: 'Off',
        numSeq: 'Sequential (`[#1]`, `[#2]`, ...)',
        numByLabel: 'By prefix (`[Q1]`, `[L1]`, ...)',
        highlightIconModeName: 'Highlight color marker',
        highlightIconModeDesc: 'Follows your Color Mapping: HTML square/dot is exact & compact; Emoji is pure Markdown & larger.',
        iconModeColorSquare: '■ Square (exact HTML color · compact)',
        iconModeColorDot: '● Dot (exact HTML color · compact)',
        iconModeColorEmoji: '🟨 Emoji (pure Markdown · larger)',
        iconModeNone: 'None (hide icon)',
        labelContentModeName: 'Category label text',
        labelContentModeDesc: 'Hide text (color-only), show short prefix like (H)/(T), or full name like (Highlight).',
        labelContentNone: 'None (color-only distinction)',
        labelContentPrefix: 'Short prefix code, e.g. (H) / (T)',
        labelContentFull: 'Full label name, e.g. (Highlight) / (Thought)',
        labelStyleName: 'Category label text style',
        labelStyleDesc: 'Formats the label text chosen above (e.g. (Highlight) or (H)): colored HTML, bold, #tag, or plain.',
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
        iconsName: 'Note prefix icon',
        iconsDesc: 'Optional emoji/icon shown before your notes (leave empty for none).',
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
        guideSummary: '📘 使用指南 — 快速上手 BookNote Studio',
        guideIntro: '面向 Obsidian 的一站式读书笔记 Studio，打通多平台阅读器、外部文档与纸质手写笔记：',
        guideBullets: [
            '1. 多平台书摘导入：支持 Kindle（.html / My Clippings.txt）、微信读书、KOReader（.json）、Readest、Thorium、文石 Boox 与静读天下，拖入或粘贴均可。',
            '2. 极简打标与原生配色：阅读时敲一个字母（如 Q、L）、自定义中文词，或直接用阅读器原生颜色高亮，导入即自动归类着色。',
            '3. 分屏 Studio & 双引擎 OCR：左侧拖入 Word / Markdown / 手写照片（支持 Cmd+V 粘贴截图），拖拽或一键智能匹配到右侧书摘，支持智能内联/折叠回填。',
            '4. 视觉书架与安全同步：提供书架网格与看板视图管理阅读进度；增量同步绝不覆盖书评区，支持按需写前备份与批量清理。'
        ],
        guideV2Tip: '💡 进阶技巧：开启下方的「高亮序号锚点」后，每条高亮会自带唯一编号（如 #1、Q1），在 BookNote Studio 导入 Word、备忘录或手写 OCR 笔记时可直接按序号精准自动对齐。',
        modalSubtitle: '支持 Kindle、微信读书、KOReader、Readest、Thorium、文石 Boox 与静读天下等书摘文件。',
        modalDropLabel: '将阅读导出文件拖到这里，或点击选择文件',
        modalInvalidFile: '请选择有效的 .html、.htm、.txt、.md、.annotation 或 .json 导出文件。',
        modalSelectedOne: '已选择：',
        modalSelectedMany: '已选择多个文件：',
        modalButton: '立即转换导入',
        modalNoFile: '请先选择或拖入至少一个阅读导出文件。',
        modalReadError: '⚠️ 读取所选文件失败。',
        secImport: '导入与文件输出',
        saveFolderName: '保存文件夹',
        saveFolderDesc: '默认根目录 BookNote 文件夹（移动/改名自动跟随），填 / 为根目录；搜索与书架均限定在此目录。',
        existingBehaviorName: '同名书笔记已存在时的处理方式',
        existingBehaviorDesc: '已有同名笔记时：仅追加新高亮、按最新样式重建（保留书评）或另存副本。',
        existingIncremental: '增量追加（仅补充新高亮，自动去重）',
        existingOverwriteKeepReview: '覆盖重建高亮区（按最新设置刷新，保留书评）',
        existingCreateCopy: '新建副本（如 书名 (1).md）',
        backupName: '修改已有笔记前自动备份（可随时回溯）',
        backupDesc: '仅在实际修改已有笔记时才会按需生成 _kt-backups/：优先放在你设置的「保存文件夹」内，未设置时才放在笔记所在目录或根目录。',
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
        layoutModeDesc: '选择按章节合并为紧凑列表，或每条高亮独立一张 Callout 卡片。',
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
        numberingName: '高亮序号锚点（推荐开启，用于自动对齐外部笔记）',
        numberingDesc: '为每条高亮生成唯一编号，方便工作台自动匹配 Word / 备忘录 / 手写 OCR 笔记中的 #1 或 Q1 序号。',
        numNone: '关闭',
        numSeq: '全局顺序编号（`[#1]`、`[#2]`...）',
        numByLabel: '按前缀分类编号（`[Q1]`、`[L1]`...）',
        highlightIconModeName: '高亮颜色图标',
        highlightIconModeDesc: '自动跟随下方映射色：HTML 方块/圆点精确还原且小巧；Emoji 为纯 Markdown、尺寸较大。',
        iconModeColorSquare: '■ 彩色方块（精确映射色 · 小巧）',
        iconModeColorDot: '● 彩色圆点（精确映射色 · 圆润）',
        iconModeColorEmoji: '🟨 彩色 Emoji（纯 Markdown · 较大）',
        iconModeNone: '无图标（隐藏）',
        labelContentModeName: '分类标签文字',
        labelContentModeDesc: '选择不显示文字（纯色区分）、简写前缀 (H)/(T) 或完整名称 (Highlight)。',
        labelContentNone: '不显示文字（仅用颜色区分）',
        labelContentPrefix: '简写前缀，如 (H) / (T)',
        labelContentFull: '完整名称，如 (Highlight) / (Thought)',
        labelStyleName: '分类标签文字样式',
        labelStyleDesc: '控制上方所选标签文字（如 (Highlight) 或 (H)）的样式：彩色、粗体、#标签或纯文本。',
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
        iconsName: '批注前缀图标',
        iconsDesc: '显示在个人批注前的可选图标（留空则不显示图标）。',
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
        guideSummary: '📘 Guía rápida — Cómo usar BookNote Studio',
        guideIntro: 'Tu mesa de trabajo integral de lectura en Obsidian para Kindle, WeRead, KOReader, Readest, Thorium, Boox y notas externas/OCR:',
        guideBullets: [
            '1. Importación multilector: Arrastra o pega subrayados de Kindle, WeRead, KOReader (.json), Readest, Thorium, Boox o Moon+ Reader.',
            '2. Etiquetado rápido: Escribe una letra (Q, L), una palabra clave o usa los colores nativos del lector.',
            '3. Mesa de alineación y OCR: Arrastra Word (.docx), Markdown o fotos manuscritas (Cmd+V OCR) sobre tus citas con formato inteligente.',
            '4. Estantería visual y sincronización segura: Organiza tus libros en cuadrícula o Kanban sin sobrescribir tu reseña.'
        ],
        guideV2Tip: '💡 Consejo: Activa "Numeración de subrayados" abajo para que tus notas externas o manuscritas con #1 / Q1 se emparejen automáticamente en la mesa de trabajo.',
        modalSubtitle: 'Compatible con Kindle, WeRead, KOReader, Readest, Thorium Reader, Onyx Boox y Moon+ Reader.',
        modalDropLabel: 'Arrastra tus archivos de lectura aquí o haz clic para explorar',
        modalInvalidFile: 'Selecciona archivos válidos .html, .htm, .txt, .md, .annotation o .json.',
        modalSelectedOne: 'Seleccionado: ',
        modalSelectedMany: 'Archivos seleccionados: ',
        modalButton: 'Transformar ahora',
        modalNoFile: 'Selecciona o arrastra al menos un archivo de exportación.',
        modalReadError: '⚠️ Error al leer uno o más archivos seleccionados.',
        secImport: 'Importación y salida de archivos',
        saveFolderName: 'Carpeta de destino',
        saveFolderDesc: 'Por defecto usa "BookNote" en la raíz (sigue cambios de ruta). Usa "/" para la raíz.',
        existingBehaviorName: 'Si la nota del libro ya existe',
        existingBehaviorDesc: 'Elige añadir solo nuevos subrayados, reconstruirlos con tus ajustes actuales (conservando tu reseña) o crear una copia.',
        existingIncremental: 'Sync incremental (solo nuevos)',
        existingOverwriteKeepReview: 'Sobrescribir (conservar reseña)',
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
        layoutCardPerHighlight: 'Tarjeta Callout por subrayado',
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
        numberingName: 'Numeración de subrayados (recomendado para auto-alineación)',
        numberingDesc: 'Añade un identificador único a cada subrayado para vincular automáticamente notas externas o OCR (#1, Q1).',
        numNone: 'Desactivado',
        numSeq: 'Secuencial (`[#1]`, `[#2]`, ...)',
        numByLabel: 'Por prefijo (`[Q1]`, `[L1]`, ...)',
        highlightIconModeName: 'Marcador de color del subrayado',
        highlightIconModeDesc: 'HTML: color exacto y compacto; Emoji: Markdown puro y más grande.',
        iconModeColorSquare: '■ Cuadrado de color (color exacto)',
        iconModeColorDot: '● Punto de color (color exacto)',
        iconModeColorEmoji: '🟨 Emoji de color (más cercano)',
        iconModeNone: 'Ninguno (sin icono)',
        labelContentModeName: 'Texto de etiqueta de categoría',
        labelContentModeDesc: 'Oculta el texto (solo color), muestra prefijos cortos como (H)/(T) o nombres completos.',
        labelContentNone: 'Ninguno (solo color)',
        labelContentPrefix: 'Prefijo corto, ej. (H) / (T)',
        labelContentFull: 'Nombre completo, ej. (Highlight) / (Thought)',
        labelStyleName: 'Estilo del texto de etiqueta',
        labelStyleDesc: 'Formato del texto de etiqueta elegido arriba: HTML color, negrita, #etiqueta o texto plano.',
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
        iconsName: 'Icono de nota',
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
        guideSummary: '📘 クイックガイド — BookNote Studio の使い方',
        guideIntro: 'Kindle・WeRead・KOReader・Readest・Thorium・Boox と手書き OCR ノートを統合する Obsidian 読書ワークベンチ：',
        guideBullets: [
            '1. マルチリーダー取り込み：Kindle、WeRead、KOReader、Readest、Thorium、Boox、Moon+ Reader の抜粋をドラッグまたは貼り付けで整理。',
            '2. 読書中の高速タグ付け：1文字（Q、L）やキーワード、またはリーダー標準色で自動分類。',
            '3. 分割ワークベンチ & OCR：Word / Markdown / 手書き写真（Cmd+V OCR）を右側のハイライトへドラッグ＆ドロップで統合。',
            '4. ビジュアル本棚 & 安全な差分同期：グリッド／カンバン表示で読書状況を管理し、感想欄を保護します。'
        ],
        guideV2Tip: '💡 ヒント：下の「ハイライト番号」をオンにすると、ワークベンチで Word や手書き OCR メモの #1 / Q1 を自動照合できます。',
        modalSubtitle: 'Kindle、WeRead、KOReader、Readest、Thorium Reader、Onyx Boox、Moon+ Reader に対応。',
        modalDropLabel: 'エクスポートファイルをここにドロップ、またはクリックして選択',
        modalInvalidFile: '有効な .html / .htm / .txt / .md / .annotation / .json ファイルを選択してください。',
        modalSelectedOne: '選択済み：',
        modalSelectedMany: '選択ファイル：',
        modalButton: '変換してインポート',
        modalNoFile: '少なくとも1つのファイルを選択してください。',
        modalReadError: '⚠️ ファイルの読み込みに失敗しました。',
        secImport: 'インポートとファイル出力',
        saveFolderName: '保存先フォルダ',
        saveFolderDesc: '既定はルート直下の「BookNote」（移動・改名に追従）。ルート保存は「/」を入力。',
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
        numberingName: 'ハイライト番号（外部ノートの自動照合におすすめ）',
        numberingDesc: '各ハイライトに一意の番号を付与し、Word や手書き OCR メモの #1 / Q1 を自動紐付けします。',
        numNone: 'オフ',
        numSeq: '通し番号 (`[#1]`, `[#2]`, ...)',
        numByLabel: 'プレフィックス別 (`[Q1]`, `[L1]`, ...)',
        highlightIconModeName: 'ハイライト色マーカー',
        highlightIconModeDesc: 'HTML は設定色を正確に再現（小さめ）、絵文字は純 Markdown（大きめ）。',
        iconModeColorSquare: '■ カラースクエア（設定色を厳密反映）',
        iconModeColorDot: '● カラードット（設定色を厳密反映）',
        iconModeColorEmoji: '🟨 カラー絵文字（最も近い色）',
        iconModeNone: 'なし（アイコン非表示）',
        labelContentModeName: 'カテゴリラベル文字',
        labelContentModeDesc: '色のみで区別する、短縮プレフィックス (H)/(T) にする、またはフル名称を表示するか選びます。',
        labelContentNone: '文字なし（色のみで区別）',
        labelContentPrefix: '短縮プレフィックス、例: (H) / (T)',
        labelContentFull: 'フル名称、例: (Highlight) / (Thought)',
        labelStyleName: 'カテゴリラベル文字のスタイル',
        labelStyleDesc: '上で選んだカテゴリラベル文字（(Highlight) や (H) など）の表示スタイルを設定します。',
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
        iconsName: 'メモのアイコン',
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
        guideSummary: '📘 Guide rapide — Utiliser BookNote Studio',
        guideIntro: 'Votre atelier de lecture tout-en-un dans Obsidian pour Kindle, WeRead, KOReader, Readest, Thorium, Boox et notes externes/OCR :',
        guideBullets: [
            '1. Import multi-liseuses : Déposez ou collez vos extraits Kindle, WeRead, KOReader, Readest, Thorium, Boox ou Moon+ Reader.',
            '2. Étiquetage rapide : Saisissez une lettre (Q, L), un mot-clé ou utilisez les couleurs natives.',
            '3. Atelier partagé & OCR : Glissez Word (.docx), Markdown ou photos manuscrites (Cmd+V OCR) sur vos citations.',
            '4. Bibliothèque visuelle & Sync sûre : Suivez vos lectures en grille ou Kanban tout en préservant votre synthèse.'
        ],
        guideV2Tip: '💡 Astuce : Activez « Numérotation des surlignages » ci-dessous pour associer automatiquement vos notes externes ou OCR (#1, Q1) dans l’atelier.',
        modalSubtitle: 'Compatible Kindle, WeRead, KOReader, Readest, Thorium Reader, Onyx Boox & Moon+ Reader.',
        modalDropLabel: 'Déposez vos fichiers ici ou cliquez pour parcourir',
        modalInvalidFile: 'Veuillez sélectionner des fichiers .html, .htm, .txt, .md, .annotation ou .json valides.',
        modalSelectedOne: 'Sélectionné : ',
        modalSelectedMany: 'Fichiers sélectionnés : ',
        modalButton: 'Transformer maintenant',
        modalNoFile: 'Veuillez sélectionner au moins un fichier.',
        modalReadError: '⚠️ Impossible de lire un ou plusieurs fichiers.',
        secImport: 'Importation et fichiers',
        saveFolderName: 'Dossier de destination',
        saveFolderDesc: 'Par défaut « BookNote » à la racine (suivi auto). « / » pour la racine.',
        existingBehaviorName: 'Si la note du livre existe déjà',
        existingBehaviorDesc: 'Ajouter les nouveautés, reconstruire les surlignages avec vos réglages actuels (en gardant votre synthèse) ou créer une copie.',
        existingIncremental: 'Sync incrémentale (nouveautés)',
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
        numberingName: 'Numérotation des surlignages (recommandé pour l’association auto)',
        numberingDesc: 'Ajoute un identifiant unique à chaque surlignage pour associer automatiquement vos notes externes ou OCR (#1, Q1).',
        numNone: 'Désactivé',
        numSeq: 'Séquentiel (`[#1]`, `[#2]`, ...)',
        numByLabel: 'Par préfixe (`[Q1]`, `[L1]`, ...)',
        highlightIconModeName: 'Marqueur de couleur',
        highlightIconModeDesc: 'HTML : couleur exacte et compacte ; Emoji : Markdown pur, plus grand.',
        iconModeColorSquare: '■ Carré coloré (couleur exacte)',
        iconModeColorDot: '● Point coloré (couleur exacte)',
        iconModeColorEmoji: '🟨 Emoji coloré (le plus proche)',
        iconModeNone: 'Aucun (sans icône)',
        labelContentModeName: 'Texte de l’étiquette',
        labelContentModeDesc: 'Masquez le texte (couleur seule), affichez un préfixe court comme (H)/(T) ou le nom complet.',
        labelContentNone: 'Aucun (couleur seule)',
        labelContentPrefix: 'Préfixe court, ex. (H) / (T)',
        labelContentFull: 'Nom complet, ex. (Highlight) / (Thought)',
        labelStyleName: 'Style du texte d’étiquette',
        labelStyleDesc: 'Format du texte d’étiquette choisi ci-dessus : HTML coloré, gras, #tag ou texte brut.',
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
        iconsName: 'Icône de note',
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
        guideSummary: '📘 Kurzanleitung — So nutzt du BookNote Studio',
        guideIntro: 'Deine All-in-One-Lesewerkbank für Obsidian — Kindle, WeRead, KOReader, Readest, Thorium, Boox & handschriftliche OCR-Notizen:',
        guideBullets: [
            '1. Multi-Reader-Import: Ziehe oder füge Auszüge aus Kindle, WeRead, KOReader, Readest, Thorium, Boox oder Moon+ Reader ein.',
            '2. Schnelles Taggen: Ein Buchstabe (Q, L), ein eigenes Stichwort oder native Reader-Farben genügen.',
            '3. Split-Workbench & OCR: Ziehe Word (.docx), Markdown oder Handschrift-Fotos (Cmd+V OCR) direkt auf deine Zitate.',
            '4. Visuelles Bücherregal & sicherer Sync: Verwalte Bücher im Raster oder Kanban, ohne dein Fazit zu überschreiben.'
        ],
        guideV2Tip: '💡 Profi-Tipp: Aktiviere unten „Markierungs-Nummerierung“, damit externe Word-/Markdown-/OCR-Notizen (#1, Q1) in der Workbench automatisch zugeordnet werden.',
        modalSubtitle: 'Unterstützt Kindle, WeRead, KOReader, Readest, Thorium Reader, Onyx Boox & Moon+ Reader.',
        modalDropLabel: 'Exportdatei(en) hier ablegen oder zum Auswählen klicken',
        modalInvalidFile: 'Bitte gültige .html-, .htm-, .txt-, .md-, .annotation- oder .json-Dateien wählen.',
        modalSelectedOne: 'Ausgewählt: ',
        modalSelectedMany: 'Ausgewählte Dateien: ',
        modalButton: 'Jetzt umwandeln',
        modalNoFile: 'Bitte mindestens eine Datei auswählen.',
        modalReadError: '⚠️ Fehler beim Lesen der ausgewählten Dateien.',
        secImport: 'Import & Dateiausgabe',
        saveFolderName: 'Zielordner',
        saveFolderDesc: 'Standard: „BookNote“ im Stammordner (folgt Umbenennung); „/“ für Stammordner.',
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
        layoutCardPerHighlight: 'Callout-Karte pro Markierung',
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
        numberingName: 'Markierungs-Nummerierung (empfohlen für Auto-Zuordnung)',
        numberingDesc: 'Vergibt eine eindeutige Nummer pro Markierung, um externe Word-/Markdown-/OCR-Notizen (#1, Q1) automatisch zuzuordnen.',
        numNone: 'Aus',
        numSeq: 'Fortlaufend (`[#1]`, `[#2]`, ...)',
        numByLabel: 'Nach Präfix (`[Q1]`, `[L1]`, ...)',
        highlightIconModeName: 'Farbmarkierung vor Zitat',
        highlightIconModeDesc: 'HTML: exakte Farbe & kompakt; Emoji: reines Markdown & größer.',
        iconModeColorSquare: '■ Farbiges Quadrat (exakte Farbe)',
        iconModeColorDot: '● Farbiger Punkt (exakte Farbe)',
        iconModeColorEmoji: '🟨 Farbiges Emoji (nächste Farbe)',
        iconModeNone: 'Kein Symbol',
        labelContentModeName: 'Kategorie-Label-Text',
        labelContentModeDesc: 'Text ausblenden (nur Farbe), kurzes Präfix wie (H)/(T) oder vollständigen Namen anzeigen.',
        labelContentNone: 'Kein Text (nur Farbe)',
        labelContentPrefix: 'Kurzes Präfix, z. B. (H) / (T)',
        labelContentFull: 'Vollständiger Name, z. B. (Highlight) / (Thought)',
        labelStyleName: 'Stil des Kategorie-Labels',
        labelStyleDesc: 'Format des oben gewählten Labels: farbiges HTML, Fett, #Tag oder Klartext.',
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
        iconsName: 'Notiz-Icon',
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
const STUDIO_EN = {
    ocrHeading: '📷 Image & Handwriting OCR Settings',
    ocrEngineName: 'Default OCR engine',
    ocrEngineDesc: 'Offline OCR adapts to your OS; for messy handwriting, use a Vision LLM API or local Ollama.',
    ocrEngineLocalOpt: '🖥️ Local Offline OCR (OS Native)',
    ocrEngineOpenaiOpt: '🤖 OpenAI-Compatible Vision API',
    ocrEngineGeminiOpt: '✨ Google Gemini Vision API',
    ocrPresetName: 'Quick Vision model presets',
    ocrPresetDesc: 'One-click fill for Vision LLM endpoints & models (best for handwriting).',
    ocrPresetOllamaBtn: 'Local Ollama (Offline)',
    ocrPresetOllamaNotice: 'Filled local Ollama (qwen2.5vl:7b) preset.',
    ocrPresetZhipuBtn: 'Zhipu Free GLM-4V-Flash',
    ocrPresetZhipuNotice: 'Filled Zhipu glm-4v-flash preset. Add your API key to start recognizing handwriting.',
    ocrPresetSiliconBtn: 'SiliconFlow Qwen2.5-VL',
    ocrPresetSiliconNotice: 'Filled SiliconFlow Qwen2.5-VL-72B preset.',
    ocrEndpointName: 'Vision API Endpoint (OpenAI-compatible)',
    ocrEndpointDesc: 'e.g. https://api.openai.com/v1/chat/completions, SiliconFlow, OpenRouter, or local Ollama.',
    ocrApiKeyName: 'Vision API Key',
    ocrApiKeyDesc: 'Stored locally in plugin data.json only. Leave blank for local macOS Vision or unauthenticated local Ollama.',
    ocrModelName: 'Vision model name',
    ocrModelDesc: 'OpenAI-compatible examples: gpt-4o-mini, Qwen/Qwen2.5-VL-72B-Instruct; Gemini example: gemini-2.5-flash.',
    ocrPromptName: 'Custom OCR prompt (optional)',
    ocrPromptDesc: 'Leave blank to use the built-in reading-notes prompt (preserves #1 / Q1 / 1. anchors and blank-line breaks).',
    ocrPromptPlaceholder: 'Leave blank to use default reading-notes OCR prompt…',
    ocrGuideSummary: '📖 Vision OCR API Setup Guide (Free tiers & official links)',
    ocrGuideIntro: 'Local Offline OCR works well for printed text and neat handwriting. For messy cursive notes, configure any Vision model below in 1 minute:',
    ocrGuideZhipuName: 'Zhipu GLM-4V-Flash (Free tier, strong on Chinese cursive handwriting)',
    ocrGuideZhipuStep: 'Sign in and create an API key → click "Zhipu Free GLM-4V-Flash" above → paste your key.',
    ocrGuideSiliconName: 'SiliconFlow Qwen2.5-VL-72B (Free starter credits, top-tier handwriting OCR)',
    ocrGuideSiliconStep: 'Create an API key → click "SiliconFlow Qwen2.5-VL" above → paste your key.',
    ocrGuideGeminiName: 'Google Gemini 2.5 Flash (Free tier, strong multilingual OCR)',
    ocrGuideGeminiStep: 'Click Create API key → set engine to "Google Gemini Vision API" → set model to gemini-2.5-flash and paste your key.',
    ocrGuideOllamaName: 'Local Ollama (100% offline & free on macOS / Windows / Linux)',
    ocrGuideOllamaStep: 'Install Ollama, run `ollama run qwen2.5vl:7b` in terminal → click "Local Ollama (Offline)" above (no API key needed).',
    ocrErrMobile: 'Local offline OCR is not supported on mobile. Please switch to a Vision LLM API in Settings or the OCR modal.',
    ocrErrNoLocalProc: 'Unable to invoke local OS processes in this environment. Please switch to a Vision LLM API.',
    ocrErrLinuxTesseract: 'Linux local offline OCR requires tesseract-ocr (e.g. sudo apt install tesseract-ocr), or use local Ollama (qwen2.5vl) / Vision LLM API.',
    ocrErrVisionHttp: (status, body) => `Vision API returned HTTP ${status}: ${body}`,
    ocrErrVisionEmpty: 'Vision API returned no readable text.',
    ocrErrGeminiNoKey: 'Please enter your Google Gemini API key in plugin settings first.',
    ocrErrGeminiHttp: (status, body) => `Gemini API returned HTTP ${status}: ${body}`,
    ocrErrGeminiEmpty: 'Gemini API returned no readable text.',
    ocrModalTitle: '📷 Handwriting / Photo / Screenshot OCR',
    ocrModalDesc: 'Press Cmd+V / Ctrl+V to paste screenshots or drop multiple photos. Edit the recognized text anytime and parse it into external note cards.',
    ocrModalEngineLocal: '🖥️ Local Offline OCR (macOS / Win / Linux)',
    ocrModalEngineOpenai: '🤖 OpenAI-Compatible Vision API / Ollama',
    ocrModalAddImg: '➕ Add Images',
    ocrModalRerun: '🔄 Re-run OCR',
    ocrModalMergeLines: 'Merge wrapped lines by numbering',
    ocrModalTextareaPlaceholder: 'Recognized text will appear here. Edit directly, add #1 / Q1 / ① anchors, or separate cards with blank lines…',
    ocrModalClearText: '🗑️ Clear Text',
    ocrModalClearedStatus: 'Recognized text cleared.',
    ocrModalCancel: 'Cancel',
    ocrModalParseBtn: '📝 Parse into External Note Cards',
    ocrModalNoTextNotice: 'No recognized text to parse.',
    ocrSourceLocal: 'Image OCR (Local)',
    ocrSourceGemini: 'Image OCR (Gemini)',
    ocrSourceAi: 'Image OCR (AI)',
    ocrStatusHint: '📎 Press Cmd+V / Ctrl+V to paste a screenshot, or drop photos to start OCR automatically.',
    ocrDropHint: 'Drop book page photos, handwritten notes, or screenshots here, or press Cmd+V / Ctrl+V to paste',
    ocrAddImgFirstNotice: 'Please add or paste at least one image first.',
    ocrRunningStatus: (cur, total, name) => `⏳ Recognizing ${cur} / ${total}: ${name}…`,
    ocrDoneStatus: (total) => `✅ OCR complete (${total} image${total === 1 ? '' : 's'}). Edit any typos below or switch to a Vision LLM API to retry.`,
    ocrEmptyResultStatus: '⚠️ No text detected in the image. Try switching to a Vision LLM API.',
    ocrFailedStatus: (msg) => `⚠️ OCR failed: ${msg}`,
    matchExactAnchor: (anchor) => `L1 Exact Anchor (${anchor})`,
    matchExactSeq: (num) => `L1 Exact Seq (#${num})`,
    matchVirtualSeq: (num) => `L1 Virtual Seq (#${num})`,
    matchKeyword: 'L2 Keyword Match',
    matchManualDrag: 'Manual Drag',
    matchManualAssign: 'Manual Assign',
    defaultNoteTitle: 'Note',
    bookSuggestPlaceholder: 'Search book notes by title or path (imported highlight notes shown first)…',
    bookSuggestItem: (basename, count, folderPrefix) => `📖 ${basename} (${count} highlight${count === 1 ? '' : 's'})${folderPrefix}`,
    importModalTitle: '📥 Import Highlights (Drop File or Paste)',
    importModalDesc: 'Supports Kindle, WeRead, Apple Books, KOReader, Kobo, Readest, Thorium, Boox & Moon+ Reader. You can also drop files directly onto the right canvas.',
    importModalDropText: '📎 Drop highlight files (.html / .txt / .json / .md / .annotation / .mrexpt), or click to browse',
    importModalDivider: 'or paste highlights directly',
    importModalTitlePlaceholder: 'Book title (optional; auto-detected for WeRead / Apple Books Excerpts)',
    importModalContentPlaceholder: 'Paste highlight text here (supports WeRead ◆/>>, Apple Books sidebar or Excerpt From, etc.)…',
    importModalCancel: 'Cancel',
    importModalSubmit: '📥 Parse & Import to Studio',
    importModalEmptyNotice: 'Please paste highlight text or choose a file above.',
    backupModalTitle: '🛡️ Backup Manager (Restore or Batch Clean)',
    backupCreateSnapshotBtn: (bookName) => `📸 Create Snapshot for "${bookName}"`,
    backupCreatedNotice: (path) => `📸 Manual backup created: ${path}`,
    backupClearBookBtn: (count) => `🧹 Clear This Book's Backups (${count})`,
    backupClearedBookNotice: (count) => `🧹 Moved ${count} backup(s) for this book to system trash.`,
    backupClearAllBtn: (count) => `🗑️ Clear All Backups (${count})`,
    backupClearedAllNotice: (count) => `🗑️ Moved all ${count} backup(s) to system trash.`,
    backupEmpty: 'No backup snapshots yet. Enable "Backup before write" or click the button above to create one.',
    backupCurrentBookBadge: 'Current',
    backupRestoreBtn: 'Restore',
    backupRestoredNotice: (bookName, snapName) => `♻️ Restored "${bookName}" to snapshot ${snapName}`,
    backupViewBtn: 'View',
    backupDeleteBtn: 'Delete',
    backupDeletedNotice: (snapName) => `Moved backup to trash: ${snapName}`,
    coverModalTitle: (bookTitle) => `🎨 Custom Cover · ${bookTitle}`,
    coverModalDesc: 'Paste an image URL (e.g. Amazon / Goodreads / Douban cover) or pick a built-in color theme.',
    coverModalUrlPlaceholder: 'Cover image URL (leave blank to use a color theme below)',
    coverModalCancel: 'Cancel',
    coverModalSave: '💾 Save Cover',
    coverThemeLabels: {
        amber: 'Warm Amber',
        slate: 'Deep Slate',
        forest: 'Forest Pine',
        burgundy: 'Velvet Burgundy',
        indigo: 'Midnight Indigo',
        terracotta: 'Terracotta'
    },
    tabStudio: '✨ Studio',
    tabBookshelf: '📚 Bookshelf',
    selectBookBtn: '🔍 Search / Select Book Note',
    importHighlightsBtn: '📥 Import Highlights',
    strategySmart: 'Smart Layout',
    strategyInline: 'All Inline',
    strategyCollapsible: 'All Collapsible [!note]-',
    strategyExpanded: 'All Expanded [!note]',
    autoMatchBtn: '✨ Auto-Match',
    writeNotesBtn: (count) => `💾 Write Notes (${count})`,
    backupBeforeWrite: 'Backup before write',
    backupsBtn: (count) => `🛡️ Backups (${count})`,
    bookshelfFolderLabel: (folder) => `📂 Bookshelf Folder: ${folder}`,
    bookshelfFolderUnset: '📂 Bookshelf Folder: Not set (showing plugin-imported books; set a folder in Settings)',
    bookshelfSearchPlaceholder: '🔍 Search book titles…',
    bookshelfViewGrid: '🗂️ Shelf Grid',
    bookshelfViewKanban: '📋 Kanban View',
    bookshelfRefreshBtn: '🔄 Refresh Shelf',
    bookshelfScanning: '⏳ Scanning your book notes…',
    bookshelfEmpty: 'No imported book notes found yet. Click "📥 Import Highlights" at the top to import your first book!',
    bookshelfHighlightsCount: (n) => `✨ ${n} highlight${n === 1 ? '' : 's'}`,
    bookshelfExtNotesCount: (n) => `📝 ${n} ext. note${n === 1 ? '' : 's'}`,
    statusReading: '📖 Reading',
    statusReviewing: '✨ Reviewing',
    statusDone: '✅ Done',
    customCoverTooltip: 'Custom Cover',
    extNotesTitle: (count) => `📝 External Notes (${count})`,
    ocrBtn: '📷 Image OCR',
    clearBtn: 'Clear',
    extDropzoneText: '📎 Drop external notes (.docx / .md / .txt) or handwritten/screenshot images (Cmd+V)',
    pasteSummary: '📋 Or paste Apple Notes / Memos / plain text directly',
    pastePlaceholder: 'Paste note text (supports #1, Q1, 1. numbering; separate cards with blank lines)…',
    pasteAddBtn: 'Parse & Add',
    pasteSourceLabel: 'Pasted Note',
    filterAll: (n) => `All (${n})`,
    filterUnassigned: (n) => `Unassigned (${n})`,
    filterMatched: (n) => `Matched (${n})`,
    extEmptyFirstStep: 'Step 1: Drop Word (.docx), Markdown, or plain-text notes here, then drag them onto the matching highlights on the right.',
    extEmptyFiltered: 'No note cards match the current filter.',
    cardTagPrefix: (prefix) => `Tag:${prefix}`,
    cardSaveBtn: '💾 Save',
    cardEmptyNotice: 'Note content cannot be empty.',
    cardCancelBtn: 'Cancel',
    cardAssignPlaceholder: 'Drag or select target highlight…',
    cardEditTooltip: 'Edit this note',
    cardModeCollapse: '📁 Collapse',
    cardModeExpand: '📂 Expand',
    cardModeInline: '✨ Inline',
    layoutCard: 'Card Layout',
    layoutOutline: 'Chapter Outline',
    canvasTitleLoaded: (basename, count, layout) => `📖 ${basename} (${count} highlight${count === 1 ? '' : 's'} · ${layout})`,
    canvasTitleEmpty: '📖 Book Highlights Canvas',
    existingNotesBtn: (count) => `👁️ Existing Notes (${count})`,
    existingNotesCollapseTip: 'Click to collapse all existing notes (show highlights only)',
    existingNotesExpandTip: 'Click to expand all existing notes under highlights',
    openNoteBtn: 'Open Note ↗',
    clearCanvasTooltip: 'Clear the current Studio canvas only without modifying or deleting the book note file',
    canvasEmptyBookTitle: (basename) => `"${basename}" has no alignable highlights yet`,
    canvasEmptyNoBookTitle: 'Drop a reader export file, or search an existing book note',
    canvasEmptyBookDesc: 'Drop a Kindle, WeRead, KOReader, Kobo, Boox, or Moon+ Reader export file here to import a new book, or switch to another book note.',
    canvasEmptyNoBookDesc: 'Supports Kindle (.html / My Clippings.txt), WeRead (.txt), KOReader (.json), Kobo, Readest (.md), Thorium (.annotation), Boox (.txt), Moon+ Reader (.mrexpt), or direct paste.',
    canvasCtaImport: '📥 Import or Paste Highlights',
    canvasCtaSearch: '🔍 Search Existing Book Notes',
    virtualIndexLabel: (idx) => `#${idx} (screen only)`,
    hlExistingPill: (count, expanded) => `📝 ${count} existing note${count === 1 ? '' : 's'} ${expanded ? '▴' : '▾'}`,
    hlExistingHeader: '💾 Saved notes (drag more cards here to append)',
    previewCollapsible: '📁 Collapsible [!note]-',
    previewExpanded: '📂 Expanded [!note]',
    previewInlineIndent: '✨ Inline (smart indent preview)',
    previewInline: '✨ Inline preview',
    switchToInlineBtn: 'To Inline',
    switchToCollapseBtn: 'To Collapse',
    detachBtn: 'Unlink',
    customTitlePlaceholder: (defaultTitle) => `${defaultTitle} (click to customize summary title)`,
    noticeInvalidReaderFile: 'Please select a valid reader export file (Kindle / WeRead / KOReader / Kobo / Apple Books / Boox / Moon+ Reader).',
    noticeImportFailed: (msg) => `⚠️ Failed to import book highlights: ${msg}`,
    noticeOcrParsed: (count, matched) => `✨ OCR parsed ${count} external note${count === 1 ? '' : 's'}${matched > 0 ? ` (${matched} auto-matched)` : ''}`,
    noticeUnsupportedExtFile: (name) => `⚠️ Unsupported external note format: ${name} (supports .docx / .md / .txt and images)`,
    noticeParseFailed: (name, msg) => `⚠️ Failed to parse ${name}: ${msg}`,
    noticeExtParsed: (count, matched) => `✨ Parsed ${count} external note${count === 1 ? '' : 's'}${matched > 0 ? ` (${matched} auto-matched)` : ''}`,
    noticeAllExtAlreadyAdded: (total) => `✅ Identical to existing notes — all ${total} already added.`,
    noticeIncrementalMatched: (added, skipped, targets, unmatched) => `✅ Added ${added} incremental note${added === 1 ? '' : 's'} to ${targets} (skipped ${skipped} duplicate${skipped === 1 ? '' : 's'}${unmatched > 0 ? `, ${unmatched} unassigned` : ''}).`,
    noticeIncrementalUnmatched: (added, skipped) => `✅ Found ${added} incremental note${added === 1 ? '' : 's'} (skipped ${skipped} duplicate${skipped === 1 ? '' : 's'}). Select a book note or drag to assign.`,
    noticeAllNewMatched: (added, targets, unmatched) => `✅ Added ${added} note${added === 1 ? '' : 's'} to ${targets}${unmatched > 0 ? ` (${unmatched} unassigned)` : ''}.`,
    noticeAllNewUnmatched: (added) => `✅ Parsed ${added} note${added === 1 ? '' : 's'}. Select a book note or drag to assign.`,
    noticePasteParsed: (count, matched) => `✨ Parsed ${count} pasted note${count === 1 ? '' : 's'}${matched > 0 ? ` (${matched} auto-matched)` : ''}`,
    noticeSelectBookFirst: 'Please import highlights or select an existing book note on the right first.',
    noticeAddExtNotesFirst: 'Please drop external notes or paste text on the left first.',
    noticeAutoMatchDone: (count) => `✨ Auto-match complete: ${count} new note${count === 1 ? '' : 's'} matched.`,
    noticeSelectTargetBook: 'Please import or select a target book note first.',
    noticeNoMatchedNotes: 'No matched external notes yet. Click "Auto-Match" or drag left cards onto right highlights.',
    noticeSkippedDuplicates: (count) => `✅ These external notes were already written (skipped ${count} duplicate${count === 1 ? '' : 's'}).`,
    noticeNothingToWrite: 'Nothing new to write.',
    noticeWriteSuccess: (inserted, upgraded, backupPath) => {
        const upg = upgraded > 0 ? `, upgraded ${upgraded} highlight label${upgraded === 1 ? '' : 's'}` : '';
        const bak = backupPath ? ` · Backed up to ${backupPath}` : '';
        return `🎉 Wrote ${inserted} external note${inserted === 1 ? '' : 's'}${upg}${bak}`;
    }
};
const STUDIO_ZH = {
    ocrHeading: '📷 图片 / 手写 OCR 设置',
    ocrEngineName: '默认 OCR 识别引擎',
    ocrEngineDesc: '离线引擎自动适配系统（Vision / WinRT / Tesseract）；潦草手写体建议用视觉 API 或本地 Ollama。',
    ocrEngineLocalOpt: '🖥️ 本机离线 OCR（系统内置）',
    ocrEngineOpenaiOpt: '🤖 OpenAI 兼容视觉 API（含 Ollama）',
    ocrEngineGeminiOpt: '✨ Google Gemini Vision API',
    ocrPresetName: '快捷填充视觉模型预设',
    ocrPresetDesc: '一键填入常用视觉大模型配置，适合手写体高精度识别。',
    ocrPresetOllamaBtn: '本地 Ollama (离线)',
    ocrPresetOllamaNotice: '已填入本地 Ollama (qwen2.5vl:7b) 配置',
    ocrPresetZhipuBtn: '智谱免费 GLM-4V-Flash',
    ocrPresetZhipuNotice: '已填入智谱 glm-4v-flash 配置，只需填 API Key 即可免费识别潦草手写',
    ocrPresetSiliconBtn: '硅基流动 Qwen2.5-VL',
    ocrPresetSiliconNotice: '已填入硅基流动 Qwen2.5-VL-72B 配置',
    ocrEndpointName: '视觉 API Endpoint（OpenAI 兼容模式）',
    ocrEndpointDesc: '例如 https://api.openai.com/v1/chat/completions 或硅基流动 / OpenRouter / 本地 Ollama 地址。',
    ocrApiKeyName: '视觉 API Key',
    ocrApiKeyDesc: '仅保存在本地插件 data.json 中；使用 macOS 本地 Vision 或无鉴权本地 Ollama 时可留空。',
    ocrModelName: '视觉模型名称',
    ocrModelDesc: 'OpenAI 兼容模式示例：gpt-4o-mini、Qwen/Qwen2.5-VL-72B-Instruct；Gemini 模式示例：gemini-2.5-flash。',
    ocrPromptName: '自定义 OCR 提示词（可选）',
    ocrPromptDesc: '留空则使用内置的读书笔记专用提示词（自动保留 #1 / Q1 / 1. 等序号锚点并按空行分段）。',
    ocrPromptPlaceholder: '留空使用默认读书笔记 OCR 提示词…',
    ocrGuideSummary: '📖 视觉 OCR API 配置指南（免费额度获取与官网直达）',
    ocrGuideIntro: '日常印刷体与工整手写用默认「本机离线 OCR」即可；遇到极度潦草的中文连笔手写体，按下面任意一种方式 1 分钟配好视觉模型，准确率立升：',
    ocrGuideZhipuName: '智谱 GLM-4V-Flash（免费，中文连笔手写很强）',
    ocrGuideZhipuStep: '注册登录后创建 API Key → 回来点上方「智谱免费 GLM-4V-Flash」预设按钮 → 粘贴 Key 即可。',
    ocrGuideSiliconName: '硅基流动 Qwen2.5-VL-72B（新用户送额度，顶级中文手写识别）',
    ocrGuideSiliconStep: '创建 API Key → 点上方「硅基流动 Qwen2.5-VL」预设按钮 → 粘贴 Key 即可。',
    ocrGuideGeminiName: 'Google Gemini 2.5 Flash（有免费层，中英日多语言全能）',
    ocrGuideGeminiStep: '点 Create API key → 将上方引擎选为「Google Gemini Vision API」→ 模型填 gemini-2.5-flash 并粘贴 Key。',
    ocrGuideOllamaName: '本地 Ollama（100% 离线免费，Mac / Windows / Linux 全平台通用）',
    ocrGuideOllamaStep: '安装 Ollama 后在终端运行 ollama run qwen2.5vl:7b → 点上方「本地 Ollama (离线)」预设，API Key 留空即可。',
    ocrErrMobile: '移动端不支持本机离线 OCR，请在设置或弹窗中切换为视觉大模型 API。',
    ocrErrNoLocalProc: '当前环境无法调用系统本地进程，请切换为视觉大模型 API。',
    ocrErrLinuxTesseract: 'Linux 本地离线 OCR 需要安装 tesseract-ocr（如 sudo apt install tesseract-ocr tesseract-ocr-chi-sim），或直接使用本地 Ollama (qwen2.5vl) / 视觉大模型 API。',
    ocrErrVisionHttp: (status, body) => `视觉 API 返回 HTTP ${status}: ${body}`,
    ocrErrVisionEmpty: '视觉 API 未返回有效文本内容。',
    ocrErrGeminiNoKey: '请先在插件设置中填写 Google Gemini API Key。',
    ocrErrGeminiHttp: (status, body) => `Gemini API 返回 HTTP ${status}: ${body}`,
    ocrErrGeminiEmpty: 'Gemini API 未返回有效识别文本。',
    ocrModalTitle: '📷 手写 / 拍照 / 截图 OCR 识别',
    ocrModalDesc: '支持直接按 Cmd+V / Ctrl+V 粘贴截图或拖入多张照片；识别后可随时修改文字并解析为左侧外部笔记卡片。',
    ocrModalEngineLocal: '🖥️ 本机离线 OCR（macOS / Win / Linux）',
    ocrModalEngineOpenai: '🤖 OpenAI 兼容视觉 API / Ollama',
    ocrModalAddImg: '➕ 添加图片',
    ocrModalRerun: '🔄 重新识别',
    ocrModalMergeLines: '按序号合并换行',
    ocrModalTextareaPlaceholder: '识别出的文字将显示在这里，你可以直接修改、补上 #1 / Q1 / ① 锚点或用空行分段…',
    ocrModalClearText: '🗑️ 清空文本',
    ocrModalClearedStatus: '已清空识别文本。',
    ocrModalCancel: '取消',
    ocrModalParseBtn: '📝 解析为外部笔记卡片',
    ocrModalNoTextNotice: '暂无可解析的识别文本。',
    ocrSourceLocal: '图片 OCR (本机)',
    ocrSourceGemini: '图片 OCR (Gemini)',
    ocrSourceAi: '图片 OCR (AI)',
    ocrStatusHint: '📎 直接按 Cmd+V 粘贴截图、点「添加图片」或拖入照片即可自动识别。',
    ocrDropHint: '把纸质书拍照、手写笔记照片或截图拖到这里，或直接按 Cmd+V 粘贴截图',
    ocrAddImgFirstNotice: '请先添加或粘贴至少一张图片。',
    ocrRunningStatus: (cur, total, name) => `⏳ 正在识别第 ${cur} / ${total} 张：${name}…`,
    ocrDoneStatus: (total) => `✅ 识别完成（共 ${total} 张图片）。如有连笔错字可直接修改，或切换为视觉大模型 API 重试。`,
    ocrEmptyResultStatus: '⚠️ 未在图片中识别到文字，建议切换为视觉大模型 API 重新识别。',
    ocrFailedStatus: (msg) => `⚠️ 识别失败：${msg}`,
    matchExactAnchor: (anchor) => `L1 精确锚点 (${anchor})`,
    matchExactSeq: (num) => `L1 精确序号 (#${num})`,
    matchVirtualSeq: (num) => `L1 虚拟序号 (#${num})`,
    matchKeyword: 'L2 关键词匹配',
    matchManualDrag: '手动拖拽',
    matchManualAssign: '手动指定',
    defaultNoteTitle: '笔记',
    bookSuggestPlaceholder: '输入书名或路径搜索已有书笔记（优先显示已导入的高亮笔记）…',
    bookSuggestItem: (basename, count, folderPrefix) => `📖 ${basename} (${count} 条高亮)${folderPrefix}`,
    importModalTitle: '📥 导入书摘（拖入文件或直接粘贴）',
    importModalDesc: '支持 Kindle / 微信读书 / Apple Books / KOReader / Kobo / 华为阅读 / Boox / 静读天下；也可直接把文件拖到右侧画布。',
    importModalDropText: '📎 拖入书摘文件（.html / .txt / .json / .md / .annotation / .mrexpt），或点击选择',
    importModalDivider: '或直接粘贴书摘',
    importModalTitlePlaceholder: '书名（可选，微信读书 / Apple Books Excerpt 通常会自动识别）',
    importModalContentPlaceholder: '在此粘贴书摘内容（支持微信读书 ◆/>>、Apple Books 侧栏全选复制或 Excerpt From、华为阅读等）…',
    importModalCancel: '取消',
    importModalSubmit: '📥 解析并导入 Studio',
    importModalEmptyNotice: '请先粘贴书摘内容，或在上方选择文件。',
    backupModalTitle: '🛡️ 备份管理（可随时恢复或批量清理）',
    backupCreateSnapshotBtn: (bookName) => `📸 立即为《${bookName}》创建快照`,
    backupCreatedNotice: (path) => `📸 已创建手动备份：${path}`,
    backupClearBookBtn: (count) => `🧹 一键清空本书备份 (${count})`,
    backupClearedBookNotice: (count) => `🧹 已将本书 ${count} 份备份移入系统回收站（可恢复）。`,
    backupClearAllBtn: (count) => `🗑️ 一键清空全部备份 (${count})`,
    backupClearedAllNotice: (count) => `🗑️ 已将全部 ${count} 份备份移入系统回收站（可恢复）。`,
    backupEmpty: '当前没有任何备份快照。勾选「写前备份」或点击上方按钮即可随时创建。',
    backupCurrentBookBadge: '当前书',
    backupRestoreBtn: '恢复',
    backupRestoredNotice: (bookName, snapName) => `♻️ 已恢复《${bookName}》至快照 ${snapName}`,
    backupViewBtn: '查看',
    backupDeleteBtn: '删除',
    backupDeletedNotice: (snapName) => `已将备份移入回收站：${snapName}`,
    coverModalTitle: (bookTitle) => `🎨 自定义封面 · ${bookTitle}`,
    coverModalDesc: '可粘贴网络图片链接（如豆瓣/Amazon 封面 URL）或直接选用内置配色主题。',
    coverModalUrlPlaceholder: '封面图片 URL（留空则使用下方配色主题）',
    coverModalCancel: '取消',
    coverModalSave: '💾 保存封面',
    coverThemeLabels: {
        amber: '暖琥珀',
        slate: '深青灰',
        forest: '墨绿松',
        burgundy: '酒红丝绒',
        indigo: '午夜蓝',
        terracotta: '陶土棕'
    },
    tabStudio: '✨ Studio',
    tabBookshelf: '📚 书架',
    selectBookBtn: '🔍 搜索 / 选择书笔记',
    importHighlightsBtn: '📥 导入书摘',
    strategySmart: '智能排版',
    strategyInline: '全部内联',
    strategyCollapsible: '全部折叠 [!note]-',
    strategyExpanded: '全部展开 [!note]',
    autoMatchBtn: '✨ 智能匹配',
    writeNotesBtn: (count) => `💾 写入笔记 (${count})`,
    backupBeforeWrite: '写前备份',
    backupsBtn: (count) => `🛡️ 备份 (${count})`,
    bookshelfFolderLabel: (folder) => `📂 书架目录：${folder}`,
    bookshelfFolderUnset: '📂 书架目录：未指定（仅显示插件导入的书笔记，可在设置中指定文件夹）',
    bookshelfSearchPlaceholder: '🔍 搜索书名…',
    bookshelfViewGrid: '🗂️ 书架网格',
    bookshelfViewKanban: '📋 看板视图',
    bookshelfRefreshBtn: '🔄 刷新书架',
    bookshelfScanning: '⏳ 正在扫描你的书笔记…',
    bookshelfEmpty: '还没有找到已导入的书笔记。点击顶部「📥 导入书摘」导入第一本书吧！',
    bookshelfHighlightsCount: (n) => `✨ ${n} 条高亮`,
    bookshelfExtNotesCount: (n) => `📝 ${n} 条外部笔记`,
    statusReading: '📖 在读',
    statusReviewing: '✨ 待整理',
    statusDone: '✅ 已完成',
    customCoverTooltip: '自定义封面',
    extNotesTitle: (count) => `📝 外部笔记 (${count})`,
    ocrBtn: '📷 图片 OCR',
    clearBtn: '清空',
    extDropzoneText: '📎 拖入外部笔记（.docx / .md / .txt）或手写/截图图片（支持 Cmd+V）',
    pasteSummary: '📋 或直接粘贴 Apple Notes / 备忘录 / 微信文本',
    pastePlaceholder: '粘贴笔记文本（支持 #1、Q1、1. 等序号，空行分段）…',
    pasteAddBtn: '解析加入',
    pasteSourceLabel: '备忘录 / 粘贴',
    filterAll: (n) => `全部 (${n})`,
    filterUnassigned: (n) => `未分配 (${n})`,
    filterMatched: (n) => `已匹配 (${n})`,
    extEmptyFirstStep: '第一步：把 Word (.docx)、Markdown 或纯文本笔记拖到这里，再拖拽到右侧对应的书摘上。',
    extEmptyFiltered: '当前筛选下没有笔记卡片。',
    cardTagPrefix: (prefix) => `标签:${prefix}`,
    cardSaveBtn: '💾 保存',
    cardEmptyNotice: '笔记内容不能为空。',
    cardCancelBtn: '取消',
    cardAssignPlaceholder: '拖拽或选择目标高亮…',
    cardEditTooltip: '编辑此条笔记',
    cardModeCollapse: '📁 折叠',
    cardModeExpand: '📂 展开',
    cardModeInline: '✨ 内联',
    layoutCard: '独立卡片',
    layoutOutline: '章节大纲',
    canvasTitleLoaded: (basename, count, layout) => `📖 ${basename}（${count} 条高亮 · ${layout}）`,
    canvasTitleEmpty: '📖 书笔记高亮画布',
    existingNotesBtn: (count) => `👁️ 已有笔记 (${count})`,
    existingNotesCollapseTip: '点击收起全部已有笔记（仅看高亮）',
    existingNotesExpandTip: '点击展开所有高亮下已写入的笔记',
    openNoteBtn: '打开笔记 ↗',
    clearCanvasTooltip: '仅清空当前工作台视图，不会修改或删除原书笔记文件',
    canvasEmptyBookTitle: (basename) => `「${basename}」里还没有可对齐的书摘高亮`,
    canvasEmptyNoBookTitle: '拖入阅读器导出文件，或搜索一本已有书笔记',
    canvasEmptyBookDesc: '你可以直接把 Kindle / 微信读书 / KOReader / Kobo / Boox / 静读天下导出文件拖到这里导入新书，或切换另一份已导入的书笔记。',
    canvasEmptyNoBookDesc: '支持拖入 Kindle (.html / My Clippings.txt)、微信读书 (.txt)、KOReader (.json)、Kobo、Readest (.md)、Thorium (.annotation)、Boox (.txt) 或静读天下 (.mrexpt)，也可直接粘贴书摘。',
    canvasCtaImport: '📥 导入或粘贴书摘',
    canvasCtaSearch: '🔍 搜索已有书笔记',
    virtualIndexLabel: (idx) => `#${idx} (仅屏幕显示)`,
    hlExistingPill: (count, expanded) => `📝 已有 ${count} 条笔记 ${expanded ? '▴' : '▾'}`,
    hlExistingHeader: '💾 已写入笔记（仍可继续拖入追加）',
    previewCollapsible: '📁 折叠块 [!note]-',
    previewExpanded: '📂 展开块 [!note]',
    previewInlineIndent: '✨ 内联（智能缩进预览）',
    previewInline: '✨ 内联并列预览',
    switchToInlineBtn: '改内联',
    switchToCollapseBtn: '改折叠',
    detachBtn: '解绑',
    customTitlePlaceholder: (defaultTitle) => `${defaultTitle}（点击可自定义小总结标题）`,
    noticeInvalidReaderFile: '请选择有效的阅读器导出文件（Kindle / 微信读书 / KOReader / Kobo / Apple Books / Boox / 静读天下）。',
    noticeImportFailed: (msg) => `⚠️ 导入书高亮失败：${msg}`,
    noticeOcrParsed: (count, matched) => `✨ OCR 已解析 ${count} 条外部笔记${matched > 0 ? `（自动匹配 ${matched} 条）` : ''}`,
    noticeUnsupportedExtFile: (name) => `⚠️ 暂不支持的外部笔记格式：${name}（支持 .docx / .md / .txt 及图片）`,
    noticeParseFailed: (name, msg) => `⚠️ 解析失败 ${name}: ${msg}`,
    noticeExtParsed: (count, matched) => `✨ 已解析 ${count} 条外部笔记${matched > 0 ? `（自动匹配 ${matched} 条）` : ''}`,
    noticeAllExtAlreadyAdded: (total) => `✅ 与已有笔记一致，共 ${total} 条均已添加，无需重复导入。`,
    noticeIncrementalMatched: (added, skipped, targets, unmatched) => `✅ 已将 ${added} 条增量笔记添加至 ${targets}（已跳过 ${skipped} 条一致笔记${unmatched > 0 ? `，另有 ${unmatched} 条待手动分配` : ''}）`,
    noticeIncrementalUnmatched: (added, skipped) => `✅ 识别到 ${added} 条增量笔记（已跳过 ${skipped} 条一致笔记），已加入左侧待分配。`,
    noticeAllNewMatched: (added, targets, unmatched) => `✅ 已将 ${added} 条笔记匹配至 ${targets}${unmatched > 0 ? `（另有 ${unmatched} 条待手动分配）` : ''}`,
    noticeAllNewUnmatched: (added) => `✅ 已解析 ${added} 条笔记，请先选择书笔记或手动拖拽分配。`,
    noticePasteParsed: (count, matched) => `✨ 已解析 ${count} 条粘贴笔记${matched > 0 ? `（自动匹配 ${matched} 条）` : ''}`,
    noticeSelectBookFirst: '请先在右侧导入书高亮或搜索选择一本已有书笔记。',
    noticeAddExtNotesFirst: '请先在左侧拖入外部笔记或粘贴文本。',
    noticeAutoMatchDone: (count) => `✨ 智能匹配完成：新匹配 ${count} 条外部笔记。`,
    noticeSelectTargetBook: '请先导入或选择一本目标书笔记。',
    noticeNoMatchedNotes: '还没有已匹配的外部笔记。请点击「智能匹配」或把左侧卡片拖到右侧高亮上。',
    noticeSkippedDuplicates: (count) => `✅ 这些外部笔记已写入过（跳过 ${count} 条重复）。`,
    noticeNothingToWrite: '没有需要写入的新内容。',
    noticeWriteSuccess: (inserted, upgraded, backupPath) => {
        const upg = upgraded > 0 ? `，升级 ${upgraded} 条高亮标签` : '';
        const bak = backupPath ? ` · 已备份至 ${backupPath}` : '';
        return `🎉 已写入 ${inserted} 条外部笔记${upg}${bak}`;
    }
};
const STUDIO_ES = {
    ...STUDIO_EN,
    ocrHeading: '📷 Configuración de OCR de imágenes y escritura a mano',
    ocrEngineName: 'Motor OCR predeterminado',
    ocrEngineLocalOpt: '🖥️ OCR local sin conexión (nativo)',
    ocrEngineOpenaiOpt: '🤖 API visión OpenAI / Ollama',
    ocrPresetName: 'Ajustes rápidos de modelos de visión',
    ocrEndpointName: 'Endpoint de API de visión (compatible con OpenAI)',
    ocrApiKeyName: 'Clave API de visión',
    ocrModelName: 'Nombre del modelo de visión',
    ocrPromptName: 'Prompt de OCR personalizado (opcional)',
    ocrGuideSummary: '📖 Guía de configuración de API de OCR de visión',
    ocrModalTitle: '📷 OCR de escritura a mano / fotos / capturas',
    ocrModalAddImg: '➕ Añadir imágenes',
    ocrModalRerun: '🔄 Volver a reconocer',
    ocrModalMergeLines: 'Unir líneas por numeración',
    ocrModalClearText: '🗑️ Limpiar texto',
    ocrModalCancel: 'Cancelar',
    ocrModalParseBtn: '📝 Convertir en tarjetas de notas',
    tabStudio: '✨ Studio',
    tabBookshelf: '📚 Estantería',
    selectBookBtn: '🔍 Buscar / Elegir nota de libro',
    importHighlightsBtn: '📥 Importar subrayados',
    strategySmart: 'Diseño inteligente',
    strategyInline: 'Todo en línea',
    strategyCollapsible: 'Todo plegable [!note]-',
    strategyExpanded: 'Todo expandido [!note]',
    autoMatchBtn: '✨ Emparejar',
    writeNotesBtn: (count) => `💾 Guardar notas (${count})`,
    backupBeforeWrite: 'Respaldo previo',
    backupsBtn: (count) => `🛡️ Respaldos (${count})`,
    bookshelfSearchPlaceholder: '🔍 Buscar título…',
    bookshelfViewGrid: '🗂️ Cuadrícula',
    bookshelfViewKanban: '📋 Kanban',
    bookshelfRefreshBtn: '🔄 Actualizar',
    bookshelfScanning: '⏳ Escaneando tus notas de libros…',
    statusReading: '📖 Leyendo',
    statusReviewing: '✨ Revisando',
    statusDone: '✅ Terminado',
    customCoverTooltip: 'Portada personalizada',
    extNotesTitle: (count) => `📝 Notas externas (${count})`,
    ocrBtn: '📷 OCR Imagen',
    clearBtn: 'Limpiar',
    extDropzoneText: '📎 Arrastra notas externas (.docx / .md / .txt) o imágenes (Cmd+V)',
    pasteSummary: '📋 O pega texto directamente (Apple Notes / Notas)',
    pasteAddBtn: 'Analizar y añadir',
    filterAll: (n) => `Todas (${n})`,
    filterUnassigned: (n) => `Sin asignar (${n})`,
    filterMatched: (n) => `Emparejadas (${n})`,
    extEmptyFirstStep: 'Paso 1: Arrastra notas Word (.docx), Markdown o texto aquí y luego suéltalas sobre el subrayado correspondiente a la derecha.',
    extEmptyFiltered: 'No hay tarjetas de notas en este filtro.',
    cardSaveBtn: '💾 Guardar',
    cardCancelBtn: 'Cancelar',
    cardAssignPlaceholder: 'Arrastra o elige un subrayado…',
    cardModeCollapse: '📁 Plegar',
    cardModeExpand: '📂 Expandir',
    cardModeInline: '✨ En línea',
    layoutCard: 'Tarjetas',
    layoutOutline: 'Esquema',
    canvasTitleEmpty: '📖 Lienzo de subrayados',
    existingNotesBtn: (count) => `👁️ Notas guardadas (${count})`,
    openNoteBtn: 'Abrir nota ↗',
    canvasEmptyNoBookTitle: 'Arrastra un archivo del lector o busca una nota de libro',
    canvasCtaImport: '📥 Importar o pegar subrayados',
    canvasCtaSearch: '🔍 Buscar notas existentes',
    switchToInlineBtn: 'A línea',
    switchToCollapseBtn: 'Plegar',
    detachBtn: 'Desvincular',
    importModalTitle: '📥 Importar subrayados (archivo o pegar)',
    importModalCancel: 'Cancelar',
    importModalSubmit: '📥 Analizar e importar a Studio',
    backupModalTitle: '🛡️ Gestor de respaldos',
    backupRestoreBtn: 'Restaurar',
    backupViewBtn: 'Ver',
    backupDeleteBtn: 'Eliminar',
    coverModalCancel: 'Cancelar',
    coverModalSave: '💾 Guardar portada'
};
const STUDIO_JA = {
    ...STUDIO_EN,
    ocrHeading: '📷 画像・手書き OCR 設定',
    ocrEngineName: 'デフォルト OCR エンジン',
    ocrEngineLocalOpt: '🖥️ ローカルオフライン OCR（OS 標準）',
    ocrEngineOpenaiOpt: '🤖 OpenAI 互換 Vision API / Ollama',
    ocrPresetName: 'Vision モデル クイックプリセット',
    ocrEndpointName: 'Vision API エンドポイント（OpenAI 互換）',
    ocrApiKeyName: 'Vision API キー',
    ocrModelName: 'Vision モデル名',
    ocrPromptName: 'カスタム OCR プロンプト（任意）',
    ocrGuideSummary: '📖 Vision OCR API 設定ガイド',
    ocrModalTitle: '📷 手書き・写真・スクショ OCR 認識',
    ocrModalAddImg: '➕ 画像を追加',
    ocrModalRerun: '🔄 再認識',
    ocrModalMergeLines: '番号で改行を結合',
    ocrModalClearText: '🗑️ テキストをクリア',
    ocrModalCancel: 'キャンセル',
    ocrModalParseBtn: '📝 外部ノートカードに変換',
    tabStudio: '✨ Studio',
    tabBookshelf: '📚 本棚',
    selectBookBtn: '🔍 読書ノートを検索 / 選択',
    importHighlightsBtn: '📥 ハイライトを取り込む',
    strategySmart: 'スマート配置',
    strategyInline: 'すべてインライン',
    strategyCollapsible: 'すべて折りたたみ [!note]-',
    strategyExpanded: 'すべて展開 [!note]',
    autoMatchBtn: '✨ 自動マッチング',
    writeNotesBtn: (count) => `💾 ノートに書き込む (${count})`,
    backupBeforeWrite: '書込前バックアップ',
    backupsBtn: (count) => `🛡️ バックアップ (${count})`,
    bookshelfSearchPlaceholder: '🔍 書名を検索…',
    bookshelfViewGrid: '🗂️ 本棚グリッド',
    bookshelfViewKanban: '📋 カンバン表示',
    bookshelfRefreshBtn: '🔄 更新',
    bookshelfScanning: '⏳ 読書ノートをスキャン中…',
    statusReading: '📖 読書中',
    statusReviewing: '✨ 整理待ち',
    statusDone: '✅ 完了',
    customCoverTooltip: '表紙をカスタマイズ',
    extNotesTitle: (count) => `📝 外部ノート (${count})`,
    ocrBtn: '📷 画像 OCR',
    clearBtn: 'クリア',
    extDropzoneText: '📎 外部ノート（.docx / .md / .txt）や画像をドロップ（Cmd+V 対応）',
    pasteSummary: '📋 またはメモ・テキストを直接貼り付け',
    pasteAddBtn: '解析して追加',
    filterAll: (n) => `すべて (${n})`,
    filterUnassigned: (n) => `未割当 (${n})`,
    filterMatched: (n) => `一致済 (${n})`,
    extEmptyFirstStep: 'ステップ 1：Word (.docx)・Markdown・テキストのメモをここにドロップし、右側の該当ハイライトへドラッグしてください。',
    extEmptyFiltered: '現在のフィルターに一致するカードがありません。',
    cardSaveBtn: '💾 保存',
    cardCancelBtn: 'キャンセル',
    cardAssignPlaceholder: 'ドラッグまたはハイライトを選択…',
    cardModeCollapse: '📁 折りたたみ',
    cardModeExpand: '📂 展開',
    cardModeInline: '✨ インライン',
    layoutCard: 'カード形式',
    layoutOutline: '章アウトライン',
    canvasTitleEmpty: '📖 読書ハイライト キャンバス',
    existingNotesBtn: (count) => `👁️ 既存ノート (${count})`,
    openNoteBtn: 'ノートを開く ↗',
    canvasEmptyNoBookTitle: 'リーダー出力ファイルをドロップ、または既存ノートを検索',
    canvasCtaImport: '📥 ハイライトを取り込む / 貼り付け',
    canvasCtaSearch: '🔍 既存の読書ノートを検索',
    switchToInlineBtn: 'インラインへ',
    switchToCollapseBtn: '折りたたみへ',
    detachBtn: '解除',
    importModalTitle: '📥 ハイライト取り込み（ファイル / 貼り付け）',
    importModalCancel: 'キャンセル',
    importModalSubmit: '📥 解析して Studio に取り込む',
    backupModalTitle: '🛡️ バックアップ管理',
    backupRestoreBtn: '復元',
    backupViewBtn: '表示',
    backupDeleteBtn: '削除',
    coverModalCancel: 'キャンセル',
    coverModalSave: '💾 表紙を保存'
};
const STUDIO_FR = {
    ...STUDIO_EN,
    ocrHeading: '📷 Paramètres OCR image & écriture manuscrite',
    ocrEngineName: 'Moteur OCR par défaut',
    ocrEngineLocalOpt: '🖥️ OCR local hors ligne (natif)',
    ocrEngineOpenaiOpt: '🤖 API Vision OpenAI / Ollama',
    ocrPresetName: 'Préréglages rapides de modèles Vision',
    ocrEndpointName: 'Endpoint API Vision (compatible OpenAI)',
    ocrApiKeyName: 'Clé API Vision',
    ocrModelName: 'Nom du modèle Vision',
    ocrPromptName: 'Prompt OCR personnalisé (optionnel)',
    ocrGuideSummary: '📖 Guide de configuration API OCR Vision',
    ocrModalTitle: '📷 OCR manuscrit / photo / capture',
    ocrModalAddImg: '➕ Ajouter des images',
    ocrModalRerun: '🔄 Relancer l’OCR',
    ocrModalMergeLines: 'Fusionner les lignes par numérotation',
    ocrModalClearText: '🗑️ Effacer le texte',
    ocrModalCancel: 'Annuler',
    ocrModalParseBtn: '📝 Convertir en cartes de notes',
    tabStudio: '✨ Studio',
    tabBookshelf: '📚 Bibliothèque',
    selectBookBtn: '🔍 Chercher / Choisir un livre',
    importHighlightsBtn: '📥 Importer des extraits',
    strategySmart: 'Mise en page auto',
    strategyInline: 'Tout en ligne',
    strategyCollapsible: 'Tout repliable [!note]-',
    strategyExpanded: 'Tout déplié [!note]',
    autoMatchBtn: '✨ Associer',
    writeNotesBtn: (count) => `💾 Écrire les notes (${count})`,
    backupBeforeWrite: 'Sauvegarde avant écriture',
    backupsBtn: (count) => `🛡️ Sauvegardes (${count})`,
    bookshelfSearchPlaceholder: '🔍 Rechercher un titre…',
    bookshelfViewGrid: '🗂️ Grille',
    bookshelfViewKanban: '📋 Kanban',
    bookshelfRefreshBtn: '🔄 Actualiser',
    bookshelfScanning: '⏳ Analyse de vos notes de lecture…',
    statusReading: '📖 En cours',
    statusReviewing: '✨ À trier',
    statusDone: '✅ Terminé',
    customCoverTooltip: 'Couverture personnalisée',
    extNotesTitle: (count) => `📝 Notes externes (${count})`,
    ocrBtn: '📷 OCR Image',
    clearBtn: 'Effacer',
    extDropzoneText: '📎 Déposez des notes externes (.docx / .md / .txt) ou des images (Cmd+V)',
    pasteSummary: '📋 Ou collez directement du texte (Apple Notes / Mémo)',
    pasteAddBtn: 'Analyser et ajouter',
    filterAll: (n) => `Toutes (${n})`,
    filterUnassigned: (n) => `Non assignées (${n})`,
    filterMatched: (n) => `Associées (${n})`,
    extEmptyFirstStep: 'Étape 1 : Déposez des notes Word (.docx), Markdown ou texte ici, puis glissez-les sur les extraits correspondants à droite.',
    extEmptyFiltered: 'Aucune carte de note pour ce filtre.',
    cardSaveBtn: '💾 Enregistrer',
    cardCancelBtn: 'Annuler',
    cardAssignPlaceholder: 'Glisser ou choisir un extrait…',
    cardModeCollapse: '📁 Replier',
    cardModeExpand: '📂 Déplier',
    cardModeInline: '✨ En ligne',
    layoutCard: 'Cartes',
    layoutOutline: 'Plan par chapitre',
    canvasTitleEmpty: '📖 Canevas des extraits',
    existingNotesBtn: (count) => `👁️ Notes existantes (${count})`,
    openNoteBtn: 'Ouvrir la note ↗',
    canvasEmptyNoBookTitle: 'Déposez un export liseuse ou cherchez une note existante',
    canvasCtaImport: '📥 Importer ou coller des extraits',
    canvasCtaSearch: '🔍 Chercher une note existante',
    switchToInlineBtn: 'En ligne',
    switchToCollapseBtn: 'Replier',
    detachBtn: 'Détacher',
    importModalTitle: '📥 Importer des extraits (fichier ou coller)',
    importModalCancel: 'Annuler',
    importModalSubmit: '📥 Analyser et importer dans Studio',
    backupModalTitle: '🛡️ Gestionnaire de sauvegardes',
    backupRestoreBtn: 'Restaurer',
    backupViewBtn: 'Voir',
    backupDeleteBtn: 'Supprimer',
    coverModalCancel: 'Annuler',
    coverModalSave: '💾 Enregistrer la couverture'
};
const STUDIO_DE = {
    ...STUDIO_EN,
    ocrHeading: '📷 Bild- & Handschrift-OCR-Einstellungen',
    ocrEngineName: 'Standard-OCR-Engine',
    ocrEngineLocalOpt: '🖥️ Lokales Offline-OCR (nativ)',
    ocrEngineOpenaiOpt: '🤖 OpenAI Vision-API / Ollama',
    ocrPresetName: 'Schnell-Presets für Vision-Modelle',
    ocrEndpointName: 'Vision-API-Endpunkt (OpenAI-kompatibel)',
    ocrApiKeyName: 'Vision-API-Schlüssel',
    ocrModelName: 'Vision-Modellname',
    ocrPromptName: 'Eigener OCR-Prompt (optional)',
    ocrGuideSummary: '📖 Einrichtungsanleitung für Vision-OCR-APIs',
    ocrModalTitle: '📷 Handschrift- / Foto- / Screenshot-OCR',
    ocrModalAddImg: '➕ Bilder hinzufügen',
    ocrModalRerun: '🔄 Erneut erkennen',
    ocrModalMergeLines: 'Zeilen nach Nummerierung zusammenführen',
    ocrModalClearText: '🗑️ Text leeren',
    ocrModalCancel: 'Abbrechen',
    ocrModalParseBtn: '📝 In externe Notizkarten umwandeln',
    tabStudio: '✨ Studio',
    tabBookshelf: '📚 Bücherregal',
    selectBookBtn: '🔍 Buchnotiz suchen / wählen',
    importHighlightsBtn: '📥 Markierungen importieren',
    strategySmart: 'Smart-Layout',
    strategyInline: 'Alle Inline',
    strategyCollapsible: 'Alle einklappbar [!note]-',
    strategyExpanded: 'Alle aufgeklappt [!note]',
    autoMatchBtn: '✨ Auto-Zuordnung',
    writeNotesBtn: (count) => `💾 Notizen schreiben (${count})`,
    backupBeforeWrite: 'Backup vor Schreiben',
    backupsBtn: (count) => `🛡️ Backups (${count})`,
    bookshelfSearchPlaceholder: '🔍 Buchtitel suchen…',
    bookshelfViewGrid: '🗂️ Regalraster',
    bookshelfViewKanban: '📋 Kanban-Ansicht',
    bookshelfRefreshBtn: '🔄 Aktualisieren',
    bookshelfScanning: '⏳ Buchnotizen werden gescannt…',
    statusReading: '📖 Am Lesen',
    statusReviewing: '✨ Zu prüfen',
    statusDone: '✅ Fertig',
    customCoverTooltip: 'Eigenes Cover',
    extNotesTitle: (count) => `📝 Externe Notizen (${count})`,
    ocrBtn: '📷 Bild-OCR',
    clearBtn: 'Leeren',
    extDropzoneText: '📎 Externe Notizen (.docx / .md / .txt) oder Bilder hier ablegen (Cmd+V)',
    pasteSummary: '📋 Oder Text direkt einfügen (Apple Notes / Notizen)',
    pasteAddBtn: 'Parsen & hinzufügen',
    filterAll: (n) => `Alle (${n})`,
    filterUnassigned: (n) => `Offen (${n})`,
    filterMatched: (n) => `Zugeordnet (${n})`,
    extEmptyFirstStep: 'Schritt 1: Word (.docx), Markdown oder Textnotizen hier ablegen und rechts auf die passenden Markierungen ziehen.',
    extEmptyFiltered: 'Keine Notizkarten für diesen Filter.',
    cardSaveBtn: '💾 Speichern',
    cardCancelBtn: 'Abbrechen',
    cardAssignPlaceholder: 'Ziehen oder Markierung wählen…',
    cardModeCollapse: '📁 Einklappen',
    cardModeExpand: '📂 Aufklappen',
    cardModeInline: '✨ Inline',
    layoutCard: 'Karten',
    layoutOutline: 'Kapitelgliederung',
    canvasTitleEmpty: '📖 Markierungs-Arbeitsfläche',
    existingNotesBtn: (count) => `👁️ Vorhandene Notizen (${count})`,
    openNoteBtn: 'Notiz öffnen ↗',
    canvasEmptyNoBookTitle: 'Reader-Exportdatei ablegen oder Buchnotiz suchen',
    canvasCtaImport: '📥 Markierungen importieren / einfügen',
    canvasCtaSearch: '🔍 Bestehende Buchnotiz suchen',
    switchToInlineBtn: 'Inline',
    switchToCollapseBtn: 'Einklappen',
    detachBtn: 'Trennen',
    importModalTitle: '📥 Markierungen importieren (Datei / Einfügen)',
    importModalCancel: 'Abbrechen',
    importModalSubmit: '📥 Parsen & in Studio importieren',
    backupModalTitle: '🛡️ Backup-Verwaltung',
    backupRestoreBtn: 'Wiederherstellen',
    backupViewBtn: 'Ansehen',
    backupDeleteBtn: 'Löschen',
    coverModalCancel: 'Abbrechen',
    coverModalSave: '💾 Cover speichern'
};
const I18N_STUDIO = {
    en: STUDIO_EN,
    zh: STUDIO_ZH,
    es: STUDIO_ES,
    ja: STUDIO_JA,
    fr: STUDIO_FR,
    de: STUDIO_DE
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
        container.createEl('h2', { text: 'BookNote Studio', cls: 'kt-modal-title' });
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
            attr: { accept: '.html,.htm,.txt,.md,.annotation,.json,.mrexpt', multiple: 'multiple' }
        });
        const handleFiles = (fileList) => {
            const accepted = Array.from(fileList).filter((f) => /\.(html?|txt|md|annotation|json|mrexpt)$/i.test(f.name));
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
        containerEl.addClass('kt-settings-root');
        const t = this.plugin.getStrings();
        const s = this.plugin.getStudioStrings();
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
            this.plugin.refreshOpenWorkbenches();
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
            .setName(t.highlightIconModeName)
            .setDesc(t.highlightIconModeDesc)
            .addDropdown((dd) => dd
            .addOption('color-square', t.iconModeColorSquare)
            .addOption('color-dot', t.iconModeColorDot)
            .addOption('color-emoji', t.iconModeColorEmoji)
            .addOption('none', t.iconModeNone)
            .setValue(this.plugin.settings.highlightIconMode)
            .onChange(async (val) => {
            this.plugin.settings.highlightIconMode = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(t.labelContentModeName)
            .setDesc(t.labelContentModeDesc)
            .addDropdown((dd) => dd
            .addOption('none', t.labelContentNone)
            .addOption('prefix', t.labelContentPrefix)
            .addOption('full', t.labelContentFull)
            .setValue(this.plugin.settings.labelContentMode)
            .onChange(async (val) => {
            this.plugin.settings.labelContentMode = val;
            await this.plugin.saveSettings();
            this.display();
        }));
        if (this.plugin.settings.labelContentMode !== 'none') {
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
        }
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
        // Image & Handwriting OCR Settings
        new obsidian_1.Setting(containerEl).setName(s.ocrHeading).setHeading();
        new obsidian_1.Setting(containerEl)
            .setName(s.ocrEngineName)
            .setDesc(s.ocrEngineDesc)
            .addDropdown((dd) => dd
            .addOption('macos-vision', s.ocrEngineLocalOpt)
            .addOption('openai-compatible', s.ocrEngineOpenaiOpt)
            .addOption('gemini', s.ocrEngineGeminiOpt)
            .setValue(this.plugin.settings.ocrEngine)
            .onChange(async (val) => {
            this.plugin.settings.ocrEngine = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setClass('kt-setting-stacked')
            .setName(s.ocrPresetName)
            .setDesc(s.ocrPresetDesc)
            .addButton((btn) => btn.setButtonText(s.ocrPresetOllamaBtn).onClick(async () => {
            this.plugin.settings.ocrEngine = 'openai-compatible';
            this.plugin.settings.ocrApiEndpoint = 'http://localhost:11434/v1/chat/completions';
            this.plugin.settings.ocrModel = 'qwen2.5vl:7b';
            await this.plugin.saveSettings();
            this.display();
            new obsidian_1.Notice(s.ocrPresetOllamaNotice);
        }))
            .addButton((btn) => btn.setButtonText(s.ocrPresetZhipuBtn).onClick(async () => {
            this.plugin.settings.ocrEngine = 'openai-compatible';
            this.plugin.settings.ocrApiEndpoint = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
            this.plugin.settings.ocrModel = 'glm-4v-flash';
            await this.plugin.saveSettings();
            this.display();
            new obsidian_1.Notice(s.ocrPresetZhipuNotice);
        }))
            .addButton((btn) => btn.setButtonText(s.ocrPresetSiliconBtn).onClick(async () => {
            this.plugin.settings.ocrEngine = 'openai-compatible';
            this.plugin.settings.ocrApiEndpoint = 'https://api.siliconflow.cn/v1/chat/completions';
            this.plugin.settings.ocrModel = 'Qwen/Qwen2.5-VL-72B-Instruct';
            await this.plugin.saveSettings();
            this.display();
            new obsidian_1.Notice(s.ocrPresetSiliconNotice);
        }));
        new obsidian_1.Setting(containerEl)
            .setName(s.ocrEndpointName)
            .setDesc(s.ocrEndpointDesc)
            .addText((text) => text
            .setPlaceholder('https://api.openai.com/v1/chat/completions')
            .setValue(this.plugin.settings.ocrApiEndpoint)
            .onChange(async (val) => {
            this.plugin.settings.ocrApiEndpoint = val.trim();
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(s.ocrApiKeyName)
            .setDesc(s.ocrApiKeyDesc)
            .addText((text) => {
            text.inputEl.type = 'password';
            text
                .setPlaceholder('sk-... / AIza...')
                .setValue(this.plugin.settings.ocrApiKey)
                .onChange(async (val) => {
                this.plugin.settings.ocrApiKey = val.trim();
                await this.plugin.saveSettings();
            });
        });
        new obsidian_1.Setting(containerEl)
            .setName(s.ocrModelName)
            .setDesc(s.ocrModelDesc)
            .addText((text) => text
            .setPlaceholder('gpt-4o-mini')
            .setValue(this.plugin.settings.ocrModel)
            .onChange(async (val) => {
            this.plugin.settings.ocrModel = val.trim();
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName(s.ocrPromptName)
            .setDesc(s.ocrPromptDesc)
            .addTextArea((ta) => {
            ta.inputEl.rows = 3;
            ta.setPlaceholder(s.ocrPromptPlaceholder)
                .setValue(this.plugin.settings.ocrCustomPrompt)
                .onChange(async (val) => {
                this.plugin.settings.ocrCustomPrompt = val;
                await this.plugin.saveSettings();
            });
        });
        // Interactive API Configuration Guidebook
        const guideDetails = containerEl.createEl('details', { cls: 'kt-api-guide' });
        guideDetails.createEl('summary', { text: s.ocrGuideSummary });
        const ocrGuideBody = guideDetails.createDiv({ cls: 'kt-api-guide-body' });
        ocrGuideBody.createEl('p', {
            text: s.ocrGuideIntro
        });
        const ocrGuideList = ocrGuideBody.createEl('ul');
        const providers = [
            {
                name: s.ocrGuideZhipuName,
                url: 'https://open.bigmodel.cn/usercenter/apikeys',
                step: s.ocrGuideZhipuStep
            },
            {
                name: s.ocrGuideSiliconName,
                url: 'https://cloud.siliconflow.cn/account/ak',
                step: s.ocrGuideSiliconStep
            },
            {
                name: s.ocrGuideGeminiName,
                url: 'https://aistudio.google.com/apikey',
                step: s.ocrGuideGeminiStep
            },
            {
                name: s.ocrGuideOllamaName,
                url: 'https://ollama.com/download',
                step: s.ocrGuideOllamaStep
            }
        ];
        providers.forEach((p) => {
            const li = ocrGuideList.createEl('li');
            const a = li.createEl('a', { text: p.name, href: p.url });
            a.setAttr('target', '_blank');
            a.setAttr('rel', 'noopener noreferrer');
            li.createSpan({ text: `：${p.step}` });
        });
    }
}
/* ==========================================================================
   v2.0.0 Milestone A: Unified IR, Pure-TS .docx Parser, Target MD Parser,
   Hybrid Auto-Matcher, Adaptive Write-Back & Split-Pane Alignment Workbench
   ========================================================================== */
function shortHash(text) {
    let h = 0x811c9dc5;
    const normalized = text.replace(/\s+/g, ' ').trim();
    for (let i = 0; i < normalized.length; i++) {
        h ^= normalized.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
}
function mapWordColorToNative(colorHexOrName) {
    const raw = (colorHexOrName || '').trim().toLowerCase();
    if (!raw || raw === 'auto' || raw === '000000' || raw === 'none')
        return undefined;
    if (/yellow|gold|darkyellow/.test(raw))
        return 'yellow';
    if (/red|pink|magenta|darkred|purple|violet/.test(raw))
        return 'pink';
    if (/blue|cyan|darkblue|darkcyan|green|teal/.test(raw))
        return 'blue';
    if (/orange|amber/.test(raw))
        return 'orange';
    if (/^[0-9a-f]{6}$/.test(raw)) {
        const r = parseInt(raw.slice(0, 2), 16);
        const g = parseInt(raw.slice(2, 4), 16);
        const b = parseInt(raw.slice(4, 6), 16);
        if (r > 170 && g < 110 && b < 130)
            return 'pink';
        if (r > 180 && g > 100 && g < 180 && b < 80)
            return 'orange';
        if (r > 190 && g > 175 && b < 110)
            return 'yellow';
        if (b > 130 && r < 120)
            return 'blue';
        if (g > 130 && r < 110)
            return 'blue';
    }
    return undefined;
}
async function inflateRawBytes(compressed) {
    // 1. Prefer Node.js zlib on desktop (fast, synchronous, zero stream backpressure deadlocks)
    try {
        const winRequire = typeof window !== 'undefined'
            ? window.require
            : undefined;
        const nodeRequire = winRequire || (typeof require === 'function' ? require : undefined);
        if (typeof nodeRequire === 'function') {
            const zlib = nodeRequire('zlib');
            if (typeof (zlib === null || zlib === void 0 ? void 0 : zlib.inflateRawSync) === 'function') {
                const inflated = zlib.inflateRawSync(compressed);
                return new Uint8Array(inflated.buffer, inflated.byteOffset, inflated.byteLength);
            }
        }
    }
    catch (_a) {
        // Fall through to Web Streams DecompressionStream (e.g., mobile Capacitor WebView)
    }
    // 2. Deadlock-free Web Streams DecompressionStream (pipeThrough + Response drains concurrently)
    const g = (typeof window !== 'undefined' ? window : {});
    if (typeof g.DecompressionStream === 'function') {
        const blob = new Blob([compressed.slice()]);
        const decompressedStream = blob.stream().pipeThrough(new g.DecompressionStream('deflate-raw'));
        const ab = await new Response(decompressedStream).arrayBuffer();
        return new Uint8Array(ab);
    }
    throw new Error('DecompressionStream(deflate-raw) is not supported in this runtime.');
}
async function extractDocxTextWithColors(buffer) {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    // Locate End of Central Directory (EOCD: 0x06054b50)
    let eocdOffset = -1;
    const minEocd = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minEocd; i--) {
        if (view.getUint32(i, true) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset === -1) {
        throw new Error('Invalid .docx file (ZIP directory not found).');
    }
    const cdSize = view.getUint32(eocdOffset + 12, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    const decoder = new TextDecoder('utf-8');
    let targetLocalHeaderOffset = -1;
    let targetCompression = 0;
    let targetCompressedSize = 0;
    let cursor = cdOffset;
    const cdEnd = cdOffset + cdSize;
    while (cursor + 46 <= cdEnd && cursor + 46 <= bytes.length) {
        if (view.getUint32(cursor, true) !== 0x02014b50)
            break;
        const compression = view.getUint16(cursor + 10, true);
        const compressedSize = view.getUint32(cursor + 20, true);
        const nameLen = view.getUint16(cursor + 28, true);
        const extraLen = view.getUint16(cursor + 30, true);
        const commentLen = view.getUint16(cursor + 32, true);
        const localHeaderOffset = view.getUint32(cursor + 42, true);
        const nameBytes = bytes.subarray(cursor + 46, cursor + 46 + nameLen);
        const entryName = decoder.decode(nameBytes).replace(/^\/+/, '').toLowerCase();
        if (entryName === 'word/document.xml') {
            targetLocalHeaderOffset = localHeaderOffset;
            targetCompression = compression;
            targetCompressedSize = compressedSize;
            break;
        }
        cursor += 46 + nameLen + extraLen + commentLen;
    }
    if (targetLocalHeaderOffset === -1) {
        throw new Error('word/document.xml not found inside .docx archive.');
    }
    if (view.getUint32(targetLocalHeaderOffset, true) !== 0x04034b50) {
        throw new Error('Corrupted ZIP local header in .docx.');
    }
    const lfNameLen = view.getUint16(targetLocalHeaderOffset + 26, true);
    const lfExtraLen = view.getUint16(targetLocalHeaderOffset + 28, true);
    const dataStart = targetLocalHeaderOffset + 30 + lfNameLen + lfExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + targetCompressedSize);
    let xmlBytes;
    if (targetCompression === 0) {
        xmlBytes = rawSlice;
    }
    else if (targetCompression === 8) {
        xmlBytes = await inflateRawBytes(rawSlice);
    }
    else {
        throw new Error(`Unsupported .docx compression method: ${targetCompression}`);
    }
    const xmlText = decoder.decode(xmlBytes);
    const lines = [];
    const paragraphColors = [];
    let parsedViaDom = false;
    if (typeof DOMParser !== 'undefined') {
        try {
            const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
            if (doc.getElementsByTagName('parsererror').length === 0) {
                const nsParagraphs = Array.from(doc.getElementsByTagNameNS('*', 'p'));
                const paragraphs = nsParagraphs.length > 0 ? nsParagraphs : Array.from(doc.getElementsByTagName('w:p'));
                for (const p of paragraphs) {
                    const nsTextNodes = Array.from(p.getElementsByTagNameNS('*', 't'));
                    const textNodes = nsTextNodes.length > 0 ? nsTextNodes : Array.from(p.getElementsByTagName('w:t'));
                    const pText = textNodes.map((t) => t.textContent || '').join('').trim();
                    let pColor;
                    const nsHighlights = Array.from(p.getElementsByTagNameNS('*', 'highlight'));
                    const highlights = nsHighlights.length > 0 ? nsHighlights : Array.from(p.getElementsByTagName('w:highlight'));
                    for (const hEl of highlights) {
                        const val = hEl.getAttribute('w:val') || hEl.getAttribute('val') || '';
                        const mapped = mapWordColorToNative(val);
                        if (mapped) {
                            pColor = mapped;
                            break;
                        }
                    }
                    if (!pColor) {
                        const nsColors = Array.from(p.getElementsByTagNameNS('*', 'color'));
                        const colors = nsColors.length > 0 ? nsColors : Array.from(p.getElementsByTagName('w:color'));
                        for (const cEl of colors) {
                            const val = cEl.getAttribute('w:val') || cEl.getAttribute('val') || '';
                            const mapped = mapWordColorToNative(val);
                            if (mapped) {
                                pColor = mapped;
                                break;
                            }
                        }
                    }
                    lines.push(pText);
                    paragraphColors.push(pColor);
                }
                parsedViaDom = lines.some((l) => l.length > 0);
            }
        }
        catch (_a) {
            parsedViaDom = false;
        }
    }
    if (!parsedViaDom) {
        lines.length = 0;
        paragraphColors.length = 0;
        // Regex XML fallback for headless Node.js tests or non-standard Word/WPS/Pages XML
        const pRegex = /<(?:[a-zA-Z0-9_-]+:)?p\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?p>/g;
        let pm;
        while ((pm = pRegex.exec(xmlText)) !== null) {
            const inner = pm[1];
            const tParts = [];
            const tRegex = /<(?:[a-zA-Z0-9_-]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?t>/g;
            let tm;
            while ((tm = tRegex.exec(inner)) !== null) {
                tParts.push(tm[1]
                    .replace(/&lt;/g, '<')
                    .replace(/&gt;/g, '>')
                    .replace(/&quot;/g, '"')
                    .replace(/&apos;/g, "'")
                    .replace(/&amp;/g, '&'));
            }
            const hlMatch = inner.match(/<(?:[a-zA-Z0-9_-]+:)?highlight\b[^>]*(?:w:)?val="([^"]+)"/);
            const colMatch = inner.match(/<(?:[a-zA-Z0-9_-]+:)?color\b[^>]*(?:w:)?val="([^"]+)"/);
            const pColor = mapWordColorToNative(hlMatch ? hlMatch[1] : '') || mapWordColorToNative(colMatch ? colMatch[1] : '');
            lines.push(tParts.join('').trim());
            paragraphColors.push(pColor);
        }
    }
    return { text: lines.join('\n'), paragraphColors };
}
exports.extractDocxTextWithColors = extractDocxTextWithColors;
function parseExternalNotesToIR(rawText, sourceName, plugin, paragraphColors) {
    const { styleMap, sortedKeys } = plugin.buildStyleMap();
    const normalized = rawText.replace(/\uFEFF/g, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const rawLines = normalized.split('\n');
    const startsNewAnchor = (line, blockAnchorKind) => {
        const t = line.trim();
        if (!t)
            return false;
        if (/^---+$/.test(t))
            return true;
        if (/^\[?#\d+\]?(?:[\s:：.\-、]|$)/.test(t))
            return true;
        if (/^[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳]/.test(t))
            return true;
        const prefixNum = t.match(/^\[?([A-Za-z]{1,6}|[\u4e00-\u9fa5]{1,4})(\d+)\]?(?:[\s:：.\-、]|$)/);
        if (prefixNum && styleMap[prefixNum[1].toUpperCase()])
            return true;
        if (blockAnchorKind === 'ordinal' && /^(?:\(\d+\)|（\d+）|\d+[.、)）])\s*/.test(t))
            return true;
        return false;
    };
    const detectAnchorKind = (line) => {
        const t = line.trim();
        if (/^\[?#\d+\]?(?:[\s:：.\-、]|$)/.test(t))
            return 'hash';
        if (/^[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳]/.test(t))
            return 'ordinal';
        const prefixNum = t.match(/^\[?([A-Za-z]{1,6}|[\u4e00-\u9fa5]{1,4})(\d+)\]?(?:[\s:：.\-、]|$)/);
        if (prefixNum && styleMap[prefixNum[1].toUpperCase()])
            return 'prefix';
        if (/^(?:\(\d+\)|（\d+）|\d+[.、)）])\s*/.test(t))
            return 'ordinal';
        return 'none';
    };
    const blocks = [];
    let currentLines = [];
    let currentColor;
    let currentAnchorKind = 'none';
    const flush = () => {
        const joined = currentLines.join('\n').trim();
        if (joined) {
            blocks.push({ lines: currentLines.slice(), color: currentColor });
        }
        currentLines = [];
        currentColor = undefined;
        currentAnchorKind = 'none';
    };
    for (let i = 0; i < rawLines.length; i++) {
        const trimmed = rawLines[i].trim();
        const lineColor = paragraphColors && i < paragraphColors.length ? paragraphColors[i] : undefined;
        if (!trimmed || /^---+$/.test(trimmed)) {
            flush();
            continue;
        }
        if (/^#{1,2}\s+/.test(trimmed) && currentLines.length === 0) {
            continue;
        }
        if (currentLines.length > 0 && startsNewAnchor(trimmed, currentAnchorKind)) {
            flush();
        }
        if (currentLines.length === 0) {
            currentAnchorKind = detectAnchorKind(trimmed);
        }
        if (!currentColor && lineColor) {
            currentColor = lineColor;
        }
        currentLines.push(trimmed);
    }
    flush();
    const cards = [];
    for (let idx = 0; idx < blocks.length; idx++) {
        const block = blocks[idx];
        const rawBlock = block.lines.join('\n').trim();
        if (!rawBlock)
            continue;
        const firstLine = block.lines[0];
        const restLines = block.lines.slice(1);
        let anchorNumber;
        let anchorPrefix;
        let anchorPrefixNumber;
        let strippedFirst = firstLine;
        // Pattern 1: #3 / [#3]
        const seqMatch = strippedFirst.match(/^\[?#(\d+)\]?[\s:：.\-、]*(.*)$/);
        if (seqMatch) {
            anchorNumber = parseInt(seqMatch[1], 10);
            strippedFirst = (seqMatch[2] || '').trim();
        }
        else {
            // Pattern 2: Q1 / [Q1] / 疑问1 (only when prefix is configured in colorMap)
            const pNumMatch = strippedFirst.match(/^\[?([A-Za-z]{1,6}|[\u4e00-\u9fa5]{1,4})(\d+)\]?[\s:：.\-、]*(.*)$/);
            if (pNumMatch && styleMap[pNumMatch[1].toUpperCase()]) {
                anchorPrefix = pNumMatch[1].toUpperCase();
                anchorPrefixNumber = parseInt(pNumMatch[2], 10);
                strippedFirst = (pNumMatch[3] || '').trim();
            }
            else {
                // Pattern 3: ①..⑳ or 1. / (1) / （1） / 1、
                const circledChars = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
                const cIdx = strippedFirst ? circledChars.indexOf(strippedFirst[0]) : -1;
                if (cIdx !== -1) {
                    anchorNumber = cIdx + 1;
                    strippedFirst = strippedFirst.slice(1).replace(/^[\s:：.\-、]+/, '').trim();
                }
                else {
                    const ordMatch = strippedFirst.match(/^(?:\((\d+)\)|（(\d+)）|(\d+)[.、)）])\s*(.*)$/);
                    if (ordMatch) {
                        anchorNumber = parseInt(ordMatch[1] || ordMatch[2] || ordMatch[3], 10);
                        strippedFirst = (ordMatch[4] || '').trim();
                    }
                }
            }
        }
        // Check for explicit prefix on the remaining first line (e.g. "#3 Q: 为什么...")
        if (!anchorPrefix && strippedFirst) {
            const pm = plugin.matchPrefix(strippedFirst, styleMap, sortedKeys);
            if (pm.matched) {
                anchorPrefix = pm.key;
                strippedFirst = pm.noteContent;
            }
        }
        const bodyParts = [];
        if (strippedFirst)
            bodyParts.push(strippedFirst);
        for (const rl of restLines) {
            bodyParts.push(rl);
        }
        const body = bodyParts.join('\n').trim();
        if (!body)
            continue;
        const hash = shortHash(`${sourceName}|${body}`);
        cards.push({
            id: `ext-${Date.now()}-${idx}-${hash}`,
            source: sourceName,
            rawText: rawBlock,
            body,
            anchorNumber,
            anchorPrefix,
            anchorPrefixNumber,
            inferredColor: block.color,
            matchedHighlightId: null,
            renderMode: 'auto',
            hash
        });
    }
    return cards;
}
exports.parseExternalNotesToIR = parseExternalNotesToIR;
function extractHighlightMetadata(headerLine) {
    let explicitSeq;
    let explicitPrefix;
    let explicitPrefixNum;
    const seqM = headerLine.match(/`\[#(\d+)\]`/);
    if (seqM) {
        explicitSeq = parseInt(seqM[1], 10);
    }
    else {
        const prefM = headerLine.match(/`\[([^\s#\]]+?)(\d+)\]`/);
        if (prefM) {
            explicitPrefix = prefM[1].toUpperCase();
            explicitPrefixNum = parseInt(prefM[2], 10);
        }
    }
    let label = 'Highlight';
    const spanM = headerLine.match(/<span[^>]*>\(([^)]+)\)<\/span>/i);
    if (spanM) {
        label = spanM[1].trim();
    }
    else {
        const boldM = headerLine.match(/\*\*\(([^)]+)\)\*\*/);
        if (boldM) {
            label = boldM[1].trim();
        }
        else {
            const tagM = headerLine.match(/(?:^|\s)#([^\s#]+)/);
            if (tagM) {
                label = tagM[1].trim();
            }
            else {
                const plainM = headerLine.match(/\(([^()]{1,32})\)/);
                if (plainM) {
                    label = plainM[1].trim();
                }
            }
        }
    }
    const isBareHighlight = label.toLowerCase() === 'highlight' || label.toLowerCase() === 'h';
    return { explicitSeq, explicitPrefix, explicitPrefixNum, label, isBareHighlight };
}
function stripLeadingEmojisAndSurrogates(text) {
    // Strip any leading emoji / pictograph (including surrogate pairs) cleanly using Unicode flag /u
    let cleaned = text.replace(/^(?:(?:\p{Extended_Pictographic}|\uFE0F|\u200D)+\s*)+/u, '');
    // Remove any stray unpaired UTF-16 surrogates so macOS native <select> never falls back to Base64 or renders �
    cleaned = cleaned.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
    return cleaned.trim();
}
function decodeDisplayHtmlEntities(text) {
    return text
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#61;/g, '=')
        .replace(/&amp;/g, '&');
}
function stripHighlightDecorators(rawText) {
    const stripped = rawText
        .replace(/^>\s*-\s*/, '')
        .replace(/^>\s*/, '')
        .replace(/<span[^>]*>[■●]<\/span>/gi, '')
        .replace(/<span[^>]*>\([^)]+\)<\/span>/gi, '')
        .replace(/\*\*\([^)]+\)\*\*/g, '')
        .replace(/`\[[^\]]+\]`/g, '')
        .replace(/<!--\s*kt-ext:[a-f0-9]+\s*-->/gi, '')
        .trim();
    const withoutEmoji = stripLeadingEmojisAndSurrogates(stripped).replace(/^\([^()]{1,24}\)\s*/, '').trim();
    return decodeDisplayHtmlEntities(stripLeadingEmojisAndSurrogates(withoutEmoji));
}
function extractExistingNotesFromLines(noteLines) {
    const notes = [];
    let idx = 0;
    const cleanInline = (raw) => {
        let s = raw.replace(/<!--\s*kt-ext:[a-f0-9]+\s*-->/gi, '').trim();
        s = s.replace(/^[-*]\s+/, '').trim();
        const mEq = s.match(/^==([\s\S]+)==$/);
        if (mEq)
            s = mEq[1].trim();
        const mBold = s.match(/^\*\*([\s\S]+)\*\*$/);
        if (mBold)
            s = mBold[1].trim();
        const mItalic = s.match(/^\*([\s\S]+)\*$/);
        if (mItalic)
            s = mItalic[1].trim();
        return decodeDisplayHtmlEntities(s).trim();
    };
    while (idx < noteLines.length) {
        const rawLine = noteLines[idx];
        const afterFirstGt = rawLine.replace(/^>\s?/, '');
        const trimmed = afterFirstGt.replace(/<!--\s*kt-ext:[a-f0-9]+\s*-->/gi, '').trim();
        if (!trimmed) {
            idx++;
            continue;
        }
        // Layout B nested callout: > [!note]- ... followed by > body lines
        if (/^>\s*\[![^\]]+\][+-]?/.test(trimmed)) {
            const titleAfter = trimmed.replace(/^>\s*\[![^\]]+\][+-]?\s*/, '').trim();
            idx++;
            const bodyParts = [];
            while (idx < noteLines.length) {
                const sub = noteLines[idx].replace(/^>\s?/, '').trim();
                if (!sub.startsWith('>') || /^>\s*\[![^\]]+\][+-]?/.test(sub))
                    break;
                const bodyText = sub.replace(/^>\s?/, '').replace(/<!--\s*kt-ext:[a-f0-9]+\s*-->/gi, '').trim();
                if (bodyText)
                    bodyParts.push(decodeDisplayHtmlEntities(bodyText));
                idx++;
            }
            const cleanTitle = decodeDisplayHtmlEntities(titleAfter).trim();
            if (bodyParts.length > 0) {
                const bodyJoined = bodyParts.join('\n');
                const isGenericTitle = !cleanTitle || /外部笔记/.test(cleanTitle) || bodyJoined.startsWith(cleanTitle.replace(/^[^\p{L}\p{N}]+/u, ''));
                notes.push(isGenericTitle ? bodyJoined : `${cleanTitle}\n${bodyJoined}`);
            }
            else if (cleanTitle) {
                notes.push(cleanTitle);
            }
            continue;
        }
        // Layout A collapsible external note block: - 📝 **外部笔记（...）**：...
        const extHdrMatch = trimmed.match(/^(?:[-*]\s+)?📝\s*\*\*外部笔记[^*]*\*\*[：:]?\s*(.*)$/);
        if (extHdrMatch) {
            const summary = (extHdrMatch[1] || '').trim();
            const hdrIndent = (afterFirstGt.match(/^(\s*)/) || ['', ''])[1].length;
            idx++;
            const childParts = [];
            while (idx < noteLines.length) {
                const nextAfterGt = noteLines[idx].replace(/^>\s?/, '');
                const nextTrim = nextAfterGt.replace(/<!--\s*kt-ext:[a-f0-9]+\s*-->/gi, '').trim();
                if (!nextTrim) {
                    idx++;
                    break;
                }
                const nextIndent = (nextAfterGt.match(/^(\s*)/) || ['', ''])[1].length;
                if (nextIndent > hdrIndent) {
                    const cleaned = cleanInline(nextTrim);
                    if (cleaned)
                        childParts.push(cleaned);
                    idx++;
                }
                else {
                    break;
                }
            }
            if (childParts.length > 0) {
                notes.push(childParts.join('\n'));
            }
            else if (summary) {
                notes.push(decodeDisplayHtmlEntities(summary));
            }
            continue;
        }
        // Regular inline note (group any strictly deeper-indented sub-items into the same note)
        const baseIndent = (afterFirstGt.match(/^(\s*)/) || ['', ''])[1].length;
        const cleaned = cleanInline(trimmed);
        idx++;
        const subParts = [];
        while (idx < noteLines.length) {
            const nextAfterGt = noteLines[idx].replace(/^>\s?/, '');
            const nextTrim = nextAfterGt.replace(/<!--\s*kt-ext:[a-f0-9]+\s*-->/gi, '').trim();
            if (!nextTrim || /^>\s*\[![^\]]+\][+-]?/.test(nextTrim))
                break;
            const nextIndent = (nextAfterGt.match(/^(\s*)/) || ['', ''])[1].length;
            if (nextIndent > baseIndent) {
                const subClean = cleanInline(nextTrim);
                if (subClean)
                    subParts.push(`  ${subClean}`);
                idx++;
            }
            else {
                break;
            }
        }
        if (cleaned) {
            notes.push(subParts.length > 0 ? `${cleaned}\n${subParts.join('\n')}` : cleaned);
        }
    }
    return notes;
}
function parseTargetMarkdownHighlights(content, reviewHeading = 'Book Review') {
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    const highlights = [];
    const escapedReview = reviewHeading.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const reviewRegex = escapedReview ? new RegExp(`^##\\s+${escapedReview}\\s*$`, 'i') : null;
    let currentChapter = 'Highlights';
    let inFrontmatter = false;
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();
        if (i === 0 && trimmed === '---') {
            inFrontmatter = true;
            i++;
            continue;
        }
        if (inFrontmatter) {
            if (trimmed === '---')
                inFrontmatter = false;
            i++;
            continue;
        }
        if (reviewRegex && reviewRegex.test(trimmed)) {
            break;
        }
        const h3Match = trimmed.match(/^###\s+(.+)$/);
        if (h3Match) {
            currentChapter = h3Match[1].trim();
            i++;
            continue;
        }
        const calloutMatch = trimmed.match(/^>\s*\[![^\]]+\][+-]?\s*(.*)$/);
        if (calloutMatch) {
            const calloutTitle = (calloutMatch[1] || '').trim();
            const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : '';
            // Layout A: chapter-list (> [!Highlight] Chapter Title followed by > - items)
            if (nextLine.startsWith('> - ')) {
                if (calloutTitle)
                    currentChapter = calloutTitle;
                i++;
                while (i < lines.length && lines[i].trim().startsWith('>')) {
                    if (lines[i].trim().startsWith('> - ')) {
                        const startIdx = i;
                        let endIdx = i;
                        const itemLines = [lines[i]];
                        i++;
                        while (i < lines.length && lines[i].trim().startsWith('>') && !lines[i].trim().startsWith('> - ')) {
                            if (/^>\s*\[![^\]]+\]/.test(lines[i].trim()))
                                break;
                            itemLines.push(lines[i]);
                            endIdx = i;
                            i++;
                        }
                        const virtualIndex = highlights.length + 1;
                        const meta = extractHighlightMetadata(lines[startIdx]);
                        const existingExtHashes = new Set();
                        const joinedItem = itemLines.join('\n');
                        const hashRegex = /<!--\s*kt-ext:([a-f0-9]+)\s*-->/gi;
                        let hm;
                        while ((hm = hashRegex.exec(joinedItem)) !== null) {
                            existingExtHashes.add(hm[1].toLowerCase());
                        }
                        const previewText = stripHighlightDecorators(lines[startIdx]);
                        const existingNotes = extractExistingNotesFromLines(itemLines.slice(1));
                        highlights.push({
                            id: `hl-${virtualIndex}`,
                            virtualIndex,
                            explicitSeq: meta.explicitSeq,
                            explicitPrefix: meta.explicitPrefix,
                            explicitPrefixNum: meta.explicitPrefixNum,
                            chapter: currentChapter,
                            layout: 'chapter-list',
                            headerLineIndex: startIdx,
                            insertAfterLineIndex: endIdx,
                            label: meta.label,
                            isBareHighlight: meta.isBareHighlight,
                            previewText: previewText || '(Highlight)',
                            existingExtHashes,
                            existingNotes
                        });
                    }
                    else {
                        i++;
                    }
                }
                continue;
            }
            // Layout B: card-per-highlight (> [!Highlight] 🟨 (Label) followed by > text)
            if (nextLine.startsWith('>')) {
                const startIdx = i;
                let endIdx = i;
                const cardLines = [lines[i]];
                i++;
                while (i < lines.length && lines[i].trim().startsWith('>')) {
                    cardLines.push(lines[i]);
                    endIdx = i;
                    i++;
                }
                const virtualIndex = highlights.length + 1;
                const meta = extractHighlightMetadata(lines[startIdx]);
                const existingExtHashes = new Set();
                const joinedCard = cardLines.join('\n');
                const hashRegex = /<!--\s*kt-ext:([a-f0-9]+)\s*-->/gi;
                let hm;
                while ((hm = hashRegex.exec(joinedCard)) !== null) {
                    existingExtHashes.add(hm[1].toLowerCase());
                }
                const bodyLineIdx = cardLines.slice(1).findIndex((l) => l.replace(/^>+\s*/, '').trim().length > 0);
                const bodyLine = bodyLineIdx >= 0 ? cardLines[bodyLineIdx + 1] : '';
                const previewText = stripHighlightDecorators(bodyLine) || calloutTitle || '(Highlight)';
                const existingNotes = extractExistingNotesFromLines(bodyLineIdx >= 0 ? cardLines.slice(bodyLineIdx + 2) : []);
                highlights.push({
                    id: `hl-${virtualIndex}`,
                    virtualIndex,
                    explicitSeq: meta.explicitSeq,
                    explicitPrefix: meta.explicitPrefix,
                    explicitPrefixNum: meta.explicitPrefixNum,
                    chapter: currentChapter,
                    layout: 'card-per-highlight',
                    headerLineIndex: startIdx,
                    insertAfterLineIndex: endIdx,
                    label: meta.label,
                    isBareHighlight: meta.isBareHighlight,
                    previewText,
                    existingExtHashes,
                    existingNotes
                });
                continue;
            }
        }
        i++;
    }
    return highlights;
}
exports.parseTargetMarkdownHighlights = parseTargetMarkdownHighlights;
function extractMatchTokens(text) {
    const tokens = new Set();
    const lower = (text || '').toLowerCase();
    const words = lower.match(/[a-z0-9]{3,}/g) || [];
    for (const w of words) {
        if (!['the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'not', 'but', 'have'].includes(w)) {
            tokens.add(w);
        }
    }
    const cjkRuns = lower.match(/[\u4e00-\u9fa5]{2,}/g) || [];
    for (const run of cjkRuns) {
        for (let i = 0; i < run.length - 1; i++) {
            tokens.add(run.slice(i, i + 2));
        }
    }
    return tokens;
}
function normalizeNoteForDedup(text, noteIcon = '') {
    let s = (text || '')
        .replace(/<!--\s*kt-ext:[a-f0-9]+\s*-->/gi, '')
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .trim();
    if (noteIcon && s.startsWith(noteIcon)) {
        s = s.slice(noteIcon.length).trim();
    }
    s = s.replace(/^(?:🦊|✍️|📝|💭|💡)\s*/u, '');
    s = s
        .replace(/^==([\s\S]+)==$/, '$1')
        .replace(/^\*\*([\s\S]+)\*\*$/, '$1')
        .replace(/^\*([\s\S]+)\*$/, '$1');
    return s.replace(/\s+/g, ' ').trim().toLowerCase();
}
function collectHighlightNormalizedNotes(hl, noteIcon) {
    const set = new Set();
    for (const existing of hl.existingNotes) {
        const full = normalizeNoteForDedup(existing, noteIcon);
        if (full)
            set.add(full);
        const nlIdx = existing.indexOf('\n');
        if (nlIdx !== -1) {
            const rest = normalizeNoteForDedup(existing.slice(nlIdx + 1), noteIcon);
            if (rest)
                set.add(rest);
        }
    }
    return set;
}
function autoMatchExternalNotes(cards, highlights, plugin) {
    let matchedCount = 0;
    const { styleMap } = plugin.buildStyleMap();
    const s = plugin.getStudioStrings();
    for (const card of cards) {
        if (card.matchedHighlightId && highlights.some((h) => h.id === card.matchedHighlightId)) {
            continue;
        }
        card.matchedHighlightId = null;
        card.matchReason = undefined;
        // L1-A: Explicit prefix + number (e.g. Q1, 疑问1)
        if (card.anchorPrefix && typeof card.anchorPrefixNumber === 'number') {
            const targetPrefix = card.anchorPrefix.toUpperCase();
            let hit = highlights.find((h) => h.explicitPrefix === targetPrefix && h.explicitPrefixNum === card.anchorPrefixNumber);
            if (!hit && styleMap[targetPrefix]) {
                const targetLabel = styleMap[targetPrefix].label.toLowerCase();
                const sameLabel = highlights.filter((h) => h.label.toLowerCase() === targetLabel);
                if (card.anchorPrefixNumber >= 1 && card.anchorPrefixNumber <= sameLabel.length) {
                    hit = sameLabel[card.anchorPrefixNumber - 1];
                }
            }
            if (hit) {
                card.matchedHighlightId = hit.id;
                card.matchReason = s.matchExactAnchor(`${card.anchorPrefix}${card.anchorPrefixNumber}`);
                matchedCount++;
                continue;
            }
        }
        // L1-B: Explicit sequential number (e.g. #3, 3.) -> matches explicit [#3] first, then virtualIndex 3
        if (typeof card.anchorNumber === 'number') {
            const hit = highlights.find((h) => h.explicitSeq === card.anchorNumber) ||
                highlights.find((h) => h.virtualIndex === card.anchorNumber);
            if (hit) {
                card.matchedHighlightId = hit.id;
                card.matchReason = hit.explicitSeq ? s.matchExactSeq(card.anchorNumber) : s.matchVirtualSeq(card.anchorNumber);
                matchedCount++;
                continue;
            }
        }
        // L2: Fuzzy keyword / chapter overlap
        const cardTokens = extractMatchTokens(card.body);
        if (cardTokens.size >= 2) {
            let bestHl = null;
            let bestOverlap = 0;
            let bestRatio = 0;
            for (const hl of highlights) {
                const hlTokens = extractMatchTokens(`${hl.chapter} ${hl.previewText}`);
                if (hlTokens.size === 0)
                    continue;
                let overlap = 0;
                cardTokens.forEach((tok) => {
                    if (hlTokens.has(tok))
                        overlap++;
                });
                const ratio = overlap / Math.min(cardTokens.size, hlTokens.size);
                if (overlap >= 2 && (overlap > bestOverlap || (overlap === bestOverlap && ratio > bestRatio))) {
                    bestOverlap = overlap;
                    bestRatio = ratio;
                    bestHl = hl;
                }
            }
            if (bestHl && bestRatio >= 0.12) {
                card.matchedHighlightId = bestHl.id;
                card.matchReason = s.matchKeyword;
                matchedCount++;
            }
        }
    }
    return matchedCount;
}
exports.autoMatchExternalNotes = autoMatchExternalNotes;
function resolveCardRenderMode(card, strategy) {
    if (card.renderMode !== 'auto')
        return card.renderMode;
    if (strategy === 'always-inline')
        return 'inline';
    if (strategy === 'always-collapsible')
        return 'collapsible';
    if (strategy === 'always-expanded')
        return 'expanded';
    return card.body.includes('\n') || card.body.length > 80 ? 'collapsible' : 'inline';
}
exports.resolveCardRenderMode = resolveCardRenderMode;
function buildStyledLabelBadge(style, labelStyle, labelContentMode = 'full') {
    if (labelContentMode === 'none')
        return '';
    const displayText = labelContentMode === 'prefix' ? style.prefix : style.label;
    switch (labelStyle) {
        case 'colored-html':
            return `<span style="color: ${sanitizeHexColor(style.color)}">(${escapeHtml(displayText)})</span>`;
        case 'bold-markdown':
            return `**(${displayText})**`;
        case 'tag': {
            const tag = sanitizeTag(displayText);
            return tag ? `#${tag}` : `(${displayText})`;
        }
        case 'plain':
        default:
            return `(${displayText})`;
    }
}
function isHierarchicalChildLine(line) {
    return /^(?:\d+[.)、]\s*|[-*•·]\s+|[①②③④⑤⑥⑦⑧⑨⑩]\s*|\(\d+\)\s*|（\d+）\s*|[一二三四五六七八九十]+[、.]\s*)/.test(line.trim());
}
function formatIndentedChildLine(line, indentPrefix) {
    const t = escapeRawHtmlTags(line.trim());
    if (/^\d+[.)]\s+/.test(t)) {
        return `${indentPrefix}${t}`;
    }
    if (/^[-*•·]\s+/.test(t)) {
        return `${indentPrefix}- ${t.replace(/^[-*•·]\s+/, '')}`;
    }
    return `${indentPrefix}- ${t}`;
}
function analyzeNoteStructure(body) {
    const allLines = normalizeLines(body);
    if (allLines.length === 0) {
        return { hasHierarchy: false, leadLine: '', childLines: [], allLines: [] };
    }
    if (allLines.length >= 2) {
        const rest = allLines.slice(1);
        const restHasList = rest.some((l) => isHierarchicalChildLine(l));
        const leadEndsWithColon = /[：:]\s*$/.test(allLines[0]) && !isHierarchicalChildLine(allLines[0]);
        if (restHasList || leadEndsWithColon) {
            return {
                hasHierarchy: true,
                leadLine: allLines[0],
                childLines: rest,
                allLines
            };
        }
    }
    return { hasHierarchy: false, leadLine: allLines[0], childLines: [], allLines };
}
exports.analyzeNoteStructure = analyzeNoteStructure;
function resolveDefaultCollapsibleTitle(structure, fallback = 'Note') {
    if (structure.hasHierarchy) {
        return structure.leadLine.replace(/[：:]\s*$/, '').trim() || fallback;
    }
    const first = structure.allLines[0] || fallback;
    return first.length > 36 ? `${first.slice(0, 36)}…` : first;
}
function formatExternalNoteBlock(card, layout, mode, plugin) {
    const noteIcon = plugin.settings.noteIcon.trim() || '✍️';
    const marker = `<!-- kt-ext:${card.hash} -->`;
    const structure = analyzeNoteStructure(card.body);
    if (structure.allLines.length === 0)
        return [];
    if (mode === 'inline') {
        if (structure.hasHierarchy) {
            // Smart hierarchy: lead line at sibling level, sub-items cleanly indented underneath
            const leadPrefix = layout === 'card-per-highlight' ? '> ' : '>   - ';
            const leadRendered = formatNoteLines(structure.leadLine, noteIcon, plugin.settings.noteStyle, leadPrefix)
                .replace(/\n$/, '')
                .split('\n');
            const childIndent = layout === 'card-per-highlight' ? '> ' : '>     ';
            const childRendered = structure.childLines.map((l) => formatIndentedChildLine(l, childIndent));
            const combined = [...leadRendered, ...childRendered];
            if (combined.length > 0) {
                combined[combined.length - 1] = `${combined[combined.length - 1]} ${marker}`;
            }
            return combined;
        }
        // Flat note: clean sibling level without any "外部笔记" prefix
        const linePrefix = layout === 'card-per-highlight' ? '> ' : '>   ';
        const rendered = formatNoteLines(card.body, noteIcon, plugin.settings.noteStyle, linePrefix)
            .replace(/\n$/, '')
            .split('\n');
        if (rendered.length > 0) {
            rendered[rendered.length - 1] = `${rendered[rendered.length - 1]} ${marker}`;
        }
        return rendered;
    }
    // Callout block mode: collapsible ([!note]-) or expanded ([!note]) in BOTH chapter-list and card-per-highlight
    const customTitle = (card.customTitle || '').trim();
    const rawTitle = customTitle || resolveDefaultCollapsibleTitle(structure, plugin.getStudioStrings().defaultNoteTitle);
    const titleText = `${noteIcon} ${escapeRawHtmlTags(rawTitle)}`;
    const rawBodyLines = card.body.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    const useHierarchyChildren = !customTitle && structure.hasHierarchy;
    const contentLines = useHierarchyChildren ? structure.childLines : rawBodyLines;
    const calloutHeader = mode === 'expanded' ? '[!note]' : '[!note]-';
    const out = [];
    if (layout === 'card-per-highlight') {
        out.push('>');
    }
    out.push(`> > ${calloutHeader} ${titleText} ${marker}`);
    if (contentLines.length === 0) {
        out.push(`> > ${escapeRawHtmlTags(structure.leadLine)}`);
    }
    else {
        let prevBlank = false;
        for (const rawLine of contentLines) {
            const trimmed = rawLine.trim();
            if (!trimmed) {
                if (!prevBlank && out.length > (layout === 'card-per-highlight' ? 2 : 1)) {
                    out.push('> >');
                    prevBlank = true;
                }
                continue;
            }
            prevBlank = false;
            if (structure.hasHierarchy && isHierarchicalChildLine(trimmed)) {
                out.push(formatIndentedChildLine(trimmed, '> > '));
            }
            else {
                out.push(`> > ${escapeRawHtmlTags(trimmed)}`);
            }
        }
    }
    return out;
}
function applyExternalNotesToMarkdown(content, highlights, cards, strategy, plugin) {
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    const { styleMap } = plugin.buildStyleMap();
    const cardsByHl = new Map();
    for (const card of cards) {
        if (!card.matchedHighlightId)
            continue;
        const list = cardsByHl.get(card.matchedHighlightId) || [];
        list.push(card);
        cardsByHl.set(card.matchedHighlightId, list);
    }
    // Sort bottom-up by insertAfterLineIndex so splice operations never shift earlier indices
    const targets = highlights
        .filter((h) => cardsByHl.has(h.id))
        .sort((a, b) => b.insertAfterLineIndex - a.insertAfterLineIndex);
    let insertedCount = 0;
    let upgradedCount = 0;
    let skippedDuplicates = 0;
    for (const hl of targets) {
        const attached = cardsByHl.get(hl.id) || [];
        const toInsert = [];
        let upgradeStyle = null;
        const writeNoteIcon = plugin.settings.noteIcon.trim() || '✍️';
        const existingNormSet = collectHighlightNormalizedNotes(hl, writeNoteIcon);
        for (const card of attached) {
            const cardNorm = normalizeNoteForDedup(card.body, writeNoteIcon);
            if (hl.existingExtHashes.has(card.hash.toLowerCase()) || (cardNorm && existingNormSet.has(cardNorm))) {
                skippedDuplicates++;
                continue;
            }
            if (cardNorm)
                existingNormSet.add(cardNorm);
            const renderMode = resolveCardRenderMode(card, strategy);
            const formattedLines = formatExternalNoteBlock(card, hl.layout, renderMode, plugin);
            if (formattedLines.length > 0) {
                toInsert.push(...formattedLines);
                insertedCount++;
            }
            if (hl.isBareHighlight && !upgradeStyle) {
                if (card.anchorPrefix && styleMap[card.anchorPrefix.toUpperCase()]) {
                    upgradeStyle = styleMap[card.anchorPrefix.toUpperCase()];
                }
                else if (card.inferredColor && plugin.settings.useNativeColorFallback) {
                    const mapped = (plugin.settings.nativeColorMap[card.inferredColor] || '').trim().toUpperCase();
                    if (mapped && styleMap[mapped] && styleMap[mapped].label.toLowerCase() !== 'highlight') {
                        upgradeStyle = styleMap[mapped];
                    }
                }
            }
        }
        if (toInsert.length > 0) {
            lines.splice(hl.insertAfterLineIndex + 1, 0, ...toInsert);
        }
        // Bare Highlight Classification Upgrade (never adds [#N] numbering!)
        if (hl.isBareHighlight && upgradeStyle && hl.headerLineIndex < lines.length) {
            const newBadge = buildStyledLabelBadge(upgradeStyle, plugin.settings.labelStyle, plugin.settings.labelContentMode);
            const newMarker = buildHighlightMarker(upgradeStyle.color, plugin.settings.highlightIconMode);
            const oldLine = lines[hl.headerLineIndex];
            let upgradedLine = oldLine;
            if (newMarker) {
                upgradedLine = upgradedLine
                    .replace(/<span[^>]*>[■●]<\/span>/i, newMarker)
                    .replace(/[🟥🟧🟨🟩🟦🟪🟫⬛⬜]/u, newMarker);
            }
            if (newBadge) {
                upgradedLine = upgradedLine
                    .replace(/<span[^>]*>\((?:Highlight|H)\)<\/span>/i, newBadge)
                    .replace(/\*\*\((?:Highlight|H)\)\*\*/i, newBadge)
                    .replace(/#(?:Highlight|H)\b/i, newBadge)
                    .replace(/\((?:Highlight|H)\)/i, newBadge);
            }
            if (upgradedLine !== oldLine) {
                lines[hl.headerLineIndex] = upgradedLine;
                upgradedCount++;
            }
        }
    }
    return {
        updatedContent: lines.join('\n'),
        insertedCount,
        upgradedCount,
        skippedDuplicates
    };
}
exports.applyExternalNotesToMarkdown = applyExternalNotesToMarkdown;
class BookNoteSuggestModal extends obsidian_1.FuzzySuggestModal {
    constructor(app, s, targetFolderPath, onChoose) {
        super(app);
        this.s = s;
        this.onChoose = onChoose;
        this.setPlaceholder(s.bookSuggestPlaceholder);
        let allMd = [];
        if (targetFolderPath) {
            const folder = app.vault.getAbstractFileByPath(targetFolderPath);
            if (folder instanceof obsidian_1.TFolder) {
                allMd = collectMarkdownFilesInFolder(folder, true);
            }
        }
        else {
            allMd = collectMarkdownFilesInFolder(app.vault.getRoot(), true);
        }
        this.files = allMd.sort((a, b) => {
            var _a, _b;
            const fmA = (_a = app.metadataCache.getFileCache(a)) === null || _a === void 0 ? void 0 : _a.frontmatter;
            const fmB = (_b = app.metadataCache.getFileCache(b)) === null || _b === void 0 ? void 0 : _b.frontmatter;
            const isBookA = Boolean(fmA && (typeof fmA.highlights === 'number' || typeof fmA.source === 'string'));
            const isBookB = Boolean(fmB && (typeof fmB.highlights === 'number' || typeof fmB.source === 'string'));
            if (isBookA !== isBookB)
                return isBookA ? -1 : 1;
            return b.stat.mtime - a.stat.mtime;
        });
    }
    getItems() {
        return this.files;
    }
    getItemText(file) {
        var _a;
        const fm = (_a = this.app.metadataCache.getFileCache(file)) === null || _a === void 0 ? void 0 : _a.frontmatter;
        const hlCount = fm && typeof fm.highlights === 'number' ? fm.highlights : null;
        const folderPrefix = file.parent && file.parent.path !== '/' ? ` · ${file.parent.path}` : '';
        if (hlCount !== null) {
            return this.s.bookSuggestItem(file.basename, hlCount, folderPrefix);
        }
        return `📄 ${file.basename}${folderPrefix}`;
    }
    onChooseItem(file) {
        this.onChoose(file);
    }
}
class BookImportModal extends obsidian_1.Modal {
    constructor(app, s, onFiles, onPaste) {
        super(app);
        this.s = s;
        this.onFiles = onFiles;
        this.onPaste = onPaste;
    }
    onOpen() {
        const { contentEl } = this;
        const s = this.s;
        contentEl.empty();
        const wrap = contentEl.createDiv({ cls: 'kt-paste-book-modal' });
        wrap.createEl('h3', { text: s.importModalTitle });
        wrap.createEl('p', {
            cls: 'kt-modal-subtitle',
            text: s.importModalDesc
        });
        const dropBox = wrap.createDiv({ cls: 'kt-upload-box' });
        dropBox.createDiv({
            cls: 'kt-upload-text',
            text: s.importModalDropText
        });
        const fileInput = dropBox.createEl('input', {
            type: 'file',
            cls: 'kt-file-input',
            attr: { accept: '.html,.htm,.txt,.md,.annotation,.json,.mrexpt', multiple: 'multiple' }
        });
        dropBox.onclick = () => fileInput.click();
        fileInput.onchange = async () => {
            if (fileInput.files && fileInput.files.length > 0) {
                const files = fileInput.files;
                this.close();
                await this.onFiles(files);
            }
        };
        dropBox.ondragover = (e) => {
            e.preventDefault();
            dropBox.addClass('is-dragover');
        };
        dropBox.ondragleave = () => dropBox.removeClass('is-dragover');
        dropBox.ondrop = async (e) => {
            var _a;
            e.preventDefault();
            dropBox.removeClass('is-dragover');
            if (((_a = e.dataTransfer) === null || _a === void 0 ? void 0 : _a.files) && e.dataTransfer.files.length > 0) {
                const files = e.dataTransfer.files;
                this.close();
                await this.onFiles(files);
            }
        };
        const divider = wrap.createDiv({ cls: 'kt-import-divider' });
        divider.createSpan({ text: s.importModalDivider });
        const titleInput = wrap.createEl('input', {
            type: 'text',
            cls: 'kt-paste-book-title',
            attr: { placeholder: s.importModalTitlePlaceholder }
        });
        const textarea = wrap.createEl('textarea', {
            cls: 'kt-paste-book-textarea',
            attr: { placeholder: s.importModalContentPlaceholder }
        });
        const footer = wrap.createDiv({ cls: 'kt-backup-actions' });
        const cancelBtn = footer.createEl('button', { text: s.importModalCancel, cls: 'kt-wb-btn' });
        cancelBtn.onclick = () => this.close();
        const submitBtn = footer.createEl('button', { text: s.importModalSubmit, cls: 'kt-wb-btn kt-wb-btn-primary' });
        submitBtn.onclick = async () => {
            const raw = textarea.value.trim();
            if (!raw) {
                new obsidian_1.Notice(s.importModalEmptyNotice);
                return;
            }
            this.close();
            await this.onPaste(titleInput.value.trim(), raw);
        };
    }
    onClose() {
        this.contentEl.empty();
    }
}
class BackupManagerModal extends obsidian_1.Modal {
    constructor(app, plugin, targetFile, onChanged) {
        super(app);
        this.plugin = plugin;
        this.targetFile = targetFile;
        this.onChanged = onChanged;
    }
    onOpen() {
        this.render();
    }
    render() {
        const { contentEl } = this;
        const s = this.plugin.getStudioStrings();
        contentEl.empty();
        const wrap = contentEl.createDiv({ cls: 'kt-backup-modal' });
        wrap.createEl('h3', { text: s.backupModalTitle });
        const bookBackups = this.targetFile ? this.plugin.getBackupFiles(this.targetFile) : [];
        const allBackups = this.plugin.getBackupFiles();
        const actions = wrap.createDiv({ cls: 'kt-backup-actions' });
        if (this.targetFile) {
            const snapBtn = actions.createEl('button', {
                text: s.backupCreateSnapshotBtn(this.targetFile.basename),
                cls: 'kt-wb-btn kt-wb-btn-primary'
            });
            snapBtn.onclick = async () => {
                if (!this.targetFile)
                    return;
                const p = await this.plugin.createManualBackup(this.targetFile);
                if (p)
                    new obsidian_1.Notice(s.backupCreatedNotice(p));
                await this.onChanged();
                this.render();
            };
        }
        if (this.targetFile && bookBackups.length > 0) {
            const clearBookBtn = actions.createEl('button', {
                text: s.backupClearBookBtn(bookBackups.length),
                cls: 'kt-wb-btn'
            });
            clearBookBtn.onclick = async () => {
                for (const f of bookBackups) {
                    await this.app.fileManager.trashFile(f);
                }
                new obsidian_1.Notice(s.backupClearedBookNotice(bookBackups.length));
                await this.onChanged();
                this.render();
            };
        }
        if (allBackups.length > 0) {
            const clearAllBtn = actions.createEl('button', {
                text: s.backupClearAllBtn(allBackups.length),
                cls: 'kt-wb-btn kt-wb-btn-danger'
            });
            clearAllBtn.onclick = async () => {
                for (const f of allBackups) {
                    await this.app.fileManager.trashFile(f);
                }
                new obsidian_1.Notice(s.backupClearedAllNotice(allBackups.length));
                await this.onChanged();
                this.render();
            };
        }
        const listEl = wrap.createDiv({ cls: 'kt-backup-list' });
        if (allBackups.length === 0) {
            listEl.createDiv({ cls: 'kt-wb-empty', text: s.backupEmpty });
            return;
        }
        const ordered = this.targetFile
            ? [...bookBackups, ...allBackups.filter((f) => !bookBackups.includes(f))]
            : allBackups;
        for (const file of ordered) {
            const isCurrentBook = Boolean(this.targetFile && file.basename.startsWith(`${this.targetFile.basename}_`));
            const row = listEl.createDiv({ cls: `kt-backup-row${isCurrentBook ? ' is-current' : ''}` });
            const info = row.createDiv({ cls: 'kt-backup-info' });
            const titleLine = info.createDiv({ cls: 'kt-backup-name' });
            if (isCurrentBook) {
                titleLine.createSpan({ text: s.backupCurrentBookBadge, cls: 'kt-wb-badge kt-wb-badge-anchor' });
            }
            titleLine.createSpan({ text: file.basename });
            const mtimeStr = new Date(file.stat.mtime).toLocaleString();
            info.createDiv({ cls: 'kt-backup-meta', text: `${mtimeStr} · ${(file.stat.size / 1024).toFixed(1)} KB` });
            const rowBtns = row.createDiv({ cls: 'kt-wb-toolbar-group' });
            if (isCurrentBook && this.targetFile) {
                const restoreBtn = rowBtns.createEl('button', { text: s.backupRestoreBtn, cls: 'kt-wb-mini-btn' });
                restoreBtn.onclick = async () => {
                    if (!this.targetFile)
                        return;
                    const snapContent = await this.app.vault.read(file);
                    await this.app.vault.modify(this.targetFile, snapContent);
                    new obsidian_1.Notice(s.backupRestoredNotice(this.targetFile.basename, file.basename));
                    await this.onChanged();
                    this.close();
                };
            }
            const openBtn = rowBtns.createEl('button', { text: s.backupViewBtn, cls: 'kt-wb-mini-btn' });
            openBtn.onclick = async () => {
                await this.app.workspace.getLeaf('tab').openFile(file);
                this.close();
            };
            const delBtn = rowBtns.createEl('button', { text: s.backupDeleteBtn, cls: 'kt-wb-mini-btn' });
            delBtn.onclick = async () => {
                await this.app.fileManager.trashFile(file);
                new obsidian_1.Notice(s.backupDeletedNotice(file.basename));
                await this.onChanged();
                this.render();
            };
        }
    }
    onClose() {
        this.contentEl.empty();
    }
}
/* ==========================================================================
   v2.0.0 Milestone B: Dual-Engine Image & Handwriting OCR (macOS Apple Vision
   + OpenAI-Compatible / Gemini Vision API) & Interactive OCR Review Modal
   ========================================================================== */
const IMAGE_FILE_REGEX = /\.(png|jpe?g|webp|heic|heif|bmp|tiff?)$/i;
const DEFAULT_OCR_PROMPT = '你是一个精准的读书笔记与手写稿 OCR 助手。请逐字识别图片中的文字（包括手写批注、页边空白笔记、书页摘抄或阅读器长截图）：\n' +
    '1. 严格保留原有的序号与前缀锚点（例如 #1、#2、Q1、L1、1. 等），不要擅自改写或合并。\n' +
    '2. 不同段落或不同条笔记之间用一个空行分隔。\n' +
    '3. 忽略无关的页眉、页码、手机状态栏等干扰信息。\n' +
    '4. 只输出识别后的纯文本，不要添加任何解释或 Markdown 代码块围栏。';
function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
        binary += String.fromCharCode.apply(null, Array.from(sub));
    }
    return btoa(binary);
}
function detectImageMimeType(fileName, fallbackType) {
    if (fallbackType && fallbackType.startsWith('image/'))
        return fallbackType;
    const lower = fileName.toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg'))
        return 'image/jpeg';
    if (lower.endsWith('.webp'))
        return 'image/webp';
    if (lower.endsWith('.heic') || lower.endsWith('.heif'))
        return 'image/heic';
    if (lower.endsWith('.bmp'))
        return 'image/bmp';
    if (lower.endsWith('.tif') || lower.endsWith('.tiff'))
        return 'image/tiff';
    return 'image/png';
}
function stripCodeFences(text) {
    const trimmed = text.trim();
    const fenced = trimmed.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/);
    return fenced ? fenced[1].trim() : trimmed;
}
const MACOS_VISION_JXA_SCRIPT = [
    "ObjC.import('Foundation');",
    "ObjC.import('AppKit');",
    "ObjC.import('Vision');",
    'function run(argv) {',
    '  if (!argv || argv.length === 0) { throw new Error("Missing image path"); }',
    '  const nsImg = $.NSImage.alloc.initWithContentsOfFile($(argv[0]));',
    '  if (!nsImg || nsImg.isNil()) { throw new Error("Unable to decode image"); }',
    '  const cgImg = nsImg.CGImageForProposedRectContextHints($(), $(), $());',
    '  if (!cgImg) { throw new Error("Unable to convert image to CGImage"); }',
    '  const runWithCpu = function(cpuOnly) {',
    '    const handler = $.VNImageRequestHandler.alloc.initWithCGImageOptions(cgImg, $.NSDictionary.dictionary);',
    '    const req = $.VNRecognizeTextRequest.alloc.init;',
    '    req.recognitionLevel = 0;',
    '    req.usesLanguageCorrection = true;',
    '    req.usesCPUOnly = cpuOnly;',
    "    req.recognitionLanguages = $(['zh-Hans', 'zh-Hant', 'en-US', 'ja-JP']);",
    '    const ok = handler.performRequestsError($([req]), $());',
    '    return { ok: ok, results: req.results };',
    '  };',
    '  let res = runWithCpu(false);',
    '  if (!res.ok) { res = runWithCpu(true); }',
    '  if (!res.ok || !res.results) { throw new Error("Apple Vision OCR failed"); }',
    '  const out = [];',
    '  let prevMinY = null;',
    '  let prevHeight = 0.02;',
    '  for (let i = 0; i < res.results.count; i++) {',
    '    const obs = res.results.objectAtIndex(i);',
    '    const cands = obs.topCandidates(1);',
    '    if (cands.count === 0) continue;',
    '    const str = ObjC.unwrap(cands.objectAtIndex(0).string).trim();',
    '    if (!str) continue;',
    '    const box = obs.boundingBox;',
    '    const minY = box.origin.y;',
    '    const maxY = box.origin.y + box.size.height;',
    '    const h = box.size.height;',
    '    if (prevMinY !== null) {',
    '      const gap = prevMinY - maxY;',
    '      if (gap > Math.max(prevHeight * 1.35, 0.025)) out.push("");',
    '    }',
    '    out.push(str);',
    '    prevMinY = minY;',
    '    prevHeight = Math.max(h, 0.015);',
    '  }',
    '  return out.join("\\n");',
    '}'
].join('\n');
const WINDOWS_WINRT_OCR_PS = [
    'param([string]$ImgPath)',
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    'Add-Type -AssemblyName System.Runtime.WindowsRuntime',
    '$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq "IAsyncOperation`1" })[0]',
    'function Await($WinRtTask, $ResultType) {',
    '  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)',
    '  $netTask = $asTask.Invoke($null, @($WinRtTask))',
    '  $netTask.Wait(-1) | Out-Null',
    '  $netTask.Result',
    '}',
    '[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime] | Out-Null',
    '[Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime] | Out-Null',
    '[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null',
    '$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ImgPath)) ([Windows.Storage.StorageFile])',
    '$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])',
    '$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])',
    '$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])',
    '$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()',
    '$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])',
    'foreach ($line in $result.Lines) { Write-Output $line.Text }'
].join('\n');
function mergeOcrLinesByNumbering(rawText) {
    const cleaned = rawText.replace(/\uFEFF/g, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!cleaned)
        return '';
    // Split mid-line circled numbers (①②③...) onto new lines so numbered items always start a fresh block
    const expanded = cleaned.replace(/([^\n\s])\s*([①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳])/g, '$1\n$2');
    const lines = expanded.split('\n');
    const isNumberStart = (s) => /^(?:\[?#\d+\]?(?:[\s:：.\-、]|$)|[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳]|(?:\(\d+\)|（\d+）|\d+[.、)）])\s*|[A-Za-z]{1,3}\d+(?:[\s:：.\-、]|$))/.test(s);
    const joinNatural = (prev, next) => {
        if (!prev)
            return next;
        const lastChar = prev[prev.length - 1];
        const firstChar = next[0];
        const bothAsciiWord = /[A-Za-z0-9.,;:!?)]/.test(lastChar) && /[A-Za-z0-9(]/.test(firstChar);
        return bothAsciiWord ? `${prev} ${next}` : `${prev}${next}`;
    };
    const blocks = [];
    let current = '';
    for (const rawLine of lines) {
        const t = rawLine.trim();
        if (!t) {
            if (current) {
                blocks.push(current);
                current = '';
            }
            continue;
        }
        if (isNumberStart(t)) {
            if (current)
                blocks.push(current);
            current = t;
        }
        else {
            current = joinNatural(current, t);
        }
    }
    if (current)
        blocks.push(current);
    return blocks.join('\n\n');
}
exports.mergeOcrLinesByNumbering = mergeOcrLinesByNumbering;
async function runLocalOsOcr(bytes, ext, s) {
    if (!obsidian_1.Platform.isDesktop) {
        throw new Error(s.ocrErrMobile);
    }
    const nodeRequire = window.require;
    if (!nodeRequire) {
        throw new Error(s.ocrErrNoLocalProc);
    }
    const fs = nodeRequire('fs');
    const os = nodeRequire('os');
    const path = nodeRequire('path');
    const childProcess = nodeRequire('child_process');
    const safeExt = ext.replace(/[^a-z0-9]/gi, '') || 'png';
    const tmpImg = path.join(os.tmpdir(), `kt-ocr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${safeExt}`);
    const cleanupPaths = [tmpImg];
    fs.writeFileSync(tmpImg, bytes);
    const execAsync = (bin, args) => new Promise((resolve, reject) => {
        childProcess.execFile(bin, args, { timeout: 45000, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
            if (err) {
                reject(new Error((stderr === null || stderr === void 0 ? void 0 : stderr.trim()) || err.message));
                return;
            }
            resolve(stdout.trim());
        });
    });
    try {
        const plat = os.platform();
        if (plat === 'darwin') {
            const tmpJxa = path.join(os.tmpdir(), `kt-vision-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.js`);
            cleanupPaths.push(tmpJxa);
            fs.writeFileSync(tmpJxa, new TextEncoder().encode(MACOS_VISION_JXA_SCRIPT));
            return await execAsync('/usr/bin/osascript', ['-l', 'JavaScript', tmpJxa, tmpImg]);
        }
        if (plat === 'win32') {
            const tmpPs = path.join(os.tmpdir(), `kt-winocr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.ps1`);
            cleanupPaths.push(tmpPs);
            fs.writeFileSync(tmpPs, new TextEncoder().encode(WINDOWS_WINRT_OCR_PS));
            return await execAsync('powershell.exe', [
                '-NoProfile',
                '-NonInteractive',
                '-ExecutionPolicy',
                'Bypass',
                '-File',
                tmpPs,
                tmpImg
            ]);
        }
        // Linux: try tesseract CLI (chi_sim+eng, then fallback to eng)
        try {
            return await execAsync('tesseract', [tmpImg, 'stdout', '-l', 'chi_sim+eng']);
        }
        catch (_a) {
            try {
                return await execAsync('tesseract', [tmpImg, 'stdout']);
            }
            catch (_b) {
                throw new Error(s.ocrErrLinuxTesseract);
            }
        }
    }
    finally {
        for (const p of cleanupPaths) {
            try {
                if (fs.existsSync(p))
                    fs.unlinkSync(p);
            }
            catch (_c) {
                // ignore cleanup error
            }
        }
    }
}
async function runOpenAiCompatibleOcr(base64, mimeType, settings) {
    var _a, _b, _c;
    const endpoint = settings.ocrApiEndpoint.trim() || 'https://api.openai.com/v1/chat/completions';
    const model = settings.ocrModel.trim() || 'gpt-4o-mini';
    const prompt = settings.ocrCustomPrompt.trim() || DEFAULT_OCR_PROMPT;
    const headers = { 'Content-Type': 'application/json' };
    if (settings.ocrApiKey.trim()) {
        headers['Authorization'] = `Bearer ${settings.ocrApiKey.trim()}`;
    }
    const resp = await (0, obsidian_1.requestUrl)({
        url: endpoint,
        method: 'POST',
        headers,
        body: JSON.stringify({
            model,
            messages: [
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: prompt },
                        { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } }
                    ]
                }
            ],
            temperature: 0.1
        })
    });
    const s = I18N_STUDIO[resolveLanguage(settings.language)];
    if (resp.status < 200 || resp.status >= 300) {
        throw new Error(s.ocrErrVisionHttp(resp.status, resp.text.slice(0, 200)));
    }
    const data = resp.json;
    const content = (_c = (_b = (_a = data === null || data === void 0 ? void 0 : data.choices) === null || _a === void 0 ? void 0 : _a[0]) === null || _b === void 0 ? void 0 : _b.message) === null || _c === void 0 ? void 0 : _c.content;
    if (!content)
        throw new Error(s.ocrErrVisionEmpty);
    return stripCodeFences(content);
}
async function runGeminiVisionOcr(base64, mimeType, settings) {
    var _a, _b, _c;
    const s = I18N_STUDIO[resolveLanguage(settings.language)];
    const apiKey = settings.ocrApiKey.trim();
    if (!apiKey) {
        throw new Error(s.ocrErrGeminiNoKey);
    }
    const model = settings.ocrModel.trim() || 'gemini-2.5-flash';
    const prompt = settings.ocrCustomPrompt.trim() || DEFAULT_OCR_PROMPT;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await (0, obsidian_1.requestUrl)({
        url,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [
                {
                    parts: [
                        { text: prompt },
                        { inline_data: { mime_type: mimeType, data: base64 } }
                    ]
                }
            ]
        })
    });
    if (resp.status < 200 || resp.status >= 300) {
        throw new Error(s.ocrErrGeminiHttp(resp.status, resp.text.slice(0, 200)));
    }
    const data = resp.json;
    const parts = ((_c = (_b = (_a = data === null || data === void 0 ? void 0 : data.candidates) === null || _a === void 0 ? void 0 : _a[0]) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c.parts) || [];
    const content = parts.map((p) => p.text || '').join('\n').trim();
    if (!content)
        throw new Error(s.ocrErrGeminiEmpty);
    return stripCodeFences(content);
}
async function runImageOcr(file, settings, overrideEngine) {
    const engine = overrideEngine || settings.ocrEngine || 'macos-vision';
    const buf = await file.arrayBuffer();
    if (engine === 'macos-vision') {
        const ext = (file.name.split('.').pop() || 'png').toLowerCase();
        return runLocalOsOcr(new Uint8Array(buf), ext, I18N_STUDIO[resolveLanguage(settings.language)]);
    }
    const base64 = arrayBufferToBase64(buf);
    const mimeType = detectImageMimeType(file.name, file.type);
    if (engine === 'gemini') {
        return runGeminiVisionOcr(base64, mimeType, settings);
    }
    return runOpenAiCompatibleOcr(base64, mimeType, settings);
}
const BOOK_COVER_THEMES = [
    { id: 'amber', label: '暖琥珀', bg: 'linear-gradient(135deg, #d97706 0%, #92400e 100%)' },
    { id: 'slate', label: '深青灰', bg: 'linear-gradient(135deg, #334155 0%, #0f172a 100%)' },
    { id: 'forest', label: '墨绿松', bg: 'linear-gradient(135deg, #047857 0%, #064e3b 100%)' },
    { id: 'burgundy', label: '酒红丝绒', bg: 'linear-gradient(135deg, #9f1239 0%, #4c0519 100%)' },
    { id: 'indigo', label: '午夜蓝', bg: 'linear-gradient(135deg, #4338ca 0%, #1e1b4b 100%)' },
    { id: 'terracotta', label: '陶土棕', bg: 'linear-gradient(135deg, #b45309 0%, #7c2d12 100%)' }
];
class BookCoverModal extends obsidian_1.Modal {
    constructor(app, s, bookTitle, currentMeta, onSave) {
        super(app);
        this.s = s;
        this.bookTitle = bookTitle;
        this.currentMeta = { ...currentMeta };
        this.onSave = onSave;
    }
    onOpen() {
        const { contentEl } = this;
        const s = this.s;
        contentEl.empty();
        const wrap = contentEl.createDiv({ cls: 'kt-ocr-modal' });
        wrap.createEl('h3', { text: s.coverModalTitle(this.bookTitle) });
        wrap.createEl('p', {
            cls: 'kt-modal-subtitle',
            text: s.coverModalDesc
        });
        const urlInput = wrap.createEl('input', {
            type: 'text',
            cls: 'kt-paste-book-title',
            value: this.currentMeta.coverUrl || '',
            attr: { placeholder: s.coverModalUrlPlaceholder }
        });
        let selectedTheme = this.currentMeta.coverTheme || BOOK_COVER_THEMES[0].id;
        const swatchRow = wrap.createDiv({ cls: 'kt-cover-swatches' });
        const renderSwatches = () => {
            swatchRow.empty();
            BOOK_COVER_THEMES.forEach((theme) => {
                const sw = swatchRow.createDiv({
                    cls: `kt-cover-swatch${selectedTheme === theme.id ? ' is-selected' : ''}`,
                    attr: { title: s.coverThemeLabels[theme.id] || theme.label }
                });
                sw.style.background = theme.bg;
                sw.onclick = () => {
                    selectedTheme = theme.id;
                    renderSwatches();
                };
            });
        };
        renderSwatches();
        const footer = wrap.createDiv({ cls: 'kt-backup-actions' });
        const cancelBtn = footer.createEl('button', { text: s.coverModalCancel, cls: 'kt-wb-btn' });
        cancelBtn.onclick = () => this.close();
        const saveBtn = footer.createEl('button', { text: s.coverModalSave, cls: 'kt-wb-btn kt-wb-btn-primary' });
        saveBtn.onclick = async () => {
            this.close();
            await this.onSave({
                ...this.currentMeta,
                coverUrl: urlInput.value.trim() || undefined,
                coverTheme: selectedTheme
            });
        };
    }
    onClose() {
        this.contentEl.empty();
    }
}
class OcrReviewModal extends obsidian_1.Modal {
    constructor(app, plugin, initialFiles, onAddExternalCards, onImportAsBook) {
        super(app);
        this.objectUrls = [];
        this.mergeByNumbering = true;
        this.isRunning = false;
        this.statusEl = null;
        this.textareaEl = null;
        this.thumbsEl = null;
        this.pasteHandler = null;
        this.plugin = plugin;
        this.files = [...initialFiles];
        this.selectedEngine = plugin.settings.ocrEngine || 'macos-vision';
        this.onAddExternalCards = onAddExternalCards;
        this.onImportAsBook = onImportAsBook;
    }
    onOpen() {
        const { contentEl } = this;
        const s = this.plugin.getStudioStrings();
        contentEl.empty();
        const wrap = contentEl.createDiv({ cls: 'kt-ocr-modal' });
        wrap.createEl('h3', { text: s.ocrModalTitle });
        wrap.createEl('p', {
            cls: 'kt-modal-subtitle',
            text: s.ocrModalDesc
        });
        const bar = wrap.createDiv({ cls: 'kt-ocr-bar' });
        const engineSelect = bar.createEl('select', { cls: 'dropdown kt-wb-select' });
        [
            { val: 'macos-vision', label: s.ocrModalEngineLocal },
            { val: 'openai-compatible', label: s.ocrModalEngineOpenai },
            { val: 'gemini', label: s.ocrEngineGeminiOpt }
        ].forEach((item) => {
            const opt = engineSelect.createEl('option', { value: item.val, text: item.label });
            if (this.selectedEngine === item.val)
                opt.selected = true;
        });
        engineSelect.onchange = () => {
            this.selectedEngine = engineSelect.value;
        };
        const addImgBtn = bar.createEl('button', { text: s.ocrModalAddImg, cls: 'kt-wb-btn' });
        const hiddenInput = bar.createEl('input', {
            type: 'file',
            cls: 'kt-file-input',
            attr: { accept: '.png,.jpg,.jpeg,.webp,.heic,.heif,.bmp,.tiff', multiple: 'multiple' }
        });
        addImgBtn.onclick = () => hiddenInput.click();
        hiddenInput.onchange = () => {
            if (hiddenInput.files && hiddenInput.files.length > 0) {
                this.files.push(...Array.from(hiddenInput.files));
                hiddenInput.value = '';
                this.renderThumbs();
                this.executeOcr();
            }
        };
        const rerunBtn = bar.createEl('button', { text: s.ocrModalRerun, cls: 'kt-wb-btn' });
        rerunBtn.onclick = () => this.executeOcr();
        const mergeLabel = bar.createEl('label', { cls: 'kt-wb-check' });
        const mergeCheck = mergeLabel.createEl('input', { type: 'checkbox' });
        mergeCheck.checked = this.mergeByNumbering;
        mergeCheck.onchange = () => {
            this.mergeByNumbering = mergeCheck.checked;
            if (this.mergeByNumbering && this.textareaEl && this.textareaEl.value.trim()) {
                this.textareaEl.value = mergeOcrLinesByNumbering(this.textareaEl.value);
            }
        };
        mergeLabel.createSpan({ text: s.ocrModalMergeLines });
        this.thumbsEl = wrap.createDiv({ cls: 'kt-ocr-thumbs' });
        this.thumbsEl.ondragover = (e) => {
            var _a;
            e.preventDefault();
            (_a = this.thumbsEl) === null || _a === void 0 ? void 0 : _a.addClass('is-dragover');
        };
        this.thumbsEl.ondragleave = () => { var _a; return (_a = this.thumbsEl) === null || _a === void 0 ? void 0 : _a.removeClass('is-dragover'); };
        this.thumbsEl.ondrop = (e) => {
            var _a, _b, _c;
            e.preventDefault();
            (_a = this.thumbsEl) === null || _a === void 0 ? void 0 : _a.removeClass('is-dragover');
            if ((_c = (_b = e.dataTransfer) === null || _b === void 0 ? void 0 : _b.files) === null || _c === void 0 ? void 0 : _c.length) {
                const imgs = Array.from(e.dataTransfer.files).filter((f) => IMAGE_FILE_REGEX.test(f.name) || f.type.startsWith('image/'));
                if (imgs.length > 0) {
                    this.files.push(...imgs);
                    this.renderThumbs();
                    this.executeOcr();
                }
            }
        };
        this.renderThumbs();
        this.statusEl = wrap.createDiv({ cls: 'kt-ocr-status' });
        this.textareaEl = wrap.createEl('textarea', {
            cls: 'kt-paste-book-textarea kt-ocr-textarea',
            attr: { placeholder: s.ocrModalTextareaPlaceholder }
        });
        const footer = wrap.createDiv({ cls: 'kt-backup-actions' });
        const clearTextBtn = footer.createEl('button', { text: s.ocrModalClearText, cls: 'kt-wb-btn' });
        clearTextBtn.onclick = () => {
            var _a;
            if (this.textareaEl)
                this.textareaEl.value = '';
            (_a = this.statusEl) === null || _a === void 0 ? void 0 : _a.setText(s.ocrModalClearedStatus);
        };
        const cancelBtn = footer.createEl('button', { text: s.ocrModalCancel, cls: 'kt-wb-btn' });
        cancelBtn.onclick = () => this.close();
        const asCardsBtn = footer.createEl('button', {
            text: s.ocrModalParseBtn,
            cls: 'kt-wb-btn kt-wb-btn-primary'
        });
        asCardsBtn.onclick = () => {
            var _a;
            const text = ((_a = this.textareaEl) === null || _a === void 0 ? void 0 : _a.value.trim()) || '';
            if (!text) {
                new obsidian_1.Notice(s.ocrModalNoTextNotice);
                return;
            }
            const engineLabel = this.selectedEngine === 'macos-vision'
                ? s.ocrSourceLocal
                : this.selectedEngine === 'gemini'
                    ? s.ocrSourceGemini
                    : s.ocrSourceAi;
            this.close();
            this.onAddExternalCards(text, engineLabel);
        };
        // Listen to Cmd+V / Ctrl+V image paste while modal is open
        this.pasteHandler = (e) => {
            var _a;
            const items = (_a = e.clipboardData) === null || _a === void 0 ? void 0 : _a.items;
            if (!items)
                return;
            const pasted = [];
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.startsWith('image/')) {
                    const f = items[i].getAsFile();
                    if (f)
                        pasted.push(f);
                }
            }
            if (pasted.length > 0) {
                e.preventDefault();
                this.files.push(...pasted);
                this.renderThumbs();
                this.executeOcr();
            }
        };
        document.addEventListener('paste', this.pasteHandler);
        if (this.files.length > 0) {
            this.executeOcr();
        }
        else if (this.statusEl) {
            this.statusEl.setText(s.ocrStatusHint);
        }
    }
    renderThumbs() {
        if (!this.thumbsEl)
            return;
        this.revokeObjectUrls();
        this.thumbsEl.empty();
        if (this.files.length === 0) {
            this.thumbsEl.createDiv({
                cls: 'kt-ocr-thumbs-empty',
                text: this.plugin.getStudioStrings().ocrDropHint
            });
            return;
        }
        this.files.forEach((file, idx) => {
            const item = this.thumbsEl.createDiv({ cls: 'kt-ocr-thumb-item' });
            const url = URL.createObjectURL(file);
            this.objectUrls.push(url);
            item.createEl('img', { attr: { src: url, alt: file.name } });
            item.createSpan({ cls: 'kt-ocr-thumb-name', text: file.name });
            const rm = item.createEl('button', { text: '×', cls: 'kt-ocr-thumb-rm' });
            rm.onclick = () => {
                this.files.splice(idx, 1);
                this.renderThumbs();
            };
        });
    }
    async executeOcr() {
        var _a, _b, _c;
        const s = this.plugin.getStudioStrings();
        if (this.isRunning)
            return;
        if (this.files.length === 0) {
            new obsidian_1.Notice(s.ocrAddImgFirstNotice);
            return;
        }
        this.isRunning = true;
        const results = [];
        try {
            for (let i = 0; i < this.files.length; i++) {
                const file = this.files[i];
                (_a = this.statusEl) === null || _a === void 0 ? void 0 : _a.setText(s.ocrRunningStatus(i + 1, this.files.length, file.name));
                const raw = await runImageOcr(file, this.plugin.settings, this.selectedEngine);
                const processed = this.mergeByNumbering ? mergeOcrLinesByNumbering(raw) : raw;
                if (processed)
                    results.push(processed);
            }
            if (this.textareaEl) {
                this.textareaEl.value = results.join('\n\n');
            }
            (_b = this.statusEl) === null || _b === void 0 ? void 0 : _b.setText(results.length > 0
                ? s.ocrDoneStatus(this.files.length)
                : s.ocrEmptyResultStatus);
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            (_c = this.statusEl) === null || _c === void 0 ? void 0 : _c.setText(s.ocrFailedStatus(msg));
            console.error('[Kindle Transformation OCR]', err);
        }
        finally {
            this.isRunning = false;
        }
    }
    revokeObjectUrls() {
        this.objectUrls.forEach((u) => URL.revokeObjectURL(u));
        this.objectUrls = [];
    }
    onClose() {
        if (this.pasteHandler) {
            document.removeEventListener('paste', this.pasteHandler);
            this.pasteHandler = null;
        }
        this.revokeObjectUrls();
        this.contentEl.empty();
    }
}
class ExternalNoteWorkbenchView extends obsidian_1.ItemView {
    constructor(leaf, plugin) {
        super(leaf);
        this.targetFile = null;
        this.highlights = [];
        this.cards = [];
        this.strategy = 'smart-auto';
        this.backupBeforeWrite = true;
        this.filterMode = 'all';
        this.draggedCardId = null;
        this.editingCardId = null;
        this.showExistingNotes = false;
        this.expandedExistingHlIds = new Set();
        this.collapsedExistingHlIds = new Set();
        this.activeTab = 'workbench';
        this.shelfLayout = 'grid';
        this.shelfQuery = '';
        this.shelfBooks = [];
        this.shelfLoaded = false;
        this.plugin = plugin;
    }
    getViewType() {
        return exports.VIEW_TYPE_EXTERNAL_WORKBENCH;
    }
    getDisplayText() {
        return 'BookNote Studio';
    }
    getIcon() {
        return 'book';
    }
    async onOpen() {
        this.backupBeforeWrite = this.plugin.settings.backupBeforeModify;
        this.registerDomEvent(document, 'paste', (e) => {
            var _a;
            if (this.app.workspace.getActiveViewOfType(ExternalNoteWorkbenchView) !== this)
                return;
            if (document.querySelector('.modal-container'))
                return;
            const target = e.target;
            if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable))
                return;
            const items = (_a = e.clipboardData) === null || _a === void 0 ? void 0 : _a.items;
            if (!items)
                return;
            const pastedImages = [];
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.startsWith('image/')) {
                    const f = items[i].getAsFile();
                    if (f)
                        pastedImages.push(f);
                }
            }
            if (pastedImages.length > 0) {
                e.preventDefault();
                this.openOcrModal(pastedImages);
            }
        });
        this.resetWorkbenchState();
        this.render();
    }
    resetWorkbenchState() {
        this.targetFile = null;
        this.highlights = [];
        this.cards = [];
        this.draggedCardId = null;
        this.editingCardId = null;
        this.showExistingNotes = false;
        this.expandedExistingHlIds.clear();
        this.collapsedExistingHlIds.clear();
        this.filterMode = 'all';
        this.activeTab = 'workbench';
        this.shelfQuery = '';
        this.shelfBooks = [];
        this.shelfLoaded = false;
    }
    async onClose() {
        this.resetWorkbenchState();
        this.contentEl.empty();
    }
    async loadTargetFile(file) {
        this.targetFile = file;
        this.expandedExistingHlIds.clear();
        this.collapsedExistingHlIds.clear();
        const content = await this.app.vault.read(file);
        this.highlights = parseTargetMarkdownHighlights(content, this.plugin.settings.reviewHeading);
        if (this.cards.length > 0 && this.highlights.length > 0) {
            autoMatchExternalNotes(this.cards, this.highlights, this.plugin);
        }
    }
    openBookSearchModal() {
        new BookNoteSuggestModal(this.app, this.plugin.getStudioStrings(), this.plugin.getEffectiveFolderPath(), async (chosen) => {
            await this.loadTargetFile(chosen);
            this.render();
        }).open();
    }
    openBookImportModal() {
        new BookImportModal(this.app, this.plugin.getStudioStrings(), async (files) => {
            await this.ingestBookFiles(files);
        }, async (title, content) => {
            const fileName = `${title || 'Pasted Book Highlights'}.txt`;
            const target = await this.plugin.importReadingFiles([{ content, name: fileName }], false);
            if (target) {
                await this.loadTargetFile(target);
                this.render();
            }
        }).open();
    }
    openBackupManager() {
        new BackupManagerModal(this.app, this.plugin, this.targetFile, async () => {
            if (this.targetFile) {
                await this.loadTargetFile(this.targetFile);
            }
            this.render();
        }).open();
    }
    async ingestBookFiles(fileList) {
        const accepted = Array.from(fileList).filter((f) => /\.(html?|txt|md|annotation|json|mrexpt)$/i.test(f.name));
        if (accepted.length === 0) {
            new obsidian_1.Notice(this.plugin.getStudioStrings().noticeInvalidReaderFile);
            return;
        }
        try {
            const loaded = await Promise.all(accepted.map(async (file) => ({
                content: await readFileWithEncodingFallback(file),
                name: file.name
            })));
            const target = await this.plugin.importReadingFiles(loaded, false);
            if (target) {
                await this.loadTargetFile(target);
                this.render();
            }
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            new obsidian_1.Notice(this.plugin.getStudioStrings().noticeImportFailed(msg));
            console.error('[Kindle Transformation Workbench]', err);
        }
    }
    addParsedExternalCards(parsed) {
        if (parsed.length === 0)
            return;
        const s = this.plugin.getStudioStrings();
        const noteIcon = this.plugin.settings.noteIcon.trim() || '✍️';
        const existingHashes = new Set();
        const existingNorms = new Set();
        for (const hl of this.highlights) {
            for (const h of hl.existingExtHashes)
                existingHashes.add(h.toLowerCase());
            for (const norm of collectHighlightNormalizedNotes(hl, noteIcon))
                existingNorms.add(norm);
        }
        for (const c of this.cards) {
            existingHashes.add(c.hash.toLowerCase());
            const norm = normalizeNoteForDedup(c.body, noteIcon);
            if (norm)
                existingNorms.add(norm);
        }
        const freshCards = [];
        let skippedCount = 0;
        for (const card of parsed) {
            const norm = normalizeNoteForDedup(card.body, noteIcon);
            if (existingHashes.has(card.hash.toLowerCase()) || (norm && existingNorms.has(norm))) {
                skippedCount++;
                continue;
            }
            existingHashes.add(card.hash.toLowerCase());
            if (norm)
                existingNorms.add(norm);
            freshCards.push(card);
        }
        if (freshCards.length === 0) {
            new obsidian_1.Notice(s.noticeAllExtAlreadyAdded(parsed.length), 6000);
            return;
        }
        this.cards.push(...freshCards);
        if (this.highlights.length > 0) {
            autoMatchExternalNotes(freshCards, this.highlights, this.plugin);
        }
        const matchedIndices = Array.from(new Set(freshCards
            .map((c) => {
            if (!c.matchedHighlightId)
                return null;
            const hl = this.highlights.find((h) => h.id === c.matchedHighlightId);
            return hl ? hl.virtualIndex : null;
        })
            .filter((n) => n !== null))).sort((a, b) => a - b);
        const unmatchedCount = freshCards.filter((c) => !c.matchedHighlightId).length;
        const lang = resolveLanguage(this.plugin.settings.language);
        const sep = lang === 'zh' || lang === 'ja' ? '、' : ', ';
        const targetsText = matchedIndices.map((n) => `#${n}`).join(sep);
        if (skippedCount > 0) {
            if (matchedIndices.length > 0) {
                new obsidian_1.Notice(s.noticeIncrementalMatched(freshCards.length, skippedCount, targetsText, unmatchedCount), 7000);
            }
            else {
                new obsidian_1.Notice(s.noticeIncrementalUnmatched(freshCards.length, skippedCount), 6000);
            }
        }
        else {
            if (matchedIndices.length > 0) {
                new obsidian_1.Notice(s.noticeAllNewMatched(freshCards.length, targetsText, unmatchedCount), 6000);
            }
            else {
                new obsidian_1.Notice(s.noticeAllNewUnmatched(freshCards.length), 5000);
            }
        }
        this.render();
    }
    openOcrModal(files = []) {
        new OcrReviewModal(this.app, this.plugin, files, (text, sourceLabel) => {
            const parsed = parseExternalNotesToIR(text, sourceLabel, this.plugin);
            this.addParsedExternalCards(parsed);
        }, async (title, text) => {
            const target = await this.plugin.importReadingFiles([{ content: text, name: `${title}.txt` }], false);
            if (target) {
                await this.loadTargetFile(target);
                this.render();
            }
        }).open();
    }
    async ingestExternalNoteFiles(fileList) {
        const parsedBatch = [];
        const imageFiles = [];
        for (const file of Array.from(fileList)) {
            try {
                const lower = file.name.toLowerCase();
                if (IMAGE_FILE_REGEX.test(lower) || file.type.startsWith('image/')) {
                    imageFiles.push(file);
                }
                else if (lower.endsWith('.docx')) {
                    const buf = await file.arrayBuffer();
                    const { text, paragraphColors } = await extractDocxTextWithColors(buf);
                    parsedBatch.push(...parseExternalNotesToIR(text, 'Word (.docx)', this.plugin, paragraphColors));
                }
                else if (lower.endsWith('.md') || lower.endsWith('.txt')) {
                    const text = await readFileWithEncodingFallback(file);
                    const srcLabel = lower.endsWith('.md') ? 'Markdown (.md)' : 'Plain Text (.txt)';
                    parsedBatch.push(...parseExternalNotesToIR(text, srcLabel, this.plugin));
                }
                else {
                    new obsidian_1.Notice(this.plugin.getStudioStrings().noticeUnsupportedExtFile(file.name));
                }
            }
            catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                new obsidian_1.Notice(this.plugin.getStudioStrings().noticeParseFailed(file.name, msg));
                console.error('[Kindle Transformation Workbench]', err);
            }
        }
        if (parsedBatch.length > 0) {
            this.addParsedExternalCards(parsedBatch);
        }
        if (imageFiles.length > 0) {
            this.openOcrModal(imageFiles);
        }
    }
    async refreshBookshelf() {
        const effectiveDir = this.plugin.getEffectiveFolderPath();
        const configuredDir = effectiveDir ? (0, obsidian_1.normalizePath)(effectiveDir).replace(/\/+$/, '') : '';
        const folderPrefix = configuredDir ? `${configuredDir}/` : '';
        const rootFolder = configuredDir
            ? this.app.vault.getAbstractFileByPath(configuredDir)
            : this.app.vault.getRoot();
        const mdFiles = (rootFolder instanceof obsidian_1.TFolder ? collectMarkdownFilesInFolder(rootFolder, true) : []).sort((a, b) => b.stat.mtime - a.stat.mtime);
        const found = [];
        for (const file of mdFiles) {
            const content = await this.app.vault.cachedRead(file);
            const hls = parseTargetMarkdownHighlights(content, this.plugin.settings.reviewHeading);
            if (folderPrefix || (hls.length > 0 && /<!--\s*kt-(?:hl|ext|sync)/i.test(content))) {
                const extMatches = content.match(/<!--\s*kt-ext:/g);
                found.push({
                    file,
                    highlightCount: hls.length,
                    extNoteCount: extMatches ? extMatches.length : 0,
                    updatedAt: file.stat.mtime
                });
            }
        }
        this.shelfBooks = found;
        this.shelfLoaded = true;
    }
    renderBookshelf(root) {
        const s = this.plugin.getStudioStrings();
        const shelfRoot = root.createDiv({ cls: 'kt-shelf-root', attr: { 'data-scroll-key': 'shelf' } });
        const bar = shelfRoot.createDiv({ cls: 'kt-shelf-bar' });
        const leftBar = bar.createDiv({ cls: 'kt-wb-toolbar-group' });
        const effectiveFolder = this.plugin.getEffectiveFolderPath();
        const folderBadgeText = effectiveFolder
            ? s.bookshelfFolderLabel(effectiveFolder)
            : s.bookshelfFolderUnset;
        leftBar.createSpan({ text: folderBadgeText, cls: 'kt-wb-badge' });
        const searchInput = leftBar.createEl('input', {
            type: 'text',
            cls: 'kt-shelf-search',
            value: this.shelfQuery,
            attr: { placeholder: s.bookshelfSearchPlaceholder }
        });
        searchInput.oninput = () => {
            this.shelfQuery = searchInput.value;
            this.render();
        };
        const rightBar = bar.createDiv({ cls: 'kt-wb-toolbar-group' });
        const layoutGroup = rightBar.createDiv({ cls: 'kt-wb-tab-group' });
        [
            { id: 'grid', label: s.bookshelfViewGrid },
            { id: 'kanban', label: s.bookshelfViewKanban }
        ].forEach((m) => {
            const btn = layoutGroup.createEl('button', {
                text: m.label,
                cls: `kt-wb-tab-btn${this.shelfLayout === m.id ? ' is-active' : ''}`
            });
            btn.onclick = () => {
                this.shelfLayout = m.id;
                this.render();
            };
        });
        const refreshBtn = rightBar.createEl('button', { text: s.bookshelfRefreshBtn, cls: 'kt-wb-btn' });
        refreshBtn.onclick = async () => {
            await this.refreshBookshelf();
            this.render();
        };
        if (!this.shelfLoaded) {
            shelfRoot.createDiv({ cls: 'kt-wb-empty', text: s.bookshelfScanning });
            void this.refreshBookshelf().then(() => this.render());
            return;
        }
        const q = this.shelfQuery.trim().toLowerCase();
        const filtered = this.shelfBooks.filter((b) => !q || b.file.basename.toLowerCase().includes(q) || b.file.path.toLowerCase().includes(q));
        if (filtered.length === 0) {
            shelfRoot.createDiv({
                cls: 'kt-wb-empty',
                text: s.bookshelfEmpty
            });
            return;
        }
        const getBookMeta = (filePath) => this.plugin.settings.bookShelfMeta[filePath] || {};
        const getThemeBg = (filePath, themeId) => {
            const found = BOOK_COVER_THEMES.find((t) => t.id === themeId);
            if (found)
                return found.bg;
            let hash = 0;
            for (let i = 0; i < filePath.length; i++)
                hash = (hash * 31 + filePath.charCodeAt(i)) >>> 0;
            return BOOK_COVER_THEMES[hash % BOOK_COVER_THEMES.length].bg;
        };
        const renderBookCard = (parent, item) => {
            const meta = getBookMeta(item.file.path);
            const status = meta.status || 'reading';
            const card = parent.createDiv({ cls: 'kt-book-card' });
            const cover = card.createDiv({ cls: 'kt-book-cover' });
            if (meta.coverUrl) {
                cover.style.backgroundImage = `url("${meta.coverUrl.replace(/"/g, '')}")`;
            }
            else {
                cover.style.background = getThemeBg(item.file.path, meta.coverTheme);
            }
            cover.createDiv({ cls: 'kt-book-cover-title', text: item.file.basename });
            cover.onclick = async () => {
                await this.loadTargetFile(item.file);
                this.activeTab = 'workbench';
                this.render();
            };
            const body = card.createDiv({ cls: 'kt-book-card-body' });
            const stats = body.createDiv({ cls: 'kt-book-card-stats' });
            stats.createSpan({ text: s.bookshelfHighlightsCount(item.highlightCount) });
            stats.createSpan({ text: s.bookshelfExtNotesCount(item.extNoteCount) });
            const actions = body.createDiv({ cls: 'kt-book-card-actions' });
            const statusSelect = actions.createEl('select', { cls: 'dropdown kt-wb-mini-select' });
            [
                { val: 'reading', label: s.statusReading },
                { val: 'reviewing', label: s.statusReviewing },
                { val: 'done', label: s.statusDone }
            ].forEach((s) => {
                const opt = statusSelect.createEl('option', { value: s.val, text: s.label });
                if (status === s.val)
                    opt.selected = true;
            });
            statusSelect.onchange = async () => {
                this.plugin.settings.bookShelfMeta[item.file.path] = {
                    ...meta,
                    status: statusSelect.value
                };
                await this.plugin.saveSettings();
                this.render();
            };
            const coverBtn = actions.createEl('button', { text: '🎨', cls: 'kt-wb-mini-btn', attr: { title: s.customCoverTooltip } });
            coverBtn.onclick = () => {
                new BookCoverModal(this.app, s, item.file.basename, meta, async (newMeta) => {
                    this.plugin.settings.bookShelfMeta[item.file.path] = newMeta;
                    await this.plugin.saveSettings();
                    this.render();
                }).open();
            };
        };
        if (this.shelfLayout === 'grid') {
            const grid = shelfRoot.createDiv({ cls: 'kt-shelf-grid' });
            filtered.forEach((b) => renderBookCard(grid, b));
        }
        else {
            const board = shelfRoot.createDiv({ cls: 'kt-shelf-kanban' });
            const cols = [
                { status: 'reading', label: s.statusReading },
                { status: 'reviewing', label: s.statusReviewing },
                { status: 'done', label: s.statusDone }
            ];
            cols.forEach((col) => {
                const colBooks = filtered.filter((b) => (getBookMeta(b.file.path).status || 'reading') === col.status);
                const colEl = board.createDiv({ cls: 'kt-kanban-col' });
                const head = colEl.createDiv({ cls: 'kt-kanban-col-title' });
                head.createSpan({ text: col.label });
                head.createSpan({ text: `${colBooks.length}`, cls: 'kt-wb-badge' });
                colBooks.forEach((b) => renderBookCard(colEl, b));
            });
        }
    }
    captureScrollPositions() {
        const saved = { __root__: this.contentEl.scrollTop };
        this.contentEl.querySelectorAll('[data-scroll-key]').forEach((el) => {
            const key = el.dataset.scrollKey;
            if (key)
                saved[key] = el.scrollTop;
        });
        return saved;
    }
    restoreScrollPositions(saved) {
        const apply = () => {
            if (typeof saved.__root__ === 'number')
                this.contentEl.scrollTop = saved.__root__;
            this.contentEl.querySelectorAll('[data-scroll-key]').forEach((el) => {
                const key = el.dataset.scrollKey;
                if (key && typeof saved[key] === 'number') {
                    el.scrollTop = saved[key];
                }
            });
        };
        apply();
        window.requestAnimationFrame(apply);
    }
    renderAttachedCardPreviewContent(previewHost, card, mode) {
        const s = this.plugin.getStudioStrings();
        const noteIcon = this.plugin.settings.noteIcon.trim() || '✍️';
        const structure = analyzeNoteStructure(card.body);
        previewHost.empty();
        if (mode !== 'inline') {
            const previewBox = previewHost.createDiv({ cls: 'kt-wb-callout-preview' });
            const titleRow = previewBox.createDiv({ cls: 'kt-wb-callout-title-row' });
            titleRow.createSpan({ text: noteIcon });
            const defaultTitle = resolveDefaultCollapsibleTitle(structure, s.defaultNoteTitle);
            const titleInput = titleRow.createEl('input', {
                type: 'text',
                cls: 'kt-wb-title-input',
                value: card.customTitle || '',
                attr: { placeholder: s.customTitlePlaceholder(defaultTitle) }
            });
            titleInput.oninput = () => {
                card.customTitle = titleInput.value;
            };
            titleRow.createSpan({ text: mode === 'expanded' ? '▾' : '▸' });
            const bodyBox = previewBox.createDiv({ cls: 'kt-wb-callout-body' });
            const useHierarchyChildren = !(card.customTitle || '').trim() && structure.hasHierarchy;
            if (useHierarchyChildren && structure.childLines.length > 0) {
                const ul = bodyBox.createEl('ul', { cls: 'kt-wb-preview-sublist' });
                for (const line of structure.childLines) {
                    ul.createEl('li', { text: line.replace(/^[-*•·]\s+/, '') });
                }
            }
            else {
                bodyBox.createDiv({ text: card.body, cls: 'kt-wb-card-text' });
            }
        }
        else {
            const inlineBox = previewHost.createDiv({ cls: 'kt-wb-preview-inline' });
            if (structure.hasHierarchy) {
                const leadDiv = inlineBox.createDiv();
                leadDiv.createSpan({ text: `${noteIcon} ${structure.leadLine}`, cls: 'kt-wb-preview-hl-pill' });
                const ul = inlineBox.createEl('ul', { cls: 'kt-wb-preview-sublist' });
                for (const line of structure.childLines) {
                    ul.createEl('li', { text: line.replace(/^[-*•·]\s+/, '') });
                }
            }
            else {
                inlineBox.createSpan({ text: `${noteIcon} ${card.body}`, cls: 'kt-wb-preview-hl-pill' });
            }
        }
    }
    render() {
        var _a;
        const savedScroll = this.captureScrollPositions();
        const s = this.plugin.getStudioStrings();
        const container = this.contentEl;
        container.empty();
        const root = container.createDiv({ cls: 'kt-wb-root' });
        // 1. Streamlined Top Toolbar
        const toolbar = root.createDiv({ cls: 'kt-wb-toolbar' });
        const leftGroup = toolbar.createDiv({ cls: 'kt-wb-toolbar-group' });
        const modeTabs = leftGroup.createDiv({ cls: 'kt-wb-tab-group' });
        [
            { id: 'workbench', label: s.tabStudio },
            { id: 'bookshelf', label: s.tabBookshelf }
        ].forEach((tab) => {
            const btn = modeTabs.createEl('button', {
                text: tab.label,
                cls: `kt-wb-tab-btn${this.activeTab === tab.id ? ' is-active' : ''}`
            });
            btn.onclick = () => {
                this.activeTab = tab.id;
                if (this.activeTab === 'bookshelf') {
                    this.shelfLoaded = false;
                }
                this.render();
            };
        });
        if (this.activeTab === 'workbench') {
            const bookPickerBtn = leftGroup.createEl('button', {
                text: this.targetFile ? `📖 ${this.targetFile.basename} ▾` : s.selectBookBtn,
                cls: 'kt-wb-btn kt-wb-book-btn'
            });
            bookPickerBtn.onclick = () => this.openBookSearchModal();
        }
        const importBookBtn = leftGroup.createEl('button', {
            text: s.importHighlightsBtn,
            cls: 'kt-wb-btn'
        });
        importBookBtn.onclick = () => this.openBookImportModal();
        if (this.activeTab === 'bookshelf') {
            this.renderBookshelf(root);
            this.restoreScrollPositions(savedScroll);
            return;
        }
        const rightGroup = toolbar.createDiv({ cls: 'kt-wb-toolbar-group' });
        const strategySelect = rightGroup.createEl('select', { cls: 'dropdown kt-wb-select' });
        [
            { val: 'smart-auto', label: s.strategySmart },
            { val: 'always-inline', label: s.strategyInline },
            { val: 'always-collapsible', label: s.strategyCollapsible },
            { val: 'always-expanded', label: s.strategyExpanded }
        ].forEach((item) => {
            const opt = strategySelect.createEl('option', { value: item.val, text: item.label });
            if (this.strategy === item.val)
                opt.selected = true;
        });
        strategySelect.onchange = () => {
            this.strategy = strategySelect.value;
            this.cards.forEach((c) => {
                c.renderMode = 'auto';
            });
            this.render();
        };
        const autoMatchBtn = rightGroup.createEl('button', { text: s.autoMatchBtn, cls: 'kt-wb-btn' });
        autoMatchBtn.onclick = () => {
            if (this.highlights.length === 0) {
                new obsidian_1.Notice(s.noticeSelectBookFirst);
                return;
            }
            if (this.cards.length === 0) {
                new obsidian_1.Notice(s.noticeAddExtNotesFirst);
                return;
            }
            const n = autoMatchExternalNotes(this.cards, this.highlights, this.plugin);
            new obsidian_1.Notice(s.noticeAutoMatchDone(n));
            this.render();
        };
        const matchedTotal = this.cards.filter((c) => Boolean(c.matchedHighlightId)).length;
        const commitBtn = rightGroup.createEl('button', {
            text: s.writeNotesBtn(matchedTotal),
            cls: 'kt-wb-btn kt-wb-btn-primary'
        });
        commitBtn.onclick = async () => {
            if (!this.targetFile) {
                new obsidian_1.Notice(s.noticeSelectTargetBook);
                return;
            }
            if (matchedTotal === 0) {
                new obsidian_1.Notice(s.noticeNoMatchedNotes);
                return;
            }
            const originalContent = await this.app.vault.read(this.targetFile);
            const freshHighlights = parseTargetMarkdownHighlights(originalContent, this.plugin.settings.reviewHeading);
            const result = applyExternalNotesToMarkdown(originalContent, freshHighlights, this.cards, this.strategy, this.plugin);
            if (result.insertedCount === 0 && result.upgradedCount === 0) {
                new obsidian_1.Notice(result.skippedDuplicates > 0
                    ? s.noticeSkippedDuplicates(result.skippedDuplicates)
                    : s.noticeNothingToWrite);
                return;
            }
            const backupPath = this.backupBeforeWrite
                ? await this.plugin.createBackupCopy(this.targetFile, originalContent, true)
                : null;
            await this.app.vault.modify(this.targetFile, result.updatedContent);
            new obsidian_1.Notice(s.noticeWriteSuccess(result.insertedCount, result.upgradedCount, backupPath));
            await this.loadTargetFile(this.targetFile);
            this.cards = this.cards.filter((c) => !c.matchedHighlightId);
            this.render();
        };
        const backupToggleLabel = rightGroup.createEl('label', { cls: 'kt-wb-check' });
        const backupCheckbox = backupToggleLabel.createEl('input', { type: 'checkbox' });
        backupCheckbox.checked = this.backupBeforeWrite;
        backupCheckbox.onchange = () => {
            this.backupBeforeWrite = backupCheckbox.checked;
        };
        backupToggleLabel.createSpan({ text: s.backupBeforeWrite });
        const backupCount = this.targetFile
            ? this.plugin.getBackupFiles(this.targetFile).length
            : this.plugin.getBackupFiles().length;
        const backupMgrBtn = rightGroup.createEl('button', {
            text: s.backupsBtn(backupCount),
            cls: 'kt-wb-btn'
        });
        backupMgrBtn.onclick = () => this.openBackupManager();
        // 2. Main Split Workspace
        const split = root.createDiv({ cls: 'kt-wb-split' });
        const isOsFileDrag = (e) => { var _a; return !this.draggedCardId && Boolean(((_a = e.dataTransfer) === null || _a === void 0 ? void 0 : _a.types) && Array.from(e.dataTransfer.types).includes('Files')); };
        // Left Pane: External Notes Inbox
        const leftPane = split.createDiv({ cls: 'kt-wb-pane kt-wb-pane-left' });
        leftPane.ondragover = (e) => {
            if (!isOsFileDrag(e))
                return;
            e.preventDefault();
            leftPane.addClass('is-file-dragover');
        };
        leftPane.ondragleave = (e) => {
            if (!leftPane.contains(e.relatedTarget)) {
                leftPane.removeClass('is-file-dragover');
            }
        };
        leftPane.ondrop = (e) => {
            var _a;
            if (!isOsFileDrag(e))
                return;
            e.preventDefault();
            leftPane.removeClass('is-file-dragover');
            if (((_a = e.dataTransfer) === null || _a === void 0 ? void 0 : _a.files) && e.dataTransfer.files.length > 0) {
                this.ingestExternalNoteFiles(e.dataTransfer.files);
            }
        };
        const leftHeader = leftPane.createDiv({ cls: 'kt-wb-pane-header' });
        leftHeader.createSpan({ text: s.extNotesTitle(this.cards.length) });
        const leftHeaderActions = leftHeader.createDiv({ cls: 'kt-wb-header-actions' });
        const ocrBtn = leftHeaderActions.createEl('button', { text: s.ocrBtn, cls: 'kt-wb-mini-btn' });
        ocrBtn.onclick = () => this.openOcrModal([]);
        if (this.cards.length > 0) {
            const clearBtn = leftHeaderActions.createEl('button', { text: s.clearBtn, cls: 'kt-wb-mini-btn' });
            clearBtn.onclick = () => {
                this.cards = [];
                this.render();
            };
        }
        const intake = leftPane.createDiv({ cls: 'kt-wb-intake' });
        const dropzone = intake.createEl('label', { cls: 'kt-wb-dropzone' });
        dropzone.setText(s.extDropzoneText);
        const fileInput = dropzone.createEl('input', {
            type: 'file',
            cls: 'kt-file-input',
            attr: { accept: '.docx,.md,.txt,.png,.jpg,.jpeg,.webp,.heic,.heif', multiple: 'multiple' }
        });
        fileInput.onchange = () => {
            if (fileInput.files && fileInput.files.length > 0) {
                this.ingestExternalNoteFiles(fileInput.files);
                fileInput.value = '';
            }
        };
        dropzone.ondragover = (e) => {
            e.preventDefault();
            dropzone.addClass('is-dragover');
        };
        dropzone.ondragleave = () => dropzone.removeClass('is-dragover');
        dropzone.ondrop = (e) => {
            var _a;
            e.preventDefault();
            e.stopPropagation();
            dropzone.removeClass('is-dragover');
            leftPane.removeClass('is-file-dragover');
            if ((_a = e.dataTransfer) === null || _a === void 0 ? void 0 : _a.files.length) {
                this.ingestExternalNoteFiles(e.dataTransfer.files);
            }
        };
        const pasteDetails = intake.createEl('details', { cls: 'kt-wb-paste-details' });
        pasteDetails.createEl('summary', { text: s.pasteSummary });
        const pasteRow = pasteDetails.createDiv({ cls: 'kt-wb-paste-row' });
        const pasteInput = pasteRow.createEl('textarea', {
            cls: 'kt-wb-paste-input',
            attr: { placeholder: s.pastePlaceholder }
        });
        const pasteBtn = pasteRow.createEl('button', { text: s.pasteAddBtn, cls: 'kt-wb-btn' });
        pasteBtn.onclick = () => {
            const raw = pasteInput.value.trim();
            if (!raw)
                return;
            const parsed = parseExternalNotesToIR(raw, s.pasteSourceLabel, this.plugin);
            pasteInput.value = '';
            this.addParsedExternalCards(parsed);
        };
        if (this.cards.length > 0) {
            const filters = leftPane.createDiv({ cls: 'kt-wb-filters' });
            const unassignedCount = this.cards.filter((c) => !c.matchedHighlightId).length;
            [
                { key: 'all', label: s.filterAll(this.cards.length) },
                { key: 'unassigned', label: s.filterUnassigned(unassignedCount) },
                { key: 'matched', label: s.filterMatched(matchedTotal) }
            ].forEach((f) => {
                const pill = filters.createEl('button', {
                    text: f.label,
                    cls: `kt-wb-pill${this.filterMode === f.key ? ' is-active' : ''}`
                });
                pill.onclick = () => {
                    this.filterMode = f.key;
                    this.render();
                };
            });
        }
        const leftScroll = leftPane.createDiv({ cls: 'kt-wb-scroll', attr: { 'data-scroll-key': 'left' } });
        const visibleCards = this.cards.filter((c) => {
            if (this.filterMode === 'unassigned')
                return !c.matchedHighlightId;
            if (this.filterMode === 'matched')
                return Boolean(c.matchedHighlightId);
            return true;
        });
        if (visibleCards.length === 0) {
            leftScroll.createDiv({
                cls: 'kt-wb-empty',
                text: this.cards.length === 0
                    ? s.extEmptyFirstStep
                    : s.extEmptyFiltered
            });
        }
        else {
            for (const card of visibleCards) {
                const cardEl = leftScroll.createDiv({
                    cls: `kt-wb-card${card.matchedHighlightId ? ' is-matched' : ''}`,
                    attr: { draggable: 'true' }
                });
                cardEl.ondragstart = (e) => {
                    this.draggedCardId = card.id;
                    cardEl.addClass('is-dragging');
                    if (e.dataTransfer) {
                        e.dataTransfer.setData('text/plain', card.id);
                        e.dataTransfer.effectAllowed = 'move';
                    }
                };
                cardEl.ondragend = () => {
                    this.draggedCardId = null;
                    cardEl.removeClass('is-dragging');
                };
                const topRow = cardEl.createDiv({ cls: 'kt-wb-card-top' });
                topRow.createSpan({ text: card.source, cls: 'kt-wb-badge' });
                if (card.anchorPrefix && typeof card.anchorPrefixNumber === 'number') {
                    topRow.createSpan({
                        text: `${card.anchorPrefix}${card.anchorPrefixNumber}`,
                        cls: 'kt-wb-badge kt-wb-badge-anchor'
                    });
                }
                else if (typeof card.anchorNumber === 'number') {
                    topRow.createSpan({ text: `#${card.anchorNumber}`, cls: 'kt-wb-badge kt-wb-badge-anchor' });
                }
                if (card.anchorPrefix && typeof card.anchorPrefixNumber !== 'number') {
                    topRow.createSpan({ text: s.cardTagPrefix(card.anchorPrefix), cls: 'kt-wb-badge' });
                }
                if (card.matchedHighlightId) {
                    const hl = this.highlights.find((h) => h.id === card.matchedHighlightId);
                    topRow.createSpan({
                        text: `✓ → #${hl ? hl.virtualIndex : '?'}${card.matchReason ? ` · ${card.matchReason}` : ''}`,
                        cls: 'kt-wb-badge kt-wb-badge-matched'
                    });
                }
                if (this.editingCardId === card.id) {
                    cardEl.setAttr('draggable', 'false');
                    const originalBody = card.body;
                    const originalHash = card.hash;
                    const editTa = cardEl.createEl('textarea', { cls: 'kt-wb-card-edit-ta' });
                    editTa.value = card.body;
                    window.requestAnimationFrame(() => {
                        editTa.focus({ preventScroll: true });
                    });
                    editTa.oninput = () => {
                        const liveVal = editTa.value;
                        card.body = liveVal;
                        card.rawText = liveVal;
                        card.hash = shortHash(`${card.source}|${liveVal.trim()}`);
                        const liveMode = resolveCardRenderMode(card, this.strategy);
                        this.contentEl.querySelectorAll(`[data-card-preview-id="${card.id}"]`).forEach((host) => {
                            this.renderAttachedCardPreviewContent(host, card, liveMode);
                        });
                    };
                    const commitEdit = () => {
                        const nextBody = editTa.value.trim();
                        if (!nextBody) {
                            new obsidian_1.Notice(s.cardEmptyNotice);
                            return;
                        }
                        card.body = nextBody;
                        card.rawText = nextBody;
                        card.hash = shortHash(`${card.source}|${nextBody}`);
                        this.editingCardId = null;
                        this.render();
                    };
                    editTa.onkeydown = (e) => {
                        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                            e.preventDefault();
                            commitEdit();
                        }
                        else if (e.key === 'Escape') {
                            e.preventDefault();
                            card.body = originalBody;
                            card.rawText = originalBody;
                            card.hash = originalHash;
                            this.editingCardId = null;
                            this.render();
                        }
                    };
                    const editActions = cardEl.createDiv({ cls: 'kt-wb-toolbar-group' });
                    const saveEditBtn = editActions.createEl('button', { text: s.cardSaveBtn, cls: 'kt-wb-mini-btn' });
                    saveEditBtn.onclick = commitEdit;
                    const cancelEditBtn = editActions.createEl('button', { text: s.cardCancelBtn, cls: 'kt-wb-mini-btn' });
                    cancelEditBtn.onclick = () => {
                        card.body = originalBody;
                        card.rawText = originalBody;
                        card.hash = originalHash;
                        this.editingCardId = null;
                        this.render();
                    };
                }
                else {
                    cardEl.createDiv({ text: card.body, cls: 'kt-wb-card-text' });
                }
                const actions = cardEl.createDiv({ cls: 'kt-wb-card-actions' });
                const assignSelect = actions.createEl('select', { cls: 'dropdown kt-wb-mini-select' });
                assignSelect.createEl('option', { value: '', text: s.cardAssignPlaceholder });
                for (const hl of this.highlights) {
                    const cleanText = hl.previewText.replace(/\s+/g, ' ').trim();
                    const shortPreview = cleanText.slice(0, 22) + (cleanText.length > 22 ? '…' : '');
                    const opt = assignSelect.createEl('option', {
                        value: hl.id,
                        text: `#${hl.virtualIndex} ${shortPreview}`
                    });
                    if (card.matchedHighlightId === hl.id)
                        opt.selected = true;
                }
                assignSelect.onchange = () => {
                    card.matchedHighlightId = assignSelect.value || null;
                    card.matchReason = assignSelect.value ? s.matchManualAssign : undefined;
                    this.render();
                };
                const btnGroup = actions.createDiv({ cls: 'kt-wb-toolbar-group' });
                const editBtn = btnGroup.createEl('button', { text: '✏️', cls: 'kt-wb-mini-btn', attr: { title: s.cardEditTooltip } });
                editBtn.onclick = () => {
                    this.editingCardId = this.editingCardId === card.id ? null : card.id;
                    this.render();
                };
                const resolvedMode = resolveCardRenderMode(card, this.strategy);
                const modeSelect = btnGroup.createEl('select', { cls: 'dropdown kt-wb-mini-select kt-wb-mode-select' });
                [
                    { val: 'inline', label: s.cardModeInline },
                    { val: 'collapsible', label: s.cardModeCollapse },
                    { val: 'expanded', label: s.cardModeExpand }
                ].forEach((m) => {
                    const opt = modeSelect.createEl('option', { value: m.val, text: m.label });
                    if (resolvedMode === m.val)
                        opt.selected = true;
                });
                modeSelect.onchange = () => {
                    card.renderMode = modeSelect.value;
                    this.render();
                };
                const delBtn = btnGroup.createEl('button', { text: '✕', cls: 'kt-wb-mini-btn' });
                delBtn.onclick = () => {
                    if (this.editingCardId === card.id)
                        this.editingCardId = null;
                    this.cards = this.cards.filter((c) => c.id !== card.id);
                    this.render();
                };
            }
        }
        // Right Pane: Unified Book Import & Highlights Canvas
        const rightPane = split.createDiv({ cls: 'kt-wb-pane' });
        rightPane.ondragover = (e) => {
            if (!isOsFileDrag(e))
                return;
            e.preventDefault();
            rightPane.addClass('is-file-dragover');
        };
        rightPane.ondragleave = (e) => {
            if (!rightPane.contains(e.relatedTarget)) {
                rightPane.removeClass('is-file-dragover');
            }
        };
        rightPane.ondrop = (e) => {
            var _a;
            if (!isOsFileDrag(e))
                return;
            e.preventDefault();
            rightPane.removeClass('is-file-dragover');
            if (((_a = e.dataTransfer) === null || _a === void 0 ? void 0 : _a.files) && e.dataTransfer.files.length > 0) {
                this.ingestBookFiles(e.dataTransfer.files);
            }
        };
        const rightHeader = rightPane.createDiv({ cls: 'kt-wb-pane-header' });
        const layoutBadge = ((_a = this.highlights[0]) === null || _a === void 0 ? void 0 : _a.layout) === 'card-per-highlight' ? s.layoutCard : s.layoutOutline;
        rightHeader.createSpan({
            text: this.targetFile && this.highlights.length > 0
                ? s.canvasTitleLoaded(this.targetFile.basename, this.highlights.length, layoutBadge)
                : s.canvasTitleEmpty
        });
        const rightHeaderActions = rightHeader.createDiv({ cls: 'kt-wb-header-actions' });
        if (this.highlights.length > 0) {
            const withNotesCount = this.highlights.filter((h) => h.existingNotes.length > 0).length;
            const previewBtn = rightHeaderActions.createEl('button', {
                text: s.existingNotesBtn(withNotesCount),
                cls: `kt-wb-mini-btn${this.showExistingNotes ? ' is-active' : ''}`
            });
            previewBtn.title = this.showExistingNotes ? s.existingNotesCollapseTip : s.existingNotesExpandTip;
            previewBtn.onclick = () => {
                this.showExistingNotes = !this.showExistingNotes;
                this.expandedExistingHlIds.clear();
                this.collapsedExistingHlIds.clear();
                this.render();
            };
        }
        if (this.targetFile) {
            const openFileBtn = rightHeaderActions.createEl('button', { text: s.openNoteBtn, cls: 'kt-wb-mini-btn' });
            openFileBtn.onclick = async () => {
                if (this.targetFile) {
                    await this.app.workspace.getLeaf(false).openFile(this.targetFile);
                }
            };
        }
        if (this.targetFile || this.highlights.length > 0) {
            const clearBookBtn = rightHeaderActions.createEl('button', {
                text: s.clearBtn,
                cls: 'kt-wb-mini-btn',
                attr: { title: s.clearCanvasTooltip }
            });
            clearBookBtn.onclick = () => {
                this.targetFile = null;
                this.highlights = [];
                this.showExistingNotes = false;
                this.expandedExistingHlIds.clear();
                this.collapsedExistingHlIds.clear();
                for (const c of this.cards) {
                    c.matchedHighlightId = null;
                    c.matchReason = undefined;
                }
                this.render();
            };
        }
        const rightScroll = rightPane.createDiv({ cls: 'kt-wb-scroll', attr: { 'data-scroll-key': 'right' } });
        if (!this.targetFile || this.highlights.length === 0) {
            const emptyDrop = rightScroll.createDiv({ cls: 'kt-wb-right-dropzone' });
            emptyDrop.ondragover = (e) => {
                e.preventDefault();
                emptyDrop.addClass('is-dragover');
            };
            emptyDrop.ondragleave = () => emptyDrop.removeClass('is-dragover');
            emptyDrop.ondrop = (e) => {
                var _a;
                e.preventDefault();
                e.stopPropagation();
                emptyDrop.removeClass('is-dragover');
                rightPane.removeClass('is-file-dragover');
                if ((_a = e.dataTransfer) === null || _a === void 0 ? void 0 : _a.files.length) {
                    this.ingestBookFiles(e.dataTransfer.files);
                }
            };
            emptyDrop.createDiv({
                cls: 'kt-wb-empty-title',
                text: this.targetFile
                    ? s.canvasEmptyBookTitle(this.targetFile.basename)
                    : s.canvasEmptyNoBookTitle
            });
            emptyDrop.createDiv({
                cls: 'kt-wb-empty-desc',
                text: this.targetFile
                    ? s.canvasEmptyBookDesc
                    : s.canvasEmptyNoBookDesc
            });
            const actionBar = emptyDrop.createDiv({ cls: 'kt-wb-empty-actions' });
            const importCta = actionBar.createEl('button', {
                text: s.canvasCtaImport,
                cls: 'kt-wb-btn kt-wb-btn-primary'
            });
            importCta.onclick = () => this.openBookImportModal();
            const searchCta = actionBar.createEl('button', {
                text: s.canvasCtaSearch,
                cls: 'kt-wb-btn'
            });
            searchCta.onclick = () => this.openBookSearchModal();
        }
        else {
            let lastChapter = '';
            for (const hl of this.highlights) {
                if (hl.chapter !== lastChapter) {
                    lastChapter = hl.chapter;
                    rightScroll.createDiv({ text: hl.chapter, cls: 'kt-wb-chapter-heading' });
                }
                const hlCard = rightScroll.createDiv({ cls: 'kt-wb-hl-card' });
                hlCard.ondragover = (e) => {
                    if (isOsFileDrag(e))
                        return;
                    e.preventDefault();
                    hlCard.addClass('is-drop-target');
                };
                hlCard.ondragleave = () => hlCard.removeClass('is-drop-target');
                hlCard.ondrop = (e) => {
                    if (isOsFileDrag(e))
                        return;
                    e.preventDefault();
                    hlCard.removeClass('is-drop-target');
                    const cardId = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || this.draggedCardId;
                    if (!cardId)
                        return;
                    const dragged = this.cards.find((c) => c.id === cardId);
                    if (dragged) {
                        dragged.matchedHighlightId = hl.id;
                        dragged.matchReason = s.matchManualDrag;
                        this.render();
                    }
                };
                const metaRow = hlCard.createDiv({ cls: 'kt-wb-hl-meta' });
                const indexLabel = hl.explicitSeq
                    ? `#${hl.explicitSeq}`
                    : hl.explicitPrefix && hl.explicitPrefixNum
                        ? `${hl.explicitPrefix}${hl.explicitPrefixNum}`
                        : s.virtualIndexLabel(hl.virtualIndex);
                metaRow.createSpan({
                    text: indexLabel,
                    cls: `kt-wb-badge${!hl.explicitSeq && !hl.explicitPrefix ? ' kt-wb-badge-virtual' : ' kt-wb-badge-anchor'}`
                });
                metaRow.createSpan({ text: `(${hl.label})`, cls: 'kt-wb-badge' });
                const isExistingExpanded = hl.existingNotes.length > 0 &&
                    (this.showExistingNotes ? !this.collapsedExistingHlIds.has(hl.id) : this.expandedExistingHlIds.has(hl.id));
                if (hl.existingNotes.length > 0) {
                    const existingPill = metaRow.createEl('button', {
                        text: s.hlExistingPill(hl.existingNotes.length, isExistingExpanded),
                        cls: `kt-wb-mini-btn kt-wb-existing-pill${isExistingExpanded ? ' is-active' : ''}`
                    });
                    existingPill.onclick = (e) => {
                        e.stopPropagation();
                        if (this.showExistingNotes) {
                            if (this.collapsedExistingHlIds.has(hl.id)) {
                                this.collapsedExistingHlIds.delete(hl.id);
                            }
                            else {
                                this.collapsedExistingHlIds.add(hl.id);
                            }
                        }
                        else {
                            if (this.expandedExistingHlIds.has(hl.id)) {
                                this.expandedExistingHlIds.delete(hl.id);
                            }
                            else {
                                this.expandedExistingHlIds.add(hl.id);
                            }
                        }
                        this.render();
                    };
                }
                hlCard.createDiv({ text: hl.previewText, cls: 'kt-wb-hl-text' });
                if (isExistingExpanded) {
                    const existingBox = hlCard.createDiv({ cls: 'kt-wb-existing-list' });
                    existingBox.createDiv({
                        cls: 'kt-wb-existing-header',
                        text: s.hlExistingHeader
                    });
                    for (const noteText of hl.existingNotes) {
                        existingBox.createDiv({ cls: 'kt-wb-existing-item', text: noteText });
                    }
                }
                const attached = this.cards.filter((c) => c.matchedHighlightId === hl.id);
                if (attached.length > 0) {
                    const attachedList = hlCard.createDiv({ cls: 'kt-wb-attached-list' });
                    for (const card of attached) {
                        const resolvedMode = resolveCardRenderMode(card, this.strategy);
                        const structure = analyzeNoteStructure(card.body);
                        const itemCls = resolvedMode === 'inline'
                            ? 'kt-wb-attached-item is-inline'
                            : resolvedMode === 'expanded'
                                ? 'kt-wb-attached-item is-expanded'
                                : 'kt-wb-attached-item';
                        const itemEl = attachedList.createDiv({ cls: itemCls });
                        const hdr = itemEl.createDiv({ cls: 'kt-wb-attached-header' });
                        hdr.createSpan({
                            text: resolvedMode === 'collapsible'
                                ? s.previewCollapsible
                                : resolvedMode === 'expanded'
                                    ? s.previewExpanded
                                    : structure.hasHierarchy
                                        ? s.previewInlineIndent
                                        : s.previewInline
                        });
                        const btns = hdr.createDiv({ cls: 'kt-wb-toolbar-group' });
                        const rightModeSelect = btns.createEl('select', { cls: 'dropdown kt-wb-mini-select kt-wb-mode-select' });
                        [
                            { val: 'inline', label: s.cardModeInline },
                            { val: 'collapsible', label: s.cardModeCollapse },
                            { val: 'expanded', label: s.cardModeExpand }
                        ].forEach((m) => {
                            const opt = rightModeSelect.createEl('option', { value: m.val, text: m.label });
                            if (resolvedMode === m.val)
                                opt.selected = true;
                        });
                        rightModeSelect.onchange = () => {
                            card.renderMode = rightModeSelect.value;
                            this.render();
                        };
                        const detachBtn = btns.createEl('button', { text: s.detachBtn, cls: 'kt-wb-mini-btn' });
                        detachBtn.onclick = () => {
                            card.matchedHighlightId = null;
                            card.matchReason = undefined;
                            this.render();
                        };
                        const previewHost = itemEl.createDiv({ attr: { 'data-card-preview-id': card.id } });
                        this.renderAttachedCardPreviewContent(previewHost, card, resolvedMode);
                    }
                }
            }
        }
        this.restoreScrollPositions(savedScroll);
    }
}
