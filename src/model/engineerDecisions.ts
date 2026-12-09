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
export type NewFromSentence = 'events' | 'losses' | 'hazards' | 'findings' | 'systemicFactors';

export const NEW_FROM_SENTENCE_LABEL: Record<NewFromSentence, string> = {
  events: 'Timeline event',
  losses: 'Loss',
  hazards: 'Hazard',
  findings: 'Finding for this box',
  systemicFactors: 'Systemic factor',
};

/**
 * "+ New item from this sentence": creates the item with the sentence as its text and
 * links it to the sentence. Findings need the box they belong to.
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
    findings: componentId
      ? { componentId, category: 'contribution', text: passage.text, hazardIds: [] }
      : null,
    systemicFactors: { category: 'other', text: passage.text, findingIds: [] },
  };
  if (!fields[kind]) return null;
  const created = addItem(project, kind as CollectionKey, fields[kind] as NewItem<CollectionKey>);
  const ref = { itemId: created.item.id, reportId: passage.reportId, passageId: passage.passageId };
  return { project: markImportant(created.project, ref), itemId: created.item.id };
}
