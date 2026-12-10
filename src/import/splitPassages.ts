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

/** Abbreviations only when a number follows: "No. 2", "Fig. 3", "p. 12" (but "said no. The …"). */
const NUMBER_ABBREVIATIONS = new Set(['no', 'p', 'pp', 'sec', 'vol', 'ref', 'fig', 'figs']);

/** A list item: a bullet or a dash and a space ("• The emergency …", "- Action …"). */
const BULLET = String.raw`[•▪−–-]\s`;
/** A lettered or roman list item: "(b) Arizona …", "(iv) the …". */
const LETTERED_ITEM = String.raw`\((?:[a-z]|[ivx]{1,4})\)\s`;

/**
 * Where a sentence may end: a full stop, question or exclamation mark, maybe a closing quote
 * or bracket, maybe a footnote number ("lighting.1 The SUV"), then a space and the start of a
 * new sentence, a bullet or a list item.
 */
const BOUNDARY = new RegExp(
  String.raw`[.!?]["”’)]?(\d{1,3})?\s+(?=["“‘(]?[A-ZÄÖÜ0-9]|${BULLET}|${LETTERED_ITEM})`,
  'g',
);

/**
 * A line that starts with a bullet starts a new sentence, whatever comes before it. So does a
 * line that starts with a dash and a capital or a number ("- Action …"), or with a dash after a
 * line that ends a sentence or a lead-in ("…:"). "– as she said –" inside a sentence does not.
 */
const LIST_LINE = new RegExp(
  [
    String.raw`\n(?=[^\S\n]*[•▪][^\S\n])`,
    String.raw`\n(?=[^\S\n]*[−–-][^\S\n]+["“‘(]?[A-ZÄÖÜ0-9])`,
    String.raw`(?<=[.!?:;]["”’)]?[^\S\n]*)\n(?=[^\S\n]*[−–-][^\S\n]+\S)`,
  ].join('|'),
);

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
  return attachReferences(text.split(LIST_LINE).flatMap(splitRun)).filter((s) => /\p{L}/u.test(s));
}

/** Whether the full stop at `dot` ends an abbreviation or an initial ("J. Smith"), not a sentence. */
function isAbbreviation(text: string, dot: number): boolean {
  const before = text.slice(0, dot + 1);
  const lastWord = /([\p{L}.]+)\.$/u.exec(before)?.[1] ?? '';
  const word = lastWord.toLowerCase().replace(/\.$/, '');
  if (ABBREVIATIONS.has(word)) return true;
  if (NUMBER_ABBREVIATIONS.has(word)) return /^\.\s*\d/.test(text.slice(dot));
  // An initial is one capital letter, not a unit after a number ("was 1 g.", "km/h.").
  const ahead = before.slice(0, before.length - lastWord.length - 1);
  return /^\p{Lu}$/u.test(lastWord) && !/[\d/]\s?$/.test(ahead);
}

/** Splits text without list breaks into sentences. */
function splitRun(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences: string[] = [];
  let start = 0;
  for (const m of clean.matchAll(BOUNDARY)) {
    const at = m.index ?? 0;
    // A number right after the full stop is a footnote marker only after a word ("lighting.1"),
    // not in "5.6 seconds" or "version 2.0 (NHTSA …)". It stays with the sentence it ends.
    if (m[1] && !/[\p{L})]/u.test(clean.charAt(at - 1))) continue;
    if (m[0].startsWith('.') && isAbbreviation(clean, at)) continue;
    sentences.push(clean.slice(start, at + m[0].trimEnd().length).trim());
    start = at + m[0].length;
  }
  const rest = clean.slice(start).trim();
  if (rest) sentences.push(rest);
  return sentences;
}

/**
 * A reference such as "(H-19-47)" after a full stop belongs to the sentence before it.
 * A list mark such as "(b)" or "(iv)" starts the next one.
 */
const LEADING_REFERENCE = /^(\([^\s()]{1,15}\))(?:\s+|$)/;
const LIST_MARK = new RegExp(`^${LETTERED_ITEM.slice(0, -2)}$`);

function attachReferences(sentences: string[]): string[] {
  const out: string[] = [];
  for (const sentence of sentences) {
    const ref = LEADING_REFERENCE.exec(sentence);
    if (ref?.[1] && !LIST_MARK.test(ref[1]) && out.length > 0) {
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
      return { ...passage, page };
    }
    // Footnotes come after the text but sit on earlier pages: found once anywhere is enough.
    const anywhere = all.indexOf(words);
    if (words.length >= 20 && anywhere >= 0 && all.indexOf(words, anywhere + 1) < 0) {
      page = starts.findLastIndex((s) => s <= anywhere) + 1;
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
