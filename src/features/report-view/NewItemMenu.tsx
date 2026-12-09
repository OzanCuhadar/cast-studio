/** "+ New item from this sentence": creates a CAST item with the sentence as its text, linked to it. */
import { NEW_FROM_SENTENCE_LABEL } from '../../model/engineerDecisions';
import type { NewFromSentence } from '../../model/engineerDecisions';
import { useProjectStore } from '../../store/projectStore';
import { useUiStore } from '../../store/uiStore';

export function NewItemMenu({
  reportId,
  passageId,
  text,
  componentId,
}: {
  reportId: string;
  passageId: string;
  text: string;
  /** When set, "Finding for this box" is offered. */
  componentId?: string;
}) {
  const createFromPassage = useProjectStore((s) => s.createFromPassage);
  const openReport = useUiStore((s) => s.openReport);
  const kinds = (Object.keys(NEW_FROM_SENTENCE_LABEL) as NewFromSentence[]).filter(
    (k) => k !== 'findings' || componentId,
  );

  return (
    <select
      aria-label={`New item from sentence ${passageId}`}
      className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-xs text-ink-soft hover:border-ink"
      value=""
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => {
        const kind = e.target.value as NewFromSentence;
        const id = createFromPassage(kind, { reportId, passageId, text }, componentId);
        // Show the new item with its (green) sentence, so the engineer sees what happened.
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
