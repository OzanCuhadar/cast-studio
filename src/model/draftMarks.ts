/**
 * The line between the engineer's own work and drafts. Drafted items carry `origin` (Claude or
 * our rules) until the engineer checks them; the steps and the exports show which ones are
 * still unchecked. Pure.
 */
import { allItems, COLLECTION_KEYS } from './items';
import type { CollectionKey, Origin, Project } from './schema';

/** Fields that hold the engineer's words: editing one of them counts as checking the item. */
export const WORD_FIELDS = new Set([
  'text',
  'name',
  'label',
  'description',
  'believed',
  'actually',
  'statusNote',
  'evidence',
  'indicator',
  'actor',
  'owner',
  'time',
]);

export const ORIGIN_LABEL: Record<Origin, string> = {
  ai: 'AI draft',
  rules: 'Rules draft',
};

/** Marks every item that `project` has and `start` did not have as drafted by `source`. */
export function markDrafted(start: Project, project: Project, source: Origin): Project {
  const next = { ...project };
  for (const key of COLLECTION_KEYS) {
    const before = new Set((start[key] as { id: string }[]).map((item) => item.id));
    (next as Record<CollectionKey, unknown>)[key] = (project[key] as { id: string }[]).map(
      (item) => (before.has(item.id) ? item : { ...item, origin: source }),
    );
  }
  return next;
}

export function isUncheckedDraft(item: { origin?: Origin; checked?: boolean }): boolean {
  return item.origin !== undefined && item.checked !== true;
}

export interface DraftCounts {
  ai: number;
  rules: number;
  unchecked: number;
}

export function draftCounts(project: Project): DraftCounts {
  const items = allItems(project);
  return {
    ai: items.filter((i) => i.origin === 'ai').length,
    rules: items.filter((i) => i.origin === 'rules').length,
    unchecked: items.filter(isUncheckedDraft).length,
  };
}

/** One line for the top of an export, or '' when nothing was drafted. */
export function draftSummary(project: Project): string {
  const { ai, rules, unchecked } = draftCounts(project);
  if (ai + rules === 0) return '';
  const parts = [ai > 0 && `${ai} drafted by Claude`, rules > 0 && `${rules} drafted by rules`]
    .filter(Boolean)
    .join(', ');
  return unchecked === 0
    ? `Of the items, ${parts}; the engineer has checked all of them.`
    : `Of the items, ${parts}; ${unchecked} not yet checked by the engineer (marked “not checked”).`;
}

/** " (AI draft, not checked)" after an item's text in exports, or ''. */
export function draftNote(item: { origin?: Origin; checked?: boolean }): string {
  return isUncheckedDraft(item) ? ` (${ORIGIN_LABEL[item.origin!]}, not checked)` : '';
}
