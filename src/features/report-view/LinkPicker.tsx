/**
 * "Link to…": a searchable list of every item in the analysis (boxes, arrows, losses,
 * hazards, findings …), grouped by type. Picking one links the selected sentences to it.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link2 } from 'lucide-react';
import { Button } from '../../components/ui';
import { allItems, describeItem } from '../../model/items';
import type { ItemDescription } from '../../model/items';
import type { CollectionKey, Project } from '../../model/schema';

/** The order of the groups: the control structure first, as it is what reports describe most. */
const GROUP_ORDER: CollectionKey[] = [
  'components',
  'links',
  'losses',
  'hazards',
  'constraints',
  'events',
  'findings',
  'systemicFactors',
  'assumptions',
  'recommendations',
  'questions',
];

const GROUP_TITLE: Record<CollectionKey, string> = {
  components: 'Components',
  links: 'Control actions and feedback',
  losses: 'Losses',
  hazards: 'Hazards',
  constraints: 'Safety constraints',
  events: 'Timeline events',
  findings: 'Findings',
  systemicFactors: 'Systemic factors',
  assumptions: 'Assumptions that turned out false',
  recommendations: 'Recommendations',
  questions: 'Open questions',
};

export function LinkPicker({
  project,
  onPick,
  exclude,
}: {
  project: Project;
  onPick: (itemId: string) => void;
  /** An item not to offer (e.g. the one the panel already links to with its own button). */
  exclude?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const box = useRef<HTMLDivElement>(null);

  // Close when clicking outside or pressing Escape.
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items = allItems(project)
      .filter((i) => i.id !== exclude)
      .map((i) => describeItem(project, i.id))
      .filter((d): d is ItemDescription => d !== undefined)
      .filter((d) => !q || `${d.code} ${d.text} ${d.type} ${d.kind}`.toLowerCase().includes(q));
    return GROUP_ORDER.map((key) => ({ key, items: items.filter((d) => d.key === key) })).filter(
      (g) => g.items.length > 0,
    );
  }, [project, query, exclude]);

  return (
    <div ref={box} className="relative">
      <Button
        variant="secondary"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Link2 /> Link to…
      </Button>
      {open && (
        <div
          role="dialog"
          aria-label="Link the sentences to an item"
          className="absolute top-full right-0 z-30 mt-1 flex max-h-96 w-80 flex-col rounded-xl border border-line bg-surface shadow-xl"
        >
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search components, control actions, hazards …"
            aria-label="Search items"
            className="m-2 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm outline-none focus:border-ink"
          />
          <div className="min-h-0 flex-1 overflow-auto px-1 pb-2">
            {groups.length === 0 && (
              <p className="px-2 py-3 text-xs text-ink-soft">
                {query ? 'Nothing matches.' : 'This analysis has no items yet. Use “+ New item…”.'}
              </p>
            )}
            {groups.map((g) => (
              <div key={g.key} className="mt-1">
                <p className="px-2 py-1 text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  {GROUP_TITLE[g.key]}
                </p>
                {g.items.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      onPick(d.id);
                      setOpen(false);
                      setQuery('');
                    }}
                    className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-ink/5"
                  >
                    <span className="shrink-0 font-mono text-xs font-semibold">{d.code}</span>
                    <span className="line-clamp-2 min-w-0 flex-1">
                      {d.text || 'Unnamed'}
                      {d.kind && <span className="text-ink-soft"> · {d.kind}</span>}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
