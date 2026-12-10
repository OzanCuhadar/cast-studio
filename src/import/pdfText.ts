/**
 * Turns the text items pdf.js finds on PDF pages into plain text with line and paragraph
 * breaks. Footnotes (smaller text at the bottom of a page) are kept apart, so a sentence that
 * runs over a page break stays whole; they go to the end of the report. Pure, so the same code
 * runs in the browser and in tests.
 */
import { cleanPages } from './cleanPages';

/** The parts of a pdf.js TextItem we use. */
export interface PdfTextItem {
  str: string;
  hasEOL: boolean;
  height: number;
  transform: number[];
}

/** The label put in front of the footnotes at the end of a report. */
export const FOOTNOTES_LABEL = 'Footnotes';

/** Text smaller than this share of the body text's size is footnote text or a marker. */
const SMALL = 0.9;

const yOf = (item: PdfTextItem) => Number(item.transform[5]);
const hasText = (item: PdfTextItem) => item.height > 0 && item.str.trim() !== '';

/** Lines and paragraphs from items in reading order. */
function itemsToText(items: PdfTextItem[], breakBefore?: (i: number) => boolean): string {
  let text = '';
  let lastY: number | undefined;
  items.forEach((item, i) => {
    const y = yOf(item);
    // A bigger jump down the page than one line means a new paragraph.
    const jump = lastY !== undefined && lastY - y > item.height * 1.8;
    if ((jump || breakBefore?.(i)) && text && !text.endsWith('\n\n')) {
      text += text.endsWith('\n') ? '\n' : '\n\n';
    }
    text += item.str + (item.hasEOL ? '\n' : '');
    lastY = y;
  });
  return text;
}

/** The text size used for most characters on the page: the size of the body text. */
function bodySize(items: PdfTextItem[]): number {
  const chars = new Map<number, number>();
  for (const item of items) {
    if (!hasText(item)) continue;
    const size = Math.round(item.height * 10) / 10;
    chars.set(size, (chars.get(size) ?? 0) + item.str.length);
  }
  let best = 0;
  let most = 0;
  for (const [size, n] of chars) {
    if (n > most) [best, most] = [size, n];
  }
  return best;
}

/**
 * Where the footnotes start: the first small item that starts a line below the text before it,
 * after which only small text follows (or short lines such as a page number or footer).
 * -1 when the page has no footnotes.
 */
function footnoteStart(items: PdfTextItem[], body: number): number {
  const small = (item: PdfTextItem) => hasText(item) && item.height < body * SMALL;
  let start = -1;
  let previousY: number | undefined;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]!;
    if (!hasText(item)) continue;
    if (!small(item) && item.str.trim().length > 40) break;
    if (small(item)) start = i;
  }
  // Move forward until the first small item that begins a new line below the text above it.
  for (; start >= 0 && start < items.length; start++) {
    const item = items[start]!;
    previousY = undefined;
    for (let j = start - 1; j >= 0; j--) {
      if (hasText(items[j]!)) {
        previousY = yOf(items[j]!);
        break;
      }
    }
    if (small(item) && (previousY === undefined || previousY - yOf(item) > item.height * 0.5)) {
      return start;
    }
  }
  return -1;
}

/** A footnote marker ("12", "*") that starts a footnote line. */
const MARKER = /^\s*(?:\d{1,3}|[*†‡§])\s*$/;

export interface PageParts {
  /** The running text of the page, with its headers, footers and page numbers. */
  body: string;
  /** The footnotes at the bottom of the page, one paragraph each ("" if none). */
  footnotes: string;
}

/** Splits a page into its running text and its footnotes. */
export function pageParts(items: PdfTextItem[]): PageParts {
  const body = bodySize(items);
  const start = body ? footnoteStart(items, body) : -1;
  if (start < 0) return { body: itemsToText(items), footnotes: '' };
  const notes: PdfTextItem[] = [];
  const rest: PdfTextItem[] = items.slice(0, start);
  // A footer or page number after the footnotes stays with the page.
  for (const item of items.slice(start)) {
    (hasText(item) && item.height >= body * SMALL ? rest : notes).push(item);
  }
  const footnotes = itemsToText(notes, (i) => i > 0 && MARKER.test(notes[i]!.str)).trim();
  // Small print without a footnote number (a cover page's address) is not a footnote. The number
  // may be part of the note's first item ("12 See the docket."); a note ends like a sentence.
  const numbered = /^(?:\d{1,3}|[*†‡§])\s+\S[\s\S]*[.!?)"”’]$/.test(footnotes);
  if (!notes.some((n) => MARKER.test(n.str)) && !numbered) {
    return { body: itemsToText(items), footnotes: '' };
  }
  return { body: itemsToText(rest), footnotes };
}

/** The text of one page: running text, then its footnotes. */
export function pageTextFromItems(items: PdfTextItem[]): string {
  const { body, footnotes } = pageParts(items);
  return footnotes ? `${body.trimEnd()}\n\n${footnotes}` : body;
}

export interface PdfReportText {
  /** The report: the running text of all pages, then all footnotes under "Footnotes". */
  text: string;
  /** The cleaned text of each page, its footnotes at the end (to find sentences' pages). */
  pages: string[];
}

/** The text of a whole PDF report from the text items of each page. */
export function reportText(pages: PdfTextItem[][]): PdfReportText {
  const parts = pages.map(pageParts);
  const bodies = cleanPages(parts.map((p) => p.body));
  const notes = parts.map((p) => p.footnotes);
  const allNotes = notes.filter(Boolean);
  const text = bodies.join('\n\n');
  return {
    text: allNotes.length ? `${text}\n\n${FOOTNOTES_LABEL}\n\n${allNotes.join('\n\n')}` : text,
    pages: bodies.map((b, i) => (notes[i] ? `${b.trimEnd()}\n\n${notes[i]}` : b)),
  };
}

/** Only real text items (pdf.js also returns marked-content markers). */
export function textItems(items: readonly unknown[]): PdfTextItem[] {
  return items.filter(
    (item): item is PdfTextItem => typeof item === 'object' && item !== null && 'str' in item,
  );
}
