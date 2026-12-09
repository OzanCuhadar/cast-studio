/** A sentence with the words that matched the search marked, so the engineer sees why it was found. */
import { stem } from '../../engine/relevance';

export function HighlightedText({ text, matched }: { text: string; matched: string[] }) {
  if (matched.length === 0) return <>{text}</>;
  const terms = new Set(matched);
  // Split into words and the spaces/punctuation between them, keeping both.
  const parts = text.split(/([\p{L}\p{N}]+)/u);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 && part.length > 2 && terms.has(stem(part)) ? (
          <mark key={i} className="rounded-sm bg-rose/30 px-0.5 text-inherit">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}
