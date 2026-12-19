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
    defaultFolder: '',
    openAfterImport: true,
    updateExistingNotes: true,
    splitClippingsByBook: false,
    includeFrontmatter: true,
    defaultTags: 'reading, highlights',
    notesHeading: 'Reading Notes',
    reviewHeading: 'Book Review',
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
function formatBlockquoteText(text) {
    return normalizeLines(text).join('\n>   ');
}
function formatNoteLines(noteText, noteIcon, style) {
    const lines = normalizeLines(noteText);
    if (lines.length === 0)
        return '';
    const wrapLine = (line) => {
        switch (style) {
            case 'highlight':
                return `==${line}==`;
            case 'italic':
                return `*${line}*`;
            case 'bold':
                return `**${line}**`;
            case 'plain':
            default:
                return line;
        }
    };
    return (lines
        .map((line, idx) => {
        const prefix = idx === 0 && noteIcon ? `${noteIcon} ` : '';
        return `>   ${wrapLine(`${prefix}${line}`)}`;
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
        this.settings = {
            defaultFolder: typeof (saved === null || saved === void 0 ? void 0 : saved.defaultFolder) === 'string' ? saved.defaultFolder : DEFAULT_SETTINGS.defaultFolder,
            openAfterImport: typeof (saved === null || saved === void 0 ? void 0 : saved.openAfterImport) === 'boolean' ? saved.openAfterImport : DEFAULT_SETTINGS.openAfterImport,
            updateExistingNotes: typeof (saved === null || saved === void 0 ? void 0 : saved.updateExistingNotes) === 'boolean'
                ? saved.updateExistingNotes
                : DEFAULT_SETTINGS.updateExistingNotes,
            splitClippingsByBook: typeof (saved === null || saved === void 0 ? void 0 : saved.splitClippingsByBook) === 'boolean'
                ? saved.splitClippingsByBook
                : DEFAULT_SETTINGS.splitClippingsByBook,
            includeFrontmatter: typeof (saved === null || saved === void 0 ? void 0 : saved.includeFrontmatter) === 'boolean' ? saved.includeFrontmatter : DEFAULT_SETTINGS.includeFrontmatter,
            defaultTags: typeof (saved === null || saved === void 0 ? void 0 : saved.defaultTags) === 'string' ? saved.defaultTags : DEFAULT_SETTINGS.defaultTags,
            notesHeading: typeof (saved === null || saved === void 0 ? void 0 : saved.notesHeading) === 'string' ? saved.notesHeading : DEFAULT_SETTINGS.notesHeading,
            reviewHeading: typeof (saved === null || saved === void 0 ? void 0 : saved.reviewHeading) === 'string' ? saved.reviewHeading : DEFAULT_SETTINGS.reviewHeading,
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
    openFilePicker() {
        new TransformationModal(this.app, async (files) => {
            let createdNoteCount = 0;
            let updatedNoteCount = 0;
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
                        const existingFile = this.settings.updateExistingNotes ? this.findExistingFile(finalPath) : null;
                        if (existingFile) {
                            const existingContent = await this.app.vault.read(existingFile);
                            const { merged, added, skipped } = this.mergeDocumentIntoContent(existingContent, parsed);
                            totalSkipped += skipped;
                            lastTouchedFile = existingFile;
                            if (added > 0) {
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
            if (createdNoteCount > 0 || updatedNoteCount > 0) {
                const dupNote = totalSkipped > 0 ? ` (${totalSkipped} duplicates skipped)` : '';
                if (createdNoteCount === 1 && updatedNoteCount === 0 && lastTouchedFile) {
                    new obsidian_1.Notice(`✨ Imported ${totalAdded} highlights to: ${lastTouchedFile.path}`);
                }
                else if (updatedNoteCount === 1 && createdNoteCount === 0 && lastTouchedFile) {
                    new obsidian_1.Notice(`✨ Appended ${totalAdded} new highlights to: ${lastTouchedFile.path}${dupNote}`);
                }
                else {
                    const summaryParts = [];
                    if (createdNoteCount > 0)
                        summaryParts.push(`${createdNoteCount} created`);
                    if (updatedNoteCount > 0)
                        summaryParts.push(`${updatedNoteCount} updated`);
                    new obsidian_1.Notice(`✨ Synced ${totalAdded} highlights (${summaryParts.join(', ')})${dupNote}.`);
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
        const formattedHighlight = formatBlockquoteText(highlightText);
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
        let entry = `> - ${prefix}${numberBadge}${labelBadge} ${formattedHighlight}\n`;
        if (noteContent) {
            entry += formatNoteLines(noteContent, noteIcon, this.settings.noteStyle);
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
            section += `> [!${calloutType}]${foldMarker} ${title}\n`;
            for (const item of group.items) {
                section += this.formatSingleHighlight(item.text, item.note, item.color, numberingState);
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
class TransformationModal extends obsidian_1.Modal {
    constructor(app, callback) {
        super(app);
        this.selectedFiles = [];
        this.callback = callback;
    }
    onOpen() {
        const { contentEl } = this;
        contentEl.empty();
        const container = contentEl.createDiv({ cls: 'kt-modal-container' });
        container.createEl('h2', { text: 'Kindle Transformation', cls: 'kt-modal-title' });
        container.createEl('p', {
            text: 'Supports Kindle (.html / My Clippings.txt), Readest (.md), Thorium Reader (.annotation / .html), Onyx Boox & plain .txt.',
            cls: 'kt-modal-subtitle'
        });
        const uploadBox = container.createEl('label', { cls: 'kt-upload-box' });
        const icon = uploadBox.createSpan({ text: '📖', cls: 'kt-upload-icon' });
        const labelText = uploadBox.createSpan({
            text: 'Drop reading export file(s) here or click to browse',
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
                new obsidian_1.Notice('Please select valid .html, .htm, .txt, .md, .annotation, or .json export files.');
                return;
            }
            this.selectedFiles = accepted;
            labelText.setText(accepted.length === 1
                ? `Selected: ${accepted[0].name}`
                : `Selected ${accepted.length} files: ${accepted.map((f) => f.name).join(', ')}`);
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
            text: 'Transform Now',
            cls: 'kt-submit-btn'
        });
        btn.onclick = async () => {
            if (this.selectedFiles.length === 0) {
                new obsidian_1.Notice('Please select or drop at least one reading export file.');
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
                new obsidian_1.Notice('⚠️ Failed to read one or more selected files.');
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
            const sample = `> [!${calloutType}]${fold} Chapter 1\n` +
                this.plugin.formatSingleHighlight('Typing long notes on e-ink is slow—just tap a letter like "Q" or a Chinese keyword like "疑问".', 'Q', 'yellow', previewState) +
                this.plugin.formatSingleHighlight('Or highlight in Pink on Kindle without typing anything to trigger native color mapping.', '', 'pink', previewState) +
                this.plugin.formatSingleHighlight('Add a short keyword after your prefix for deeper review in your paper notebook.', 'L: Core argument to expand later', undefined, previewState);
            previewCodeEl.setText(sample.trim());
        };
        new obsidian_1.Setting(containerEl).setName('Import & File Output').setHeading();
        new obsidian_1.Setting(containerEl)
            .setName('Save folder')
            .setDesc('Target folder relative to vault root (e.g. Reading/Kindle). Leave blank for vault root.')
            .addText((text) => text
            .setPlaceholder('Reading/Kindle')
            .setValue(this.plugin.settings.defaultFolder)
            .onChange(async (val) => {
            this.plugin.settings.defaultFolder = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Update existing notes incrementally (skip duplicates)')
            .setDesc('When a book note already exists, append only new highlights before your Book Review section instead of creating a duplicate file.')
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.updateExistingNotes).onChange(async (val) => {
            this.plugin.settings.updateExistingNotes = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Open imported note automatically')
            .setDesc('Open the newly created or updated Markdown note right after import.')
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.openAfterImport).onChange(async (val) => {
            this.plugin.settings.openAfterImport = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Split multi-book My Clippings.txt into separate notes')
            .setDesc('When enabled, importing a multi-book My Clippings.txt creates one Markdown file per book. When disabled, books are grouped as chapters in one note.')
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.splitClippingsByBook).onChange(async (val) => {
            this.plugin.settings.splitClippingsByBook = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Include YAML frontmatter')
            .setDesc('Add title, author, source, import date, highlight count, and tags as Obsidian Properties.')
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.includeFrontmatter).onChange(async (val) => {
            this.plugin.settings.includeFrontmatter = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Default frontmatter tags')
            .setDesc('Comma-separated tags added to YAML frontmatter (e.g. reading, highlights).')
            .addText((text) => text
            .setPlaceholder('reading, highlights')
            .setValue(this.plugin.settings.defaultTags)
            .onChange(async (val) => {
            this.plugin.settings.defaultTags = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl).setName('Structure & Safe Formatting').setHeading();
        new obsidian_1.Setting(containerEl)
            .setName('Notes section heading')
            .setDesc('Top-level heading placed at the start of imported notes (leave blank to omit).')
            .addText((text) => text
            .setPlaceholder('Reading Notes')
            .setValue(this.plugin.settings.notesHeading)
            .onChange(async (val) => {
            this.plugin.settings.notesHeading = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Review section heading')
            .setDesc('Trailing heading appended at the bottom for your summary/review (leave blank to omit).')
            .addText((text) => text
            .setPlaceholder('Book Review')
            .setValue(this.plugin.settings.reviewHeading)
            .onChange(async (val) => {
            this.plugin.settings.reviewHeading = val;
            await this.plugin.saveSettings();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Callout type')
            .setDesc('Obsidian callout identifier for chapter blocks (e.g. Highlight, quote, note, info).')
            .addText((text) => text
            .setPlaceholder('Highlight')
            .setValue(this.plugin.settings.calloutType)
            .onChange(async (val) => {
            this.plugin.settings.calloutType = sanitizeCalloutType(val);
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Callout folding behavior')
            .setDesc('Choose whether chapter callouts are static, expanded (+), or collapsed (-) by default.')
            .addDropdown((dd) => dd
            .addOption('none', 'Default (not foldable)')
            .addOption('open', 'Foldable, expanded (+)')
            .addOption('closed', 'Foldable, collapsed (-)')
            .setValue(this.plugin.settings.calloutFold)
            .onChange(async (val) => {
            this.plugin.settings.calloutFold = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Highlight numbering (anchor for paper/external notes)')
            .setDesc('Add a unique index badge to each highlight so you can match handwritten or external notes by number.')
            .addDropdown((dd) => dd
            .addOption('none', 'Off')
            .addOption('sequential', 'Sequential (`[#1]`, `[#2]`, ...)')
            .addOption('by-label', 'By prefix (`[Q1]`, `[L1]`, ...)')
            .setValue(this.plugin.settings.highlightNumbering)
            .onChange(async (val) => {
            this.plugin.settings.highlightNumbering = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Label rendering style')
            .setDesc('Choose colored HTML spans or pure Markdown (bold, Obsidian #tag, or plain text).')
            .addDropdown((dd) => dd
            .addOption('colored-html', 'Colored label (HTML span)')
            .addOption('bold-markdown', 'Bold label (pure Markdown)')
            .addOption('tag', 'Obsidian #tag (pure Markdown)')
            .addOption('plain', 'Plain text (pure Markdown)')
            .setValue(this.plugin.settings.labelStyle)
            .onChange(async (val) => {
            this.plugin.settings.labelStyle = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Personal note style')
            .setDesc('How your personal notes under each highlight are styled (multi-line safe).')
            .addDropdown((dd) => dd
            .addOption('highlight', 'Highlighted (==note==)')
            .addOption('italic', 'Italic (*note*)')
            .addOption('bold', 'Bold (**note**)')
            .addOption('plain', 'Plain text')
            .setValue(this.plugin.settings.noteStyle)
            .onChange(async (val) => {
            this.plugin.settings.noteStyle = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Highlight & note icons')
            .setDesc('Optional emoji/icon prefixes for highlights and personal notes (leave blank for none).')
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
        new obsidian_1.Setting(containerEl).setName('Custom Prefix & Color Mapping').setHeading();
        containerEl.createEl('p', {
            text: 'Use single letters (e.g. "Q"), multi-letter codes (e.g. "TODO"), Chinese keywords (e.g. "疑问", "核心"), or emojis as prefixes. Works identically across Kindle HTML, My Clippings.txt, Readest, Thorium Reader, and plain text.',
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
                    attr: { maxlength: '12', placeholder: 'Q / 疑问', 'aria-label': 'Prefix' }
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
                    attr: { placeholder: 'Label name' }
                });
                labelInput.onchange = async () => {
                    item.label = labelInput.value.trim();
                    await this.plugin.saveSettings();
                    updatePreview();
                };
                const delBtn = row.createEl('button', { text: 'Delete' });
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
            .addButton((btn) => btn.setButtonText('Add new label').onClick(async () => {
            this.plugin.settings.colorMap.push({ letter: 'X', color: '#3b82f6', label: 'Custom' });
            await this.plugin.saveSettings();
            drawMap();
            updatePreview();
        }))
            .addButton((btn) => btn.setButtonText('Reset defaults').onClick(async () => {
            this.plugin.settings.colorMap = cloneColorMap(DEFAULT_COLOR_MAP);
            this.plugin.settings.nativeColorMap = { ...DEFAULT_NATIVE_COLOR_MAP };
            await this.plugin.saveSettings();
            drawMap();
            updatePreview();
            new obsidian_1.Notice('Prefix and color mappings reset to defaults.');
        }));
        new obsidian_1.Setting(containerEl)
            .setName('Use native reader highlight colors as fallback')
            .setDesc('When no custom prefix is written in a note, map Kindle/Thorium native highlight colors (Yellow, Pink, Blue, Orange) to a prefix above.')
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.useNativeColorFallback).onChange(async (val) => {
            this.plugin.settings.useNativeColorFallback = val;
            await this.plugin.saveSettings();
            updatePreview();
        }));
        const nativeGrid = containerEl.createDiv({ cls: 'kt-native-color-grid' });
        const colorLabels = {
            yellow: '🟨 Yellow →',
            pink: '🩷 Pink →',
            blue: '🟦 Blue →',
            orange: '🟧 Orange →'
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
        new obsidian_1.Setting(containerEl).setName('Live Markdown Preview').setHeading();
        const previewBox = containerEl.createDiv({ cls: 'kt-preview-box' });
        previewCodeEl = previewBox.createEl('pre', { cls: 'kt-preview-code' });
        updatePreview();
    }
}
