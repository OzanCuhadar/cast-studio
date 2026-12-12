/** Colours and names for the kinds of wording CAST warns about (see rules/blameLinter.ts). */
import type { WordingKind } from '../rules/blameLinter';

export const WORDING_STYLE: Record<WordingKind, { label: string; mark: string }> = {
  blame: { label: 'Blame', mark: 'bg-missing-bg text-missing decoration-missing' },
  hindsight: { label: 'Hindsight', mark: 'bg-check-bg text-check decoration-check' },
  rootCause: {
    label: 'Single cause',
    mark: 'bg-violet/15 text-[#5b3fc4] dark:text-[#c4b5fd] decoration-violet',
  },
  weakFix: {
    label: 'Weak recommendation',
    mark: 'bg-sky/30 text-[#11609c] dark:text-[#8cc8f7] decoration-azure',
  },
};
