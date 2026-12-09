/** Shows blame, hindsight or single-cause wording found in a text, right under the field. */
import { lintBlame } from '../rules/blameLinter';
import { WORDING_STYLE } from './wordingStyle';

/** "Hindsight: it judges…" → "It judges…" (the label already names the kind). */
const why = (reason: string) => {
  const rest = reason.slice(reason.indexOf(':') + 2);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
};

export function BlameHint({ text }: { text: string }) {
  const matches = lintBlame(text);
  if (matches.length === 0) return null;
  return (
    <ul className="mt-1 space-y-0.5">
      {matches.map((m) => (
        <li key={`${m.start}-${m.phrase}`} className="text-xs text-check">
          <span className="font-semibold">
            ? {WORDING_STYLE[m.kind].label} wording “{m.phrase}”.
          </span>{' '}
          {why(m.reason)} Try: <span className="italic">{m.suggestion}</span>.
        </li>
      ))}
    </ul>
  );
}
