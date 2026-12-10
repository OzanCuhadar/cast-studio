/**
 * The marker works in letters: positions count only letters and digits, so the same marked
 * words are found again in the PDF text layer (spaces, hyphens, line breaks) and in the
 * stored sentence text. Pure helpers (unit-tested) plus the DOM glue for the report views.
 */
import type { Mark, MarkPiece } from '../model/highlights';
import type { HighlightLevel } from '../model/schema';

const LETTER = /[\p{L}\p{N}]/u;

export function letterCount(text: string): number {
  let n = 0;
  for (const ch of text) if (LETTER.test(ch)) n++;
  return n;
}

/** Where letter n starts in text (text.length when there are fewer letters). */
export function charOfLetter(text: string, n: number): number {
  let seen = 0;
  let i = 0;
  for (const ch of text) {
    if (LETTER.test(ch)) {
      if (seen === n) return i;
      seen++;
    }
    i += ch.length;
  }
  return text.length;
}

/** Just after letter n - 1 in text, i.e. where n letters end (0 for n = 0). */
export function charAfterLetter(text: string, n: number): number {
  if (n <= 0) return 0;
  let seen = 0;
  let i = 0;
  for (const ch of text) {
    i += ch.length;
    if (LETTER.test(ch) && ++seen === n) return i;
  }
  return text.length;
}

/**
 * One sentence's text pieces (in order) and the selected part of some of them
 * ({index, from, to} in characters) → the marked letters, or null when no letter is selected.
 */
export function pieceFromParts(
  passageId: string,
  texts: string[],
  parts: { index: number; from: number; to: number }[],
): MarkPiece | null {
  if (parts.length === 0) return null;
  const before = (index: number) => texts.slice(0, index).reduce((n, t) => n + letterCount(t), 0);
  const first = parts[0]!;
  const last = parts[parts.length - 1]!;
  const start = before(first.index) + letterCount(texts[first.index]!.slice(0, first.from));
  const end = before(last.index) + letterCount(texts[last.index]!.slice(0, last.to));
  if (end <= start) return null;
  const quote = parts
    .map((p) => texts[p.index]!.slice(p.from, p.to))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { passageId, start, end, ...(quote ? { quote } : {}) };
}

/** A sentence's text cut into plain and marked parts (for the text view). */
export function splitByMarks(
  text: string,
  marks: Mark[] = [],
): { text: string; level?: HighlightLevel }[] {
  const ranges = marks
    .map((m) => ({
      from: charOfLetter(text, m.start),
      to: charAfterLetter(text, m.end),
      level: m.level,
    }))
    .filter((r) => r.to > r.from)
    .sort((a, b) => a.from - b.from);
  const out: { text: string; level?: HighlightLevel }[] = [];
  let at = 0;
  for (const r of ranges) {
    if (r.from < at) continue;
    if (r.from > at) out.push({ text: text.slice(at, r.from) });
    out.push({ text: text.slice(r.from, r.to), level: r.level });
    at = r.to;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** The text nodes of one sentence in a report view, in order. */
function textNodesOf(root: HTMLElement, passageId: string): Text[] {
  const nodes: Text[] = [];
  for (const el of root.querySelectorAll<HTMLElement>(
    `[data-passage="${CSS.escape(passageId)}"]`,
  )) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
  }
  return nodes;
}

/** The marked letters of each sentence a selection touches. */
export function markPiecesInSelection(
  root: HTMLElement,
  range: Range,
  passageIds: string[],
): MarkPiece[] {
  const pieces: MarkPiece[] = [];
  for (const id of passageIds) {
    const nodes = textNodesOf(root, id);
    const parts = nodes.flatMap((t, index) => {
      if (!range.intersectsNode(t)) return [];
      const from = t === range.startContainer ? range.startOffset : 0;
      const to = t === range.endContainer ? range.endOffset : t.length;
      return to > from ? [{ index, from, to }] : [];
    });
    const piece = pieceFromParts(
      id,
      nodes.map((t) => t.data),
      parts,
    );
    if (piece) pieces.push(piece);
  }
  return pieces;
}

/**
 * Draws the marks in the PDF text layer: <mark class="pdf-mark"> inside the sentence spans.
 * Old marks are removed first, so this can run again after every change and page draw.
 */
export function applyMarks(root: HTMLElement, marks: Map<string, Mark[]>, underline = false) {
  for (const old of root.querySelectorAll('mark.pdf-mark')) {
    const parent = old.parentNode;
    old.replaceWith(...old.childNodes);
    parent?.normalize();
  }
  for (const [passageId, list] of marks) {
    let before = 0;
    for (const t of textNodesOf(root, passageId)) {
      const n = letterCount(t.data);
      const ranges = list
        .filter((m) => m.start < before + n && m.end > before)
        .map((m) => ({
          from: charOfLetter(t.data, Math.max(0, m.start - before)),
          to: charAfterLetter(t.data, Math.min(n, m.end - before)),
          level: m.level,
        }))
        .filter((r) => r.to > r.from)
        .sort((a, b) => b.from - a.from);
      for (const r of ranges) {
        const inside = t.splitText(r.from);
        inside.splitText(r.to - r.from);
        const mark = document.createElement('mark');
        mark.className = 'pdf-mark';
        mark.dataset.level = r.level;
        if (underline) mark.dataset.underline = '';
        inside.replaceWith(mark);
        mark.append(inside);
      }
      before += n;
    }
  }
}
