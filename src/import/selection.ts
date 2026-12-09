/**
 * Selecting text in the report: the selection snaps to the whole sentences it touches, and
 * the selected words are kept as a quote when they are only part of those sentences.
 */

/** Ids in the order they first appear, each once. */
export function uniqueInOrder(ids: string[]): string[] {
  return [...new Set(ids)];
}

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** The longest quote kept with a link; longer selections are whole sentences anyway. */
export const QUOTE_MAX = 300;

/**
 * The quote for a selection: the selected words, unless they are (nearly) the whole of the
 * sentences they touch, or too short to mean anything.
 */
export function selectionQuote(selected: string, sentences: string[]): string | undefined {
  const words = squash(selected);
  if (words.length < 2) return undefined;
  const whole = squash(sentences.join(' '));
  if (words.length >= whole.length * 0.9) return undefined;
  return words.length > QUOTE_MAX ? `${words.slice(0, QUOTE_MAX - 1).trimEnd()}…` : words;
}

/** The sentences (data-passage elements inside root) that the browser's selection touches. */
export function passagesInSelection(root: HTMLElement, selection: Selection): string[] {
  if (selection.isCollapsed || selection.rangeCount === 0) return [];
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return [];
  const ids: string[] = [];
  for (const el of root.querySelectorAll<HTMLElement>('[data-passage]')) {
    if (el.dataset.passage && selection.containsNode(el, true)) ids.push(el.dataset.passage);
  }
  return uniqueInOrder(ids);
}
