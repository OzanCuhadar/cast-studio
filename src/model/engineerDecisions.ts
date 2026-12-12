/**
 * What the engineer decides about report sentences in "Show in report".
 * Stored as evidence links (source "manual"), so the ranking engine learns from them.
 * Pure functions, unit-tested.
 */
import { newId } from './ids';
import { addItem } from './operations';
import type { CollectionKey, EvidenceLink, NewItem, Project } from './schema';

interface Ref {
  itemId: string;
  reportId: string;
  passageId: string;
}

const isFor = (e: EvidenceLink, r: Ref) =>
  e.itemId === r.itemId && e.reportId === r.reportId && e.passageId === r.passageId;

const manual = (r: Ref, status: EvidenceLink['status']): EvidenceLink => ({
  id: newId(),
  ...r,
  source: 'manual',
  status,
});

/** "Mark important": the sentence is linked to the item (green). */
export function markImportant(project: Project, ref: Ref): Project {
  const kept = project.evidence.filter((e) => !isFor(e, ref) || e.status === 'accepted');
  const already = kept.some((e) => isFor(e, ref));
  return { ...project, evidence: already ? kept : [...kept, manual(ref, 'accepted')] };
}

/**
 * "Link to…": links one or more sentences of a report to any item (box, arrow, hazard …),
 * as the engineer's own accepted links. A link the AI made already becomes the engineer's own
 * (confirmed; its note is kept). The selected words, if any, are kept as the quote.
 */
export function linkPassages(
  project: Project,
  itemId: string,
  reportId: string,
  passageIds: string[],
  quote?: string,
): Project {
  const text = quote?.trim();
  return passageIds.reduce((p, passageId) => {
    const ref = { itemId, reportId, passageId };
    const next = markImportant(p, ref);
    return {
      ...next,
      evidence: next.evidence.map((link) =>
        isFor(link, ref) && link.status === 'accepted'
          ? { ...link, source: 'manual' as const, quote: link.quote ?? (text || undefined) }
          : link,
      ),
    };
  }, project);
}

/** "Not relevant": the sentence is hidden for this item, also if the AI had linked it. */
export function markNotRelevant(project: Project, ref: Ref): Project {
  return {
    ...project,
    evidence: [...project.evidence.filter((e) => !isFor(e, ref)), manual(ref, 'dismissed')],
  };
}

/** "Unlink" / "Undo": forget every decision about this item and sentence. */
export function unlinkPassage(project: Project, ref: Ref): Project {
  return { ...project, evidence: project.evidence.filter((e) => !isFor(e, ref)) };
}

/** Item types that can be created from a sentence. */
export type NewFromSentence =
  | 'events'
  | 'losses'
  | 'hazards'
  | 'constraints'
  | 'components'
  | 'findings'
  | 'systemicFactors'
  | 'assumptions'
  | 'recommendations';

export const NEW_FROM_SENTENCE_LABEL: Record<NewFromSentence, string> = {
  events: 'Timeline event',
  losses: 'Loss',
  hazards: 'Hazard',
  constraints: 'Safety constraint',
  components: 'Component in the control structure',
  findings: 'Finding for this component',
  systemicFactors: 'Systemic factor',
  assumptions: 'Assumption that turned out false',
  recommendations: 'Recommendation',
};

/** Box names are short: the selected words, or the start of the sentence. */
const BOX_NAME_MAX = 60;

function boxName(text: string): string {
  const t = text.trim().replace(/\s+/g, ' ');
  return t.length <= BOX_NAME_MAX ? t : `${t.slice(0, BOX_NAME_MAX - 1).trimEnd()}…`;
}

/** A new box goes to the right of the existing ones, on the top row. */
function nextBoxPosition(project: Project): { x: number; y: number } {
  if (project.components.length === 0) return { x: 0, y: 0 };
  const xs = project.components.map((c) => c.position.x);
  const ys = project.components.map((c) => c.position.y);
  return { x: Math.max(...xs) + 240, y: Math.min(...ys) };
}

/**
 * "+ New item from this sentence": creates the item with the sentence as its text and
 * links it to the sentence. Findings need the box they belong to. A box is named after the
 * text (the selected words, ideally) and placed next to the other boxes.
 */
export function createItemFromPassage(
  project: Project,
  kind: NewFromSentence,
  passage: { reportId: string; passageId: string; text: string },
  componentId?: string,
): { project: Project; itemId: string } | null {
  const fields: Record<NewFromSentence, unknown> = {
    events: { time: '', actor: '', description: passage.text },
    losses: { text: passage.text },
    hazards: { text: passage.text, lossIds: [] },
    constraints: { text: passage.text, hazardIds: [] },
    components: {
      name: boxName(passage.text),
      kind: 'controller',
      position: nextBoxPosition(project),
    },
    recommendations: {
      text: passage.text,
      addressesIds: [],
      priority: 'medium',
      owner: '',
    },
    findings: componentId
      ? { componentId, category: 'contribution', text: passage.text, hazardIds: [] }
      : null,
    systemicFactors: { category: 'other', text: passage.text, findingIds: [] },
    assumptions: { text: passage.text },
  };
  if (!fields[kind]) return null;
  const created = addItem(project, kind as CollectionKey, fields[kind] as NewItem<CollectionKey>);
  const ref = { itemId: created.item.id, reportId: passage.reportId, passageId: passage.passageId };
  return { project: markImportant(created.project, ref), itemId: created.item.id };
}

/**
 * The same for a selection of several sentences: the item gets the given text (the selected
 * words, or the sentences) and is linked to every selected sentence. One change, one undo.
 */
export function createItemFromPassages(
  project: Project,
  kind: NewFromSentence,
  selection: { reportId: string; passageIds: string[]; text: string; quote?: string },
  componentId?: string,
): { project: Project; itemId: string } | null {
  const first = selection.passageIds[0];
  if (!first) return null;
  const created = createItemFromPassage(
    project,
    kind,
    { reportId: selection.reportId, passageId: first, text: selection.text },
    componentId,
  );
  if (!created) return null;
  const linked = linkPassages(
    created.project,
    created.itemId,
    selection.reportId,
    selection.passageIds,
    selection.quote,
  );
  return { project: linked, itemId: created.itemId };
}
