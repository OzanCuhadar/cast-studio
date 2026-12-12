/**
 * Chips to link an item to other items, e.g. a hazard to its losses.
 * - Few options (up to 6): every option is a chip; click to link or unlink.
 * - More options: only the linked ones show, with their words, and "+ Link…" opens a short
 *   list with search for the rest. This keeps long analyses from turning into walls of codes.
 */
import { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { itemLabel } from '../model/labels';

interface Option {
  id: string;
  code: string;
  text?: string;
  name?: string;
}

/** Above this many options, only the linked ones are shown as chips. */
export const FEW_OPTIONS = 6;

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
  if (options.length <= FEW_OPTIONS)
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
  return <ManyLinks label={label} options={options} selected={selected} onToggle={onToggle} />;
}

function ManyLinks({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: Option[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const listId = useId();
  const chosen = options.filter((o) => selected.includes(o.id));
  const q = query.trim().toLowerCase();
  const rest = options.filter(
    (o) => !selected.includes(o.id) && (!q || itemLabel(o, 400).toLowerCase().includes(q)),
  );
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-ink-soft">{label}</span>
        {chosen.map((option) => (
          <span
            key={option.id}
            title={itemLabel(option, 200)}
            className="inline-flex max-w-full items-center gap-1 rounded-full border border-ink bg-ink py-0.5 pr-1 pl-2 text-xs text-paper"
          >
            <span className="truncate">{itemLabel(option, 40)}</span>
            <button
              type="button"
              aria-label={`Unlink ${option.code}`}
              onClick={() => onToggle(option.id)}
              className="rounded-full p-0.5 hover:bg-paper/20"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-0.5 rounded-full border border-dashed border-line px-2 py-0.5 text-xs text-ink-soft hover:border-ink hover:text-ink"
        >
          <Plus className="size-3" /> Link…
        </button>
      </div>
      {open && (
        <div id={listId} className="rounded-xl border border-line bg-surface p-2 shadow-sm">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
            }}
            placeholder={`Search ${options.length} items …`}
            aria-label={`Search ${label.toLowerCase()}`}
            className="mb-1.5 w-full rounded-lg border border-line bg-surface px-2 py-1 text-xs"
          />
          <ul className="max-h-48 overflow-y-auto">
            {rest.length === 0 && <li className="px-2 py-1 text-xs text-ink-soft">No match.</li>}
            {rest.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  onClick={() => onToggle(option.id)}
                  className="w-full rounded-md px-2 py-1 text-left text-xs hover:bg-ink/5"
                >
                  {itemLabel(option, 90)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
