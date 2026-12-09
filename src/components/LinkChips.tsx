/** Clickable chips to link an item to other items, e.g. a hazard to its losses. */
import { itemLabel } from '../model/labels';

interface Option {
  id: string;
  code: string;
  text?: string;
  name?: string;
}

export function LinkChips({
  label,
  options,
  selected,
  onToggle,
  emptyText,
}: {
  label: string;
  options: Option[];
  selected: string[];
  onToggle: (id: string) => void;
  emptyText: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-semibold text-ink-soft">{label}</span>
      {options.length === 0 && <span className="text-xs text-ink-soft italic">{emptyText}</span>}
      {options.map((option) => {
        const on = selected.includes(option.id);
        return (
          <button
            key={option.id}
            type="button"
            title={itemLabel(option, 200)}
            aria-pressed={on}
            onClick={() => onToggle(option.id)}
            className={`rounded-full border px-2 py-0.5 font-mono text-xs transition ${
              on
                ? 'border-ink bg-ink text-paper'
                : 'border-line bg-surface text-ink-soft hover:border-ink'
            }`}
          >
            {on ? '✓ ' : '+ '}
            {option.code}
          </button>
        );
      })}
    </div>
  );
}
