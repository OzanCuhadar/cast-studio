/**
 * How each mark looks. Every mark has an icon and a word, never only a colour.
 *
 * The colours are shades of the brand gradient, not traffic lights:
 * covered = mint → sky, check = peach → rose, missing = pink → orchid.
 * A marked sentence is a white card with a thin gradient edge on the left (`row`).
 */
import type { ItemMark, PassageMark } from '../../model/evidence';

/** White card with a 4px gradient edge; add the edge colours with `edge`. */
export const CARD =
  'relative overflow-hidden rounded-xl border border-line/70 bg-surface shadow-[0_1px_2px_rgb(23_24_28/0.04)] before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-linear-to-b';

export const EDGE = {
  covered: 'before:from-[#34c3a8] before:to-[#7cc8f5]',
  check: 'before:from-peach before:to-rose',
  missing: 'before:from-pink before:to-orchid',
  quiet: 'before:from-line before:to-line',
  none: 'before:bg-none',
} as const;

/** Soft pill for numbers and words, e.g. "2.3 ✓". */
export const CHIP = {
  covered: 'bg-ok-bg text-ok',
  check: 'bg-check-bg text-check',
  missing: 'bg-missing-bg text-missing',
  quiet: 'bg-ink/5 text-ink-soft',
} as const;

export const PASSAGE_MARK: Record<
  PassageMark,
  { icon: string; word: string; row: string; chip: string }
> = {
  covered: { icon: '✓', word: 'Covered', row: `${CARD} ${EDGE.covered}`, chip: CHIP.covered },
  check: { icon: '?', word: 'Check', row: `${CARD} ${EDGE.check}`, chip: CHIP.check },
  missing: { icon: '!', word: 'Missing', row: `${CARD} ${EDGE.missing}`, chip: CHIP.missing },
  dismissed: {
    icon: '–',
    word: 'Not related',
    row: `${CARD} ${EDGE.quiet} text-ink-soft`,
    chip: CHIP.quiet,
  },
  none: { icon: '', word: '', row: 'rounded-xl border border-transparent', chip: CHIP.quiet },
};

export const ITEM_MARK: Record<ItemMark, { icon: string; word: string; chip: string }> = {
  covered: { icon: '✓', word: 'In the report', chip: CHIP.covered },
  beyond: { icon: '○', word: 'Beyond the report', chip: CHIP.quiet },
};

/** Applied to whatever glows on both sides while the user points at something. */
export const GLOW = 'ring-4 ring-focus shadow-[0_0_20px_rgba(182,109,242,0.55)]';

/** Applied to everything else while something is focused, so the linked parts stand out. */
export const DIM = 'opacity-40';

/** Hover: a soft outline only. Click (focus): strong glow and slightly larger. */
export function glowClass(level: 'soft' | 'strong' | undefined): string {
  if (level === 'strong') return `${GLOW} scale-[1.015]`;
  if (level === 'soft') return 'ring-2 ring-focus/60';
  return '';
}
