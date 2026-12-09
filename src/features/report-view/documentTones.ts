/**
 * The colours sentences get in the report document (PDF or text). Each colour also has a word
 * in the legend and in the sentence bar, never only a colour.
 */
import type { RelevanceLevel } from '../../engine/relevance';
import type { PassageMark } from '../../model/evidence';

export type Tone = 'green' | 'orange' | 'pink' | 'grey';

/** For flowing text (not PDF): the same tones as Tailwind classes. */
export const TONE_CLASS: Record<Tone, string> = {
  green: 'bg-[#34c3a8]/30',
  orange: 'bg-peach/30',
  pink: 'bg-pink/30',
  grey: 'bg-ink-soft/15',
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
