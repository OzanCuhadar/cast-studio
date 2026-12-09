/**
 * The "i" on a report sentence: which parts of the CAST analysis it is about. Boxes (with
 * their type: human, controlled process …), arrows, findings, hazards and so on, with the
 * reasoning saved when they were linked, and what the check still asks about it.
 */
import { evidenceNotes, linkedItems, suggestionsFor } from '../../model/evidence';
import { describeItem } from '../../model/items';
import type { Project } from '../../model/schema';

const TYPE_STYLE: Record<string, string> = {
  components: 'bg-chip-box-bg text-chip-box',
  links: 'bg-chip-arrow-bg text-chip-arrow',
  findings: 'bg-chip-finding-bg text-chip-finding',
};

export function SentenceInfo({
  project,
  reportId,
  passageId,
  onShow,
}: {
  project: Project;
  reportId: string;
  passageId: string;
  /** Show the item (e.g. focus it in the diagram). */
  onShow?: (itemId: string) => void;
}) {
  const items = linkedItems(project, passageId, reportId)
    .map((id) => describeItem(project, id))
    .filter((d) => d !== undefined);
  const open = suggestionsFor(project, passageId, reportId).filter((s) => s.status === 'open');
  return (
    <div className="space-y-2 text-left font-sans text-xs leading-snug text-ink">
      <p className="font-bold">
        Sentence {passageId}
        {items.length > 0 ? ' is used by' : ''}
      </p>
      {items.length === 0 && <p className="text-ink-soft">No CAST item uses it yet.</p>}
      <ul className="space-y-1.5">
        {items.map((d) => {
          const note = evidenceNotes(project, passageId, d.id, reportId)[0]?.note;
          return (
            <li key={d.id}>
              <button
                type="button"
                disabled={!onShow}
                onClick={() => onShow?.(d.id)}
                className="block w-full rounded-md p-1.5 text-left transition enabled:hover:bg-ink/5"
              >
                <span className="flex flex-wrap items-center gap-1">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      TYPE_STYLE[d.key] ?? 'bg-ink/5 text-ink-soft'
                    }`}
                  >
                    {d.type}
                    {d.kind && ` · ${d.kind}`}
                  </span>
                  <span className="font-mono font-semibold">{d.code}</span>
                </span>
                <span className="mt-0.5 line-clamp-2 block">{d.text}</span>
                {note && (
                  <span className="mt-0.5 line-clamp-2 block text-ink-soft italic">{note}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {open.length > 0 && (
        <div className="border-t border-line pt-1.5">
          <p className="font-semibold text-check">? To check</p>
          {open.map((s) => (
            <p key={s.id} className="mt-0.5">
              <span className="font-semibold">{s.title}</span>
              {typeof s.proposal.fields.text === 'string' && ` — ${s.proposal.fields.text}`}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
