/** Small clickable prompts ("Feedback delayed") that start a new item with that text. */
export function HintChips({
  hints,
  onPick,
  label = 'Ideas',
}: {
  hints: string[];
  onPick: (hint: string) => void;
  label?: string;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5" aria-label={label}>
      <span className="text-xs font-semibold text-ink-soft">{label}:</span>
      {hints.map((hint) => (
        <button
          key={hint}
          type="button"
          onClick={() => onPick(hint)}
          title={`Add a new item that starts with “${hint}”`}
          className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs text-ink-soft transition hover:border-accent hover:text-ink"
        >
          + {hint}
        </button>
      ))}
    </div>
  );
}
