/**
 * Text with the flagged wording marked (blame, hindsight, single cause, weak fix).
 * Hovering a mark shows why it is flagged and what to write instead.
 */
import type { ReactNode } from 'react';
import type { BlameMatch } from '../rules/blameLinter';
import { WORDING_STYLE } from './wordingStyle';

export function LintedText({ text, matches }: { text: string; matches: BlameMatch[] }) {
  if (matches.length === 0) return <>{text}</>;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const m of matches) {
    if (m.start > at) parts.push(text.slice(at, m.start));
    parts.push(
      <mark
        key={m.start}
        title={`${m.reason} Try: ${m.suggestion}.`}
        className={`rounded-sm px-0.5 font-semibold underline decoration-wavy decoration-1 underline-offset-2 ${WORDING_STYLE[m.kind].mark}`}
      >
        {text.slice(m.start, m.end)}
      </mark>,
    );
    at = m.end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}
