/**
 * The colours sentences get in the report document (PDF or text). Each colour also has a word
 * in the legend and in the sentence bar, never only a colour.
 */
import type { RelevanceLevel } from '../../engine/relevance';
import type { PassageMark } from '../../model/evidence';
import type { HighlightLevel } from '../../model/schema';

export type Tone = 'green' | 'orange' | 'pink' | 'grey' | 'pen-high' | 'pen-medium' | 'pen-low';

/** A line under a sentence: used by the analysis (green), or the pen colour on the check page. */
export type Underline = 'linked' | 'pen-high' | 'pen-medium' | 'pen-low';

/** For flowing text (not PDF): the same tones as Tailwind classes. */
export const TONE_CLASS: Record<Tone, string> = {
  green: 'bg-mint/30',
  orange: 'bg-peach/30',
  pink: 'bg-pink/30',
  grey: 'bg-ink-soft/15',
  'pen-high': 'bg-[rgb(244_63_94/0.34)]',
  'pen-medium': 'bg-[rgb(245_165_36/0.4)]',
  'pen-low': 'bg-[rgb(120_140_170/0.28)]',
};

/** For flowing text: the underline as Tailwind classes. */
export const UNDERLINE_CLASS: Record<Underline, string> = {
  linked: 'underline decoration-mint decoration-2 underline-offset-2',
  'pen-high': 'underline decoration-[rgb(244_63_94)] decoration-2 underline-offset-2',
  'pen-medium': 'underline decoration-[rgb(245_165_36)] decoration-2 underline-offset-2',
  'pen-low': 'underline decoration-[rgb(120_140_170)] decoration-2 underline-offset-2',
};

/** The pen level → its tone (as background) or underline (on the check page). */
export const PEN_TONE: Record<HighlightLevel, 'pen-high' | 'pen-medium' | 'pen-low'> = {
  high: 'pen-high',
  medium: 'pen-medium',
  low: 'pen-low',
};

export const LEVEL_TONE: Partial<Record<RelevanceLevel, Tone>> = {
  important: 'green',
  maybe: 'orange',
  mentioned: 'grey',
};

export const MARK_TONE: Partial<Record<PassageMark, Tone>> = {
  covered: 'green',
  check: 'orange',
  missing: 'pink',
  dismissed: 'grey',
};
