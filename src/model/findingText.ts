/**
 * "Believed … / Actually …" for process model flaws: the finding's text is written from the
 * two parts, unless the engineer has written their own text. Pure, unit-tested.
 */

export function beliefText(believed: string, actually: string): string {
  const b = believed.trim().replace(/\.$/, '');
  const a = actually.trim().replace(/\.$/, '');
  if (b && a) return `Believed ${b}, but actually ${a}.`;
  if (b) return `Believed ${b}.`;
  if (a) return `Actually ${a}.`;
  return '';
}

/**
 * The new text after the engineer edits "believed" or "actually": follows the two parts
 * while the text is empty or still the generated one; otherwise the engineer's text stays.
 */
export function nextFindingText(
  current: { text: string; believed: string; actually: string },
  next: { believed: string; actually: string },
): string {
  const generated = beliefText(current.believed, current.actually);
  const followsParts = current.text.trim() === '' || current.text === generated;
  return followsParts ? beliefText(next.believed, next.actually) : current.text;
}
