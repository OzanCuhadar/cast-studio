/**
 * Removes what is on a PDF page but is not part of the report's text: running headers and
 * footers ("NTSB Highway Accident Report"), page numbers ("29", "viii") and table-of-contents
 * entries ("1.1 Crash Events ........ 1"). Pure, unit-tested.
 */

/** A line that ends in dot leaders and a page number: "Probable Cause ....... v". */
const TOC_ENTRY = /(?:\.\s?){5,}\s*(?:\d{1,4}|[ivxlcdm]{1,7})\s*$/i;
/** A line that is only a page number: "29", "- 29 -", "Page 3", "viii". */
const PAGE_NUMBER = /^(?:page\s+)?[-–]?\s*(?:\d{1,4}|[ivxlcdm]{1,7})\s*[-–]?(?:\s+of\s+\d{1,4})?$/i;
/** How many lines at the top and bottom of a page can hold a running header or footer. */
const EDGE_LINES = 4;

const key = (line: string) => line.trim().replace(/\d+/g, '#').toLowerCase();

const edgeIndexes = (lines: string[]) => {
  const filled = lines.map((l, i) => (l.trim() ? i : -1)).filter((i) => i >= 0);
  return new Set([...filled.slice(0, EDGE_LINES), ...filled.slice(-EDGE_LINES)]);
};

/** Lines (digits ignored) that appear near the top or bottom of at least 30 % of the pages. */
function repeatedLines(pages: string[][]): Set<string> {
  const counts = new Map<string, number>();
  for (const lines of pages) {
    const keys = new Set([...edgeIndexes(lines)].map((i) => key(lines[i] ?? '')));
    for (const k of keys) if (k.length > 2) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const min = Math.max(3, Math.ceil(pages.length * 0.3));
  return new Set([...counts].filter(([, n]) => n >= min).map(([k]) => k));
}

/** Drops a page number that is the first or last line of the page. */
function dropPageNumbers(lines: string[]): string[] {
  const filled = lines.map((l, i) => (l.trim() ? i : -1)).filter((i) => i >= 0);
  if (filled.length < 2) return lines;
  const ends = new Set([filled[0], filled[filled.length - 1]]);
  return lines.filter((line, i) => !(ends.has(i) && PAGE_NUMBER.test(line.trim())));
}

/** Paragraphs (blank-line separated) whose last line is a contents entry. */
function dropContents(text: string): { text: string; entries: number } {
  let entries = 0;
  const kept = text.split(/\n\s*\n/).filter((paragraph) => {
    const last = paragraph.trimEnd().split('\n').pop() ?? '';
    if (!TOC_ENTRY.test(last)) return true;
    entries++;
    return false;
  });
  return { text: kept.join('\n\n'), entries };
}

export function cleanPages(pages: string[]): string[] {
  const split = pages.map((p) => p.split('\n'));
  const repeated = pages.length >= 4 ? repeatedLines(split) : new Set<string>();
  return split.map((lines) => {
    const edge = edgeIndexes(lines);
    const withoutHeaders = lines.filter((line, i) => !(edge.has(i) && repeated.has(key(line))));
    const { text, entries } = dropContents(dropPageNumbers(withoutHeaders).join('\n'));
    // A contents page: drop its headings ("Contents", "Figures and Tables") too.
    return entries >= 5 ? '' : text;
  });
}
