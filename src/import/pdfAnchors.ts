/**
 * Finds where each sentence of a report is in the PDF's text items, so the PDF view can
 * highlight whole sentences. Pure, unit-tested.
 *
 * Only letters and digits are compared (lower case): spaces, line breaks, hyphens at line
 * ends and punctuation differ between the PDF and our cleaned sentences, the words don't.
 */
import type { Passage } from '../model/schema';

/** Part of one text item: characters `from` to `to` (exclusive) belong to `passageId`. */
export interface AnchorRange {
  from: number;
  to: number;
  passageId: string;
}

/** Page number (1-based) → text item index → the sentence parts in that item. */
export type Anchors = Map<number, Map<number, AnchorRange[]>>;

const WORD_CHAR = /[\p{L}\p{N}]/u;

const letters = (text: string) =>
  [...text]
    .filter((c) => WORD_CHAR.test(c))
    .map((c) => c.toLowerCase().charAt(0))
    .join('');

/** How far past the expected spot a sentence may be found (in letters, about 3 pages). */
const WINDOW = 12_000;
/** A sentence not found whole is found piece by piece, starting with its first letters. */
const PREFIX = 24;
/** How many of the sentence's next letters find where it goes on after something in between. */
const PROBE = 16;
/** How far (in letters) the sentence may go on after something in between: a page break. */
const GAP = 600;

/**
 * @param pages the text items of each page, as pdf.js returns them (`str` of each item)
 * @param passages the report's sentences in order, with their `page` if known
 */
export function anchorPassages(pages: string[][], passages: Passage[]): Anchors {
  // One long string of letters, and for each letter where it is: page, item, character.
  let stream = '';
  const where: [number, number, number][] = [];
  const pageStart: number[] = [];
  pages.forEach((items, p) => {
    pageStart.push(stream.length);
    items.forEach((str, i) => {
      [...str].forEach((c, offset) => {
        if (!WORD_CHAR.test(c)) return;
        stream += c.toLowerCase().charAt(0);
        where.push([p + 1, i, offset]);
      });
    });
  });
  // `offset` above counts code points; text items index by UTF-16 units. Fix that once here.
  const unitOffset = new Map<string, number[]>();
  const toUnits = (page: number, item: number, offset: number) => {
    const k = `${page}:${item}`;
    let table = unitOffset.get(k);
    if (!table) {
      table = [];
      let unit = 0;
      for (const c of pages[page - 1]?.[item] ?? '') {
        table.push(unit);
        unit += c.length;
      }
      table.push(unit);
      unitOffset.set(k, table);
    }
    return table[offset] ?? offset;
  };

  const anchors: Anchors = new Map();
  const add = (start: number, end: number, passageId: string) => {
    for (let k = start; k < end;) {
      const [page, item] = where[k]!;
      let last = k;
      while (last + 1 < end && where[last + 1]![0] === page && where[last + 1]![1] === item) last++;
      const from = toUnits(page, item, where[k]![2]);
      let to = toUnits(page, item, where[last]![2] + 1);
      // The sentence's own closing punctuation: "crash." and "(H-19-47)" end with it.
      if (last === end - 1) {
        const str = pages[page - 1]?.[item] ?? '';
        while (to < str.length && /[.!?:;,)\]"”’]/.test(str.charAt(to))) to++;
      }
      let byItem = anchors.get(page);
      if (!byItem) anchors.set(page, (byItem = new Map()));
      const list = byItem.get(item) ?? [];
      list.push({ from, to, passageId });
      byItem.set(item, list);
      k = last + 1;
    }
  };

  /**
   * Where the letters of `key` are, at or after `from`: one range if the sentence is in one
   * piece, several when something else (a page break with its header and page number, a
   * footnote) sits in the middle of it. null if its first letters are not near `from`.
   */
  const locate = (key: string, from: number): [number, number][] | null => {
    const whole = stream.indexOf(key, from);
    if (whole >= 0 && whole - from <= WINDOW) return [[whole, whole + key.length]];
    let at = stream.indexOf(key.slice(0, PREFIX), from);
    if (at < 0 || at - from > WINDOW) return null;
    const pieces: [number, number][] = [];
    let done = 0;
    for (;;) {
      // As much of the rest of the sentence as follows here, letter for letter.
      let n = 0;
      while (done + n < key.length && stream[at + n] === key[done + n]) n++;
      pieces.push([at, at + n]);
      done += n;
      if (done >= key.length) break;
      // Skip what is in between: find the sentence's next letters a little further on.
      const next = stream.indexOf(key.slice(done, done + PROBE), at + n);
      if (next < 0 || next - (at + n) > GAP) break;
      at = next;
    }
    return pieces;
  };

  let cursor = 0;
  for (const passage of passages) {
    const key = letters(passage.text);
    if (!key) continue;
    // Start at the sentence's page if we know it, but never before the previous sentence.
    const pageAt = passage.page ? (pageStart[passage.page - 1] ?? cursor) : cursor;
    const from = Math.max(cursor, Math.min(pageAt, cursor + WINDOW));
    let pieces = locate(key, from);
    // Footnotes come after the report's text but sit on earlier pages: look on their page.
    const behind = pieces === null && pageAt < cursor;
    if (behind) pieces = locate(key, pageAt);
    if (!pieces) continue;
    for (const [start, end] of pieces) add(start, end, passage.id);
    if (!behind) cursor = pieces[pieces.length - 1]![1];
  }
  return anchors;
}
