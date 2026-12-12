/** The "Why?" panel: explains a mark in plain words. */
import { X } from 'lucide-react';
import { Button } from '../../components/ui';
import {
  evidenceNotes,
  itemMark,
  linkedPassages,
  passageMark,
  suggestionsFor,
} from '../../model/evidence';
import type { Project } from '../../model/schema';
import { ghostSuggestions, ghostId } from './highlight';
import type { Target } from './highlight';
import { ITEM_MARK, PASSAGE_MARK } from './markStyles';

export function ReasoningPanel({
  project,
  target,
  reportId,
  onClose,
}: {
  project: Project;
  target: Target;
  /** The shown report: a passage number is read in it. */
  reportId?: string;
  onClose: () => void;
}) {
  return (
    <aside
      className="max-h-56 shrink-0 overflow-auto border-t-4 border-focus bg-surface px-6 py-4"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1 text-sm">
          {target.type === 'passage' ? (
            <PassageReasoning project={project} passageId={target.id} reportId={reportId} />
          ) : (
            <ItemReasoning project={project} itemId={target.id} />
          )}
        </div>
        <Button variant="ghost" onClick={onClose} aria-label="Close reasoning">
          <X />
        </Button>
      </div>
    </aside>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2 font-bold">
      <span className="mr-2 text-accent">ⓘ Reasoning</span>
      {children}
    </p>
  );
}

function PassageReasoning({
  project,
  passageId,
  reportId,
}: {
  project: Project;
  passageId: string;
  reportId?: string;
}) {
  const mark = PASSAGE_MARK[passageMark(project, passageId, reportId)];
  const suggestions = suggestionsFor(project, passageId, reportId);
  const notes = [
    ...new Set(evidenceNotes(project, passageId, undefined, reportId).map((e) => e.note ?? '')),
  ].filter(Boolean);
  return (
    <>
      <Heading>
        Passage {passageId} is marked “{mark.icon} {mark.word || 'Not marked'}”
      </Heading>
      <ul className="space-y-1.5">
        {suggestions.map((s) => (
          <li key={s.id}>
            <span className="font-semibold">{s.title}</span>
            {s.status !== 'open' && (
              <span className="text-ink-soft">
                {' '}
                ({s.status === 'added' ? 'added to the CAST' : 'marked not related'})
              </span>
            )}
            : {s.reasoning}
          </li>
        ))}
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
        {suggestions.length === 0 && notes.length === 0 && (
          <li className="text-ink-soft">
            The check found nothing in this passage that the CAST needs.
          </li>
        )}
      </ul>
    </>
  );
}

function ItemReasoning({ project, itemId }: { project: Project; itemId: string }) {
  const ghost = ghostSuggestions(project).find((s) => ghostId(s) === itemId);
  if (ghost) {
    return (
      <>
        <Heading>Proposed component: {String(ghost.proposal.fields.name ?? '')}</Heading>
        <p>
          <span className="font-semibold">From passage {ghost.passageId}.</span> {ghost.reasoning}
        </p>
        <p className="mt-1 text-ink-soft">
          Use “+ Add to diagram” next to passage {ghost.passageId} to add it.
        </p>
      </>
    );
  }

  const all = [
    ...project.losses,
    ...project.hazards,
    ...project.constraints,
    ...project.events,
    ...project.components,
    ...project.links,
    ...project.findings,
    ...project.systemicFactors,
    ...project.recommendations,
    ...project.questions,
  ];
  const item = all.find((i) => i.id === itemId);
  const mark = ITEM_MARK[itemMark(project, itemId)];
  const passages = linkedPassages(project, itemId);

  return (
    <>
      <Heading>
        {item?.code ?? 'Item'} is marked “{mark.icon} {mark.word}”
      </Heading>
      {passages.length === 0 ? (
        <p>
          No passage of the report mentions this. That is normal for parts of the analysis the
          engineer adds beyond the report (CAST often goes deeper than an official report), but it
          is worth checking that it is correct.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {passages.map((p) => (
            <li key={p}>
              <span className="font-semibold">Passage {p}:</span>{' '}
              {evidenceNotes(project, p, itemId)[0]?.note ?? 'Linked to this passage.'}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
