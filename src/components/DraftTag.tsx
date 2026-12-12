/**
 * "AI draft" / "Rules draft" next to an item the engineer has not checked yet. "✓ Checked"
 * removes it; editing the item's words does the same.
 */
import { Check } from 'lucide-react';
import { ORIGIN_LABEL, isUncheckedDraft } from '../model/draftMarks';
import { findItem } from '../model/items';
import { useProjectStore } from '../store/projectStore';

export function DraftTag({ itemId }: { itemId: string }) {
  // Select the project (a stable reference), then look the item up: findItem builds a new
  // object each call, which as a store selector would re-render forever.
  const project = useProjectStore((s) => s.project);
  const item = project ? findItem(project, itemId) : undefined;
  const update = useProjectStore((s) => s.update);
  if (!item || !isUncheckedDraft(item)) return null;
  return (
    <span className="inline-flex shrink-0 items-center overflow-hidden rounded-full border border-check/40 text-xs font-semibold">
      <span
        className="bg-check-bg px-2 py-0.5 text-check"
        title="Written by a draft, not by you. Check it, then click “Checked”."
      >
        {ORIGIN_LABEL[item.origin!]}
      </span>
      <button
        type="button"
        onClick={() => update(item.key, item.id, { checked: true } as never)}
        className="inline-flex items-center gap-0.5 px-2 py-0.5 text-ink-soft hover:bg-ink/5 hover:text-ink"
        aria-label={`Mark ${item.code} as checked`}
      >
        <Check className="size-3" /> Checked
      </button>
    </span>
  );
}
