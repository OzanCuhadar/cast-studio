/**
 * The actions on picked report sentences, the same in every report view (the report panel,
 * the Report page and the check page).
 */
import { X } from 'lucide-react';
import { Button } from '../../components/ui';
import type { RankedPassage } from '../../engine/relevance';
import { HIGHLIGHT_LABEL, HIGHLIGHT_LEVELS, sharedHighlight } from '../../model/highlights';
import { describeItem, findItem } from '../../model/items';
import type { Project } from '../../model/schema';
import { useProjectStore } from '../../store/projectStore';
import { LEVEL_STYLE } from './levelStyles';
import { LinkPicker } from './LinkPicker';
import { NewItemMenu } from './NewItemMenu';
import { PenDot } from './PenBar';

/**
 * The picked sentence(s), with what the engineer can do with them: see and remove links (AI
 * links are marked), link them to the target item or any item, make a new item, colour them.
 */
export function SentenceActions({
  project,
  reportId,
  passages,
  quote,
  rank,
  itemId,
  componentId,
  onShow,
  onClose,
}: {
  project: Project;
  reportId: string;
  passages: { id: string; text: string; page?: number }[];
  quote?: string;
  rank?: RankedPassage;
  itemId: string | null;
  componentId?: string;
  onShow: (itemId: string) => void;
  onClose: () => void;
}) {
  const highlight = useProjectStore((s) => s.highlight);
  const markNotRelevant = useProjectStore((s) => s.markNotRelevant);
  const unlink = useProjectStore((s) => s.unlinkPassage);
  const link = useProjectStore((s) => s.linkPassages);
  const ids = passages.map((p) => p.id);
  const first = passages[0]!;
  const single = passages.length === 1;
  const level = single ? rank?.level : undefined;
  const style = level ? LEVEL_STYLE[level] : undefined;
  const text = passages.map((p) => p.text).join(' ');
  const target = itemId ? findItem(project, itemId) : undefined;
  // What these sentences are linked to now (the engineer's or the AI's accepted links).
  const links = project.evidence.filter(
    (e) => e.reportId === reportId && ids.includes(e.passageId) && e.status === 'accepted',
  );
  const linked = [...new Set(links.map((e) => e.itemId))]
    .map((id) => describeItem(project, id))
    .filter((d) => d !== undefined);
  /** Only the AI linked it (the engineer has not confirmed it by linking it themselves). */
  const byAi = (id: string) => links.filter((e) => e.itemId === id).every((e) => e.source === 'ai');
  const pen = sharedHighlight(project, reportId, ids);
  const unlinkAll = (id: string) =>
    ids.forEach((passageId) => unlink({ itemId: id, reportId, passageId }));
  const targetLinked = target ? linked.some((d) => d.id === target.id) : false;

  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-2">
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-xs font-bold ${
            style ? style.chip : 'bg-ink/5 text-ink-soft'
          }`}
        >
          {single ? first.id : `${first.id}–${passages[passages.length - 1]!.id}`} {style?.icon}
        </span>
        <p className="line-clamp-3 flex-1 text-xs leading-relaxed">
          {quote ? (
            <>
              <span className="font-semibold">“{quote}”</span>
              <span className="text-ink-soft"> · in {passages.length} sentence(s)</span>
            </>
          ) : (
            text
          )}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close this selection"
          className="shrink-0 rounded-full p-0.5 text-ink-soft hover:bg-ink/5"
        >
          <X className="size-3.5" />
        </button>
      </div>
      {linked.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label="Linked to">
          {linked.map((d) => (
            <li
              key={d.id}
              className="inline-flex items-center rounded-full bg-ok-bg text-xs font-semibold text-ok"
            >
              <button
                type="button"
                onClick={() => onShow(d.id)}
                title={`${d.type}${d.kind ? ` · ${d.kind}` : ''}: ${d.text}${
                  byAi(d.id) ? ' · linked by the AI draft; link it yourself to confirm' : ''
                }`}
                className="rounded-l-full py-0.5 pl-2 hover:underline"
              >
                {d.code}
                {byAi(d.id) && (
                  <span className="ml-1 rounded bg-surface px-1 text-[9px] font-bold tracking-wide text-ink-soft">
                    AI
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => unlinkAll(d.id)}
                aria-label={`Unlink ${d.code}`}
                title="Unlink"
                className="rounded-r-full px-1.5 py-0.5 hover:bg-ok/15"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-auto text-xs font-semibold">
          {style ? `${style.icon} ${style.word}` : linked.length > 0 ? 'Linked' : 'Not linked'}
          {single && first.page ? (
            <span className="font-normal text-ink-soft"> · page {first.page}</span>
          ) : null}
        </span>
        {target && single && level === 'notRelevant' && (
          <Button variant="ghost" onClick={() => unlinkAll(target.id)}>
            Undo
          </Button>
        )}
        {target && single && (level === 'maybe' || level === 'mentioned') && (
          <Button
            variant="ghost"
            onClick={() => markNotRelevant({ itemId: target.id, reportId, passageId: first.id })}
          >
            Not relevant
          </Button>
        )}
        {target && !targetLinked && (
          <Button variant="primary" onClick={() => link(target.id, reportId, ids, quote)}>
            ✓ Link to {target.code}
          </Button>
        )}
        <LinkPicker
          project={project}
          exclude={targetLinked ? null : target?.id}
          onPick={(id) => link(id, reportId, ids, quote)}
        />
        <NewItemMenu
          reportId={reportId}
          passageIds={ids}
          text={text}
          quote={quote}
          componentId={componentId}
        />
      </div>
      <div className="flex flex-wrap items-center gap-1 text-xs text-ink-soft">
        <span className="mr-0.5">Pen:</span>
        {HIGHLIGHT_LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            aria-pressed={pen === lvl}
            onClick={() => highlight(reportId, ids, lvl)}
            className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-semibold transition ${
              pen === lvl ? 'bg-ink/10 text-ink' : 'hover:bg-ink/5'
            }`}
          >
            <PenDot level={lvl} />
            {HIGHLIGHT_LABEL[lvl]}
          </button>
        ))}
        {pen && (
          <button
            type="button"
            onClick={() => highlight(reportId, ids, null)}
            className="rounded-full px-1.5 py-0.5 hover:bg-ink/5"
          >
            Remove colour
          </button>
        )}
      </div>
    </div>
  );
}
