/**
 * Report evidence: which report passages a CAST item is based on, and what the
 * report check suggests adding. Pure functions, no React, unit-tested.
 */
import { newId } from './ids';
import { COLLECTION_KEYS } from './items';
import { addItem } from './operations';
import { ITEM_SCHEMA } from './schema';
import type { CollectionKey, EvidenceLink, NewItem, Project, Suggestion } from './schema';

/** Mark of a report passage: green, orange, red, grey (decided "not related") or none. */
export type PassageMark = 'covered' | 'check' | 'missing' | 'dismissed' | 'none';

/** Mark of a CAST item: backed by the report, or only from the engineer's own analysis. */
export type ItemMark = 'covered' | 'beyond';

const accepted = (project: Project) => project.evidence.filter((e) => e.status === 'accepted');

/** Same passage; with `reportId` also the same report (ids like "2.3" repeat across reports). */
const at = (x: { passageId: string; reportId: string }, passageId: string, reportId?: string) =>
  x.passageId === passageId && (reportId === undefined || x.reportId === reportId);

export function suggestionsFor(
  project: Project,
  passageId: string,
  reportId?: string,
): Suggestion[] {
  return project.suggestions.filter((s) => at(s, passageId, reportId));
}

export function passageMark(project: Project, passageId: string, reportId?: string): PassageMark {
  const suggestions = suggestionsFor(project, passageId, reportId);
  const open = suggestions.filter((s) => s.status === 'open');
  if (open.some((s) => s.severity === 'missing')) return 'missing';
  if (open.length > 0) return 'check';
  const evidence = project.evidence.filter((e) => at(e, passageId, reportId));
  if (evidence.some((e) => e.status === 'accepted')) return 'covered';
  if (suggestions.some((s) => s.status === 'dismissed')) return 'dismissed';
  if (evidence.some((e) => e.status === 'dismissed')) return 'dismissed';
  return 'none';
}

export function itemMark(project: Project, itemId: string): ItemMark {
  return accepted(project).some((e) => e.itemId === itemId) ? 'covered' : 'beyond';
}

/** CAST item ids backed by a passage. */
export function linkedItems(project: Project, passageId: string, reportId?: string): string[] {
  return [
    ...new Set(
      accepted(project)
        .filter((e) => at(e, passageId, reportId))
        .map((e) => e.itemId),
    ),
  ];
}

/** Does the sentence have anything behind its "i": items that use it, or open questions? */
export function hasSentenceInfo(project: Project, passageId: string, reportId?: string): boolean {
  return (
    linkedItems(project, passageId, reportId).length > 0 ||
    suggestionsFor(project, passageId, reportId).some((s) => s.status === 'open')
  );
}

/** Passage ids a CAST item is based on, in report order. */
export function linkedPassages(project: Project, itemId: string): string[] {
  const ids = new Set(
    accepted(project)
      .filter((e) => e.itemId === itemId)
      .map((e) => e.passageId),
  );
  return [...ids].sort(comparePassageIds);
}

/** Why an item is linked to a passage (the reasoning saved with the evidence). */
export function evidenceNotes(
  project: Project,
  passageId: string,
  itemId?: string,
  reportId?: string,
): EvidenceLink[] {
  return accepted(project).filter(
    (e) => at(e, passageId, reportId) && (itemId === undefined || e.itemId === itemId),
  );
}

