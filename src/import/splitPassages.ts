/**
 * Turns the plain text of an accident report into numbered sentences ("passages").
 * Pure functions, no browser APIs, unit-tested.
 *
 * Numbering: `<section>.<sentence>`, where the section is the report's own heading
 * number ("2.3 Sequence of events" → 2.3.1, 2.3.2 …). Reports without numbered
 * headings are numbered by paragraph (1.1, 1.2 … 2.1 …).
 */
import type { Passage, Report } from '../model/schema';
import { newId } from '../model/ids';

export interface SplitResult {
  passages: Passage[];
  sectionTitles: Record<string, string>;
}

/** A numbered heading: "2", "2.3", "2.3.1" followed by a short title without a full stop. */
const NUMBERED_HEADING = /^(\d{1,2}(?:\.\d{1,2}){0,3})\.?\s+([A-ZÄÖÜ][^.!?]{1,78})$/;

/** Words after which a full stop does not end a sentence. */
const ABBREVIATIONS = new Set([
  'e.g',
  'i.e',
  'etc',
  'fig',
  'figs',
  'no',
  'nos',
  'vs',
  'approx',
  'ca',
  'dr',
  'mr',
  'mrs',
  'ms',
  'st',
  'inc',
  'ltd',
  'co',
  'corp',
  'ref',
  'sec',
  'vol',
  'p',
  'pp',
  'jan',
  'feb',
  'mar',
  'apr',
  'jun',
  'jul',
  'aug',
  'sep',
  'sept',
  'oct',
  'nov',
  'dec',
]);

function normalize(text: string): string {
  return (
    text
      .replace(/\r\n?/g, '\n')
      .replace(/\f/g, '\n\n')
      // Words split over two lines: "ope-\nrator" → "operator".
      .replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2')
      // Spaces, tabs and no-break spaces (common in PDFs) → one space.
      .replace(/[^\S\n]+/g, ' ')
  );
}

/** Splits running text into sentences without breaking on "e.g.", "Fig. 3", "No. 2", initials or decimals. */
export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences: string[] = [];
  let start = 0;
  const boundary = /[.!?]["”’)]?\s+(?=["“‘(]?[A-ZÄÖÜ0-9])/g;
  for (const m of clean.matchAll(boundary)) {
    const end = (m.index ?? 0) + m[0].trimEnd().length;
    const before = clean.slice(start, (m.index ?? 0) + 1);
    const lastWord = /([\p{L}.]+)\.$/u.exec(before)?.[1]?.toLowerCase() ?? '';
    const isAbbreviation =
      ABBREVIATIONS.has(lastWord.replace(/\.$/, '')) || /^\p{L}$/u.test(lastWord);
    if (m[0].startsWith('.') && isAbbreviation) continue;
    sentences.push(clean.slice(start, end).trim());
    start = (m.index ?? 0) + m[0].length;
  }
  const rest = clean.slice(start).trim();
  if (rest) sentences.push(rest);
  return attachReferences(sentences).filter((s) => /\p{L}/u.test(s));
}

/** A reference such as "(H-19-47)" after a full stop belongs to the sentence before it. */
const LEADING_REFERENCE = /^(\([^\s()]{1,15}\))(?:\s+|$)/;

function attachReferences(sentences: string[]): string[] {
  const out: string[] = [];
  for (const sentence of sentences) {
    const ref = LEADING_REFERENCE.exec(sentence);
    if (ref?.[1] && out.length > 0) {
      out[out.length - 1] += ` ${ref[1]}`;
      const rest = sentence.slice(ref[0].length).trim();
      if (rest) out.push(rest);
    } else {
      out.push(sentence);
    }
  }
  return out;
}

interface Block {
  section: string;
  title?: string;
  lines: string[];
}

/**
 * A heading number must follow the one before: same chapter or the next one ("3.1" → "3.2"
 * or "4"). Numbered list items inside a section ("6. Because the …") are not headings.
 * A plain list before the first chapter may restart at "1".
 */
function inSequence(last: number[] | null, number: string, title: string): boolean {
  if (!last) return true;
  const parts = number.split('.').map(Number);
  const top = parts[0] ?? 0;
  const lastTop = last[0] ?? 0;
  if (top === lastTop || top === lastTop + 1) return true;
  return number === '1' && last.length === 1 && title.split(' ').length <= 6;
}

