/** How a gap looks: an icon and a word as well as a colour, so colour is never the only signal. */
export const GAP_STYLE = {
  missing: { icon: '!', word: 'Missing', className: 'bg-missing-bg text-missing' },
  check: { icon: '?', word: 'Check', className: 'bg-check-bg text-check' },
} as const;