/** "2.10" comes after "2.9". */
export function comparePassageIds(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Why "Add to CAST" cannot add this suggestion, or null when it can. */
export function cannotApply(project: Project, suggestionId: string): string | null {
  const suggestion = project.suggestions.find((s) => s.id === suggestionId);
  if (!suggestion) return 'This suggestion no longer exists.';
  if (suggestion.status !== 'open') return 'This suggestion was already decided.';
  const { key, fields } = suggestion.proposal;
  const result = ITEM_SCHEMA[key].safeParse({ ...fields, id: 'x', code: 'x' });
  if (result.success) return null;
  const issue = result.error.issues[0];
  return `The proposed item is incomplete (${issue?.path.join('.') || key}: ${issue?.message ?? 'invalid'}). Add it by hand instead.`;
}

/**
 * "Add to CAST": creates the proposed item (and arrow, for a new box), links it to the
 * passage as evidence, and marks the suggestion as added. Invalid proposals are ignored
 * (`cannotApply` says why).
 */
export function applySuggestion(project: Project, suggestionId: string): Project {
  const suggestion = project.suggestions.find((s) => s.id === suggestionId);
  if (!suggestion || suggestion.status !== 'open') return project;
  const { key, fields, link } = suggestion.proposal;

  const valid = ITEM_SCHEMA[key].safeParse({ ...fields, id: 'x', code: 'x' }).success;
  if (!valid) return project;

  // The engineer accepted it, so it counts as checked; it still says who proposed it.
  const marks = { origin: suggestion.source ?? 'ai', checked: true };
  const created = addItem(
    project,
    key as CollectionKey,
    {
      ...fields,
      ...marks,
    } as unknown as NewItem<CollectionKey>,
  );
  let next = created.project;
  const newIds = [created.item.id];

  const otherExists = link && next.components.some((c) => c.id === link.otherId);
  if (link && key === 'components' && otherExists) {
    const arrow = addItem(next, 'links', {
      kind: link.kind,
      label: link.label,
      sourceId: link.newIsSource ? created.item.id : link.otherId,
      targetId: link.newIsSource ? link.otherId : created.item.id,
    });
    next = arrow.project;
    newIds.push(arrow.item.id);
  }

  const evidence: EvidenceLink[] = newIds.map((itemId) => ({
    id: newId(),
    itemId,
    reportId: suggestion.reportId,
    passageId: suggestion.passageId,
    source: 'ai',
    status: 'accepted',
    note: suggestion.reasoning,
  }));

  return {
    ...next,
    evidence: [...next.evidence, ...evidence],
    suggestions: next.suggestions.map((s) =>
      s.id === suggestionId ? { ...s, status: 'added', addedItemId: created.item.id } : s,
    ),
  };
}

/** Undo "Not related" / "Dismiss" on a suggestion: it is open again. */
export function reopenSuggestion(project: Project, suggestionId: string): Project {
  return {
    ...project,
    suggestions: project.suggestions.map((s) =>
      s.id === suggestionId && s.status === 'dismissed' ? { ...s, status: 'open' } : s,
    ),
  };
}

/**
 * "Not related" on a sentence the analysis uses: its links to items become "dismissed"
 * (kept, so the decision and the reasoning are not lost). Items and arrows stay; the check
 * lists items that have no report sentence left.
 */
export function unlinkSentence(project: Project, reportId: string, passageId: string): Project {
  return {
    ...project,
    evidence: project.evidence.map((e) =>
      e.status === 'accepted' && at(e, passageId, reportId)
        ? { ...e, status: 'dismissed', dismissedBy: 'check' }
        : e,
    ),
  };
}

/** Undo `unlinkSentence`. */
export function relinkSentence(project: Project, reportId: string, passageId: string): Project {
  return {
    ...project,
    evidence: project.evidence.map((e) =>
      e.status === 'dismissed' &&
      at(e, passageId, reportId) &&
      // Links hidden by "Not related" (the engineer's own too); older files only marked AI links.
      (e.dismissedBy === 'check' || (e.dismissedBy === undefined && e.source === 'ai'))
        ? { ...e, status: 'accepted', dismissedBy: undefined }
        : e,
    ),
  };
}

export interface RecheckResult {
  project: Project;
  /** Suggestions opened again because the item added from them was deleted. */
  reopened: number;
  /** New questions about report wording that were not asked yet. */
  added: number;
  /** Items that a sentence once supported but no sentence supports any more. */
  unsupported: string[];
}

/**
 * "Run check again": brings the check up to date with the analysis as it is now.
 * `newCritique` is the report critique (rules/reportCritique) as suggestions; only
 * sentences without any suggestion yet are added.
 */
export function recheck(project: Project, newCritique: Suggestion[] = []): RecheckResult {
  const ids = new Set(
    COLLECTION_KEYS.flatMap((key) => (project[key] as { id: string }[]).map((i) => i.id)),
  );
  let reopened = 0;
  const suggestions = project.suggestions.map((s) => {
    if (s.status === 'added' && s.addedItemId && !ids.has(s.addedItemId)) {
      reopened++;
      return { ...s, status: 'open' as const, addedItemId: undefined };
    }
    return s;
  });
  const asked = new Set(suggestions.map((s) => `${s.reportId}|${s.passageId}`));
  const fresh = newCritique.filter((s) => !asked.has(`${s.reportId}|${s.passageId}`));
  const evidence = project.evidence.filter((e) => ids.has(e.itemId));
  const backed = new Set(evidence.filter((e) => e.status === 'accepted').map((e) => e.itemId));
  const unsupported = [
    ...new Set(evidence.filter((e) => !backed.has(e.itemId)).map((e) => e.itemId)),
  ];
  return {
    project: { ...project, evidence, suggestions: [...suggestions, ...fresh] },
    reopened,
    added: fresh.length,
    unsupported,
  };
}

/** "Not related" / "Dismiss": keeps the decision so the next check does not ask again. */
export function dismissSuggestion(project: Project, suggestionId: string): Project {
  return {
    ...project,
    suggestions: project.suggestions.map((s) =>
      s.id === suggestionId && s.status === 'open' ? { ...s, status: 'dismissed' } : s,
    ),
  };
}
