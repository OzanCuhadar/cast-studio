/**
 * "+ New item from this sentence": creates a CAST item (a box, hazard, finding …) from the
 * picked sentences, linked to all of them. Its text is the selected words if there are any,
 * otherwise the sentences.
 */
import { NEW_FROM_SENTENCE_LABEL } from '../../model/engineerDecisions';
import type { NewFromSentence } from '../../model/engineerDecisions';
import { useProjectStore } from '../../store/projectStore';
import { useUiStore } from '../../store/uiStore';

export function NewItemMenu({
  reportId,
  passageId,
  passageIds,
  text,
  quote,
  componentId,
}: {
  reportId: string;
  /** One sentence … */
  passageId?: string;
  /** … or several (a text selection). */
  passageIds?: string[];
  /** The sentences' text. */
  text: string;
  /** The selected words, used as the item's text when given. */
  quote?: string;
  /** When set, "Finding for this box" is offered. */
  componentId?: string;
}) {
  const createFromPassages = useProjectStore((s) => s.createFromPassages);
  const openReport = useUiStore((s) => s.openReport);
  const ids = passageIds ?? (passageId ? [passageId] : []);
  const kinds = (Object.keys(NEW_FROM_SENTENCE_LABEL) as NewFromSentence[]).filter(
    (k) => k !== 'findings' || componentId,
  );

  return (
    <select
      aria-label={`New item from sentence ${ids.join(', ')}`}
      className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-xs text-ink-soft hover:border-ink"
      value=""
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => {
        const kind = e.target.value as NewFromSentence;
        const id = createFromPassages(
          kind,
          { reportId, passageIds: ids, text: quote ?? text, quote },
          componentId,
        );
        // Show the new item with its (green) sentences, so the engineer sees what happened.
        if (id) openReport(id);
      }}
    >
      <option value="" disabled>
        + New item…
      </option>
      {kinds.map((k) => (
        <option key={k} value={k}>
          {NEW_FROM_SENTENCE_LABEL[k]}
        </option>
      ))}
    </select>
  );
}