/** Groups the lines of a report into sections by its numbered headings. */
function sectionsByHeading(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let current: Block = { section: '0', lines: [] };
  let last: number[] | null = null;
  for (const line of lines) {
    const heading = NUMBERED_HEADING.exec(line.trim());
    if (
      heading &&
      heading[1] &&
      heading[2] &&
      heading[2].split(' ').length <= 12 &&
      inSequence(last, heading[1], heading[2])
    ) {
      last = heading[1].split('.').map(Number);
      if (current.lines.some((l) => l.trim())) blocks.push(current);
      current = { section: heading[1], title: heading[2].trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.lines.some((l) => l.trim())) blocks.push(current);
  return blocks;
}

/**
 * A short line on its own, like "Probable Cause" or "To the state of Arizona:", is a label,
 * not the start of the next sentence. Labels become their own passage.
 */
function isLabel(paragraph: string, next: string | undefined): boolean {
  const line = paragraph.trim();
  return (
    !line.includes('\n') &&
    /^[A-ZÄÖÜ]/.test(line) &&
    !/[.!?,;\-–—]$/.test(line) &&
    line.split(' ').length <= 8 &&
    (next === undefined || /^\s*[A-ZÄÖÜ0-9•(“"]/.test(next))
  );
}

/** The text of a section in pieces: labels on their own, running text joined across paragraphs. */
function textChunks(lines: string[]): string[] {
  const paragraphs = lines.join('\n').split(/\n\s*\n/);
  const chunks: string[] = [];
  let run: string[] = [];
  paragraphs.forEach((paragraph, i) => {
    if (isLabel(paragraph, paragraphs[i + 1])) {
      if (run.length) chunks.push(run.join('\n'));
      run = [];
      chunks.push(paragraph.trim());
    } else {
      run.push(paragraph);
    }
  });
  if (run.length) chunks.push(run.join('\n'));
  return chunks;
}

/** Without numbered headings: one section per paragraph (blank-line separated). */
function sectionsByParagraph(text: string): Block[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, i) => ({ section: String(i + 1), lines: [p] }));
}

/**
 * Splits a report into numbered sentences.
 * @param prefix put in front of every id when several files are imported ("A", "B" …)
 */
export function splitIntoPassages(text: string, prefix = ''): SplitResult {
  const normalized = normalize(text);
  let blocks = sectionsByHeading(normalized.split('\n'));
  const hasHeadings = blocks.some((b) => b.title);
  if (!hasHeadings) blocks = sectionsByParagraph(normalized);

  const passages: Passage[] = [];
  const sectionTitles: Record<string, string> = {};
  const used = new Map<string, number>();

  for (const block of blocks) {
    // Text before the first heading becomes section "0" ("Front matter").
    const key = `${prefix}${block.section}`;
    if (block.title) sectionTitles[key] = block.title;
    else if (block.section === '0') sectionTitles[key] = 'Front matter';
    for (const sentence of textChunks(block.lines).flatMap((chunk) => splitSentences(chunk))) {
      const n = (used.get(key) ?? 0) + 1;
      used.set(key, n);
      passages.push({ id: `${key}.${n}`, text: sentence });
    }
  }
  return { passages, sectionTitles };
}

/** The words of a text, for finding a sentence again in a page: lower case, single spaces. */
const flat = (text: string) => normalize(text).replace(/\s+/g, ' ').toLowerCase();

/**
 * Sets the page each sentence starts on, by finding its first words in the pages in order.
 * A sentence that is not found keeps the page of the one before it.
 */
export function assignPages(passages: Passage[], pages: string[]): Passage[] {
  const starts: number[] = [];
  let all = '';
  for (const page of pages) {
    starts.push(all.length);
    all += flat(page) + ' ';
  }
  let at = 0;
  let page = 1;
  return passages.map((passage) => {
    const words = flat(passage.text).slice(0, 40);
    const found = all.indexOf(words, at);
    // Only look a few pages ahead: the same words may come back much later in the report.
    if (found >= 0 && found - at < 12_000) {
      at = found + 1;
      page = starts.findLastIndex((s) => s <= found) + 1;
    }
    return { ...passage, page };
  });
}

export interface ReportSource {
  name: string;
  text: string;
  /** The text of each page (PDF only), already cleaned. Used to give sentences page numbers. */
  pages?: string[];
}

/** One Report per file. With several files, ids get prefixes A, B, C … to stay unique. */
export function buildReports(files: ReportSource[]): Report[] {
  return files.map((file, i) => {
    const prefix = files.length > 1 ? String.fromCharCode(65 + (i % 26)) : '';
    const split = splitIntoPassages(file.text, prefix);
    const passages = file.pages ? assignPages(split.passages, file.pages) : split.passages;
    return { id: newId(), name: file.name, passages, sectionTitles: split.sectionTitles };
  });
}

/** The section a passage id belongs to: "2.3.4" → "2.3", "A1.2" → "A1". */
export function sectionOf(passageId: string): string {
  const i = passageId.lastIndexOf('.');
  return i === -1 ? passageId : passageId.slice(0, i);
}
