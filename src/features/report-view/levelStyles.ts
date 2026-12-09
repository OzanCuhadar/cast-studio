/** How the ranking levels look. Each has an icon and a word, never only a colour. */
import type { RelevanceLevel } from '../../engine/relevance';
import { CARD, CHIP, EDGE } from '../report-check/markStyles';

export const LEVEL_STYLE: Record<
  RelevanceLevel,
  { icon: string; word: string; row: string; chip: string }
> = {
  important: {
    icon: '✓',
    word: 'Important',
    row: `${CARD} ${EDGE.covered}`,
    chip: CHIP.covered,
  },
  maybe: { icon: '?', word: 'Maybe important', row: `${CARD} ${EDGE.check}`, chip: CHIP.check },
  mentioned: { icon: '·', word: 'Mentioned', row: `${CARD} ${EDGE.quiet}`, chip: CHIP.quiet },
  notRelevant: {
    icon: '–',
    word: 'Not relevant',
    row: `${CARD} ${EDGE.none} text-ink-soft opacity-70`,
    chip: 'border border-line bg-surface text-ink-soft',
  },
};

export const LEVELS: RelevanceLevel[] = ['important', 'maybe', 'mentioned', 'notRelevant'];
