import { markImportant } from './engineerDecisions';
import { describe, expect, it } from 'vitest';
import { applyDraft, critiqueSuggestions } from '../engine/applyDraft';
import { offlineDraft } from '../engine/offlineDraft';
import { createImportedReportDemo } from '../examples/sampleReport';
import { buildReports } from '../import/splitPassages';
import {
  applySuggestion,
  cannotApply,
  dismissSuggestion,
  hasSentenceInfo,
  linkedItems,
  passageMark,
  recheck,
  relinkSentence,
  reopenSuggestion,
  unlinkSentence,
} from './evidence';
import { describeItem, findItem } from './items';
import { createEmptyProject, removeItem } from './operations';

const demo = () => createImportedReportDemo();

describe('the check page buttons', () => {
  it('"+ Add to diagram" creates the box and its arrow, linked to the sentence', () => {
    const project = demo();
    const s = project.suggestions.find((x) => x.severity === 'missing')!;
    expect(cannotApply(project, s.id)).toBeNull();
    const next = applySuggestion(project, s.id);
    expect(next.components.length).toBe(project.components.length + 1);
    expect(next.links.length).toBe(project.links.length + (s.proposal.link ? 1 : 0));
    const added = next.suggestions.find((x) => x.id === s.id)!;
    expect(added.status).toBe('added');
    expect(linkedItems(next, s.passageId)).toContain(added.addedItemId);
  });

  it('"Not related" on a used sentence unlinks it, keeps the items, and Reopen undoes it', () => {
    const project = demo();
    const reportId = project.reports[0]!.id;
    const items = linkedItems(project, '2.3');
    expect(passageMark(project, '2.3', reportId)).toBe('covered');
    const unlinked = unlinkSentence(project, reportId, '2.3');
    expect(passageMark(unlinked, '2.3', reportId)).toBe('dismissed');
    expect(linkedItems(unlinked, '2.3')).toEqual([]);
    expect(items.every((id) => findItem(unlinked, id))).toBe(true);
    expect(passageMark(relinkSentence(unlinked, reportId, '2.3'), '2.3', reportId)).toBe('covered');
  });

  it('Reopen also brings back the engineer’s own links that "Not related" hid', () => {
    const project = demo();
    const reportId = project.reports[0]!.id;
    const itemId = project.losses[0]!.id;
    const own = markImportant(project, { itemId, reportId, passageId: '2.3' });
    const unlinked = unlinkSentence(own, reportId, '2.3');
    expect(linkedItems(unlinked, '2.3')).not.toContain(itemId);
    const back = relinkSentence(unlinked, reportId, '2.3');
    expect(linkedItems(back, '2.3')).toContain(itemId);
  });

  it('"Not related" on a suggestion can be reopened', () => {
    const project = demo();
    const s = project.suggestions.find((x) => x.status === 'open')!;
    const dismissed = dismissSuggestion(project, s.id);
    expect(dismissed.suggestions.find((x) => x.id === s.id)!.status).toBe('dismissed');
    expect(reopenSuggestion(dismissed, s.id).suggestions.find((x) => x.id === s.id)!.status).toBe(
      'open',
    );
  });

  it('deleting an item added from a suggestion makes its sentence ask again', () => {
    const project = demo();
    const s = project.suggestions.find((x) => x.status === 'open')!;
    const added = applySuggestion(project, s.id);
    const itemId = added.suggestions.find((x) => x.id === s.id)!.addedItemId!;
    const key = findItem(added, itemId)!.key;
    const removed = removeItem(added, key, itemId);
    expect(removed.suggestions.find((x) => x.id === s.id)!.status).toBe('open');
    expect(passageMark(removed, s.passageId)).not.toBe('none');
  });

  it('explains why a broken proposal cannot be added instead of doing nothing', () => {
    const project = demo();
    const s = project.suggestions.find((x) => x.status === 'open')!;
    const broken = {
      ...project,
      suggestions: project.suggestions.map((x) =>
        x.id === s.id ? { ...x, proposal: { ...x.proposal, fields: {} } } : x,
      ),
    };
    expect(cannotApply(broken, s.id)).toMatch(/incomplete/);
  });
});

describe('Run check again', () => {
  const TEXT = [
    '1 Factual Information',
    'The operator started the pump. The board determines that the probable cause of the overflow was the failure of the operator to watch the level.',
  ].join('\n');
  const reports = buildReports([{ name: 'r.txt', text: TEXT }]);
  const drafted = applyDraft(createEmptyProject('x'), reports, offlineDraft(reports[0]!), 'rules');
  const project = { ...drafted, reports };

  it('adds critique questions once, and turns an added critique into a question item', () => {
    expect(recheck(project, critiqueSuggestions(project)).added).toBe(0);
    const s = project.suggestions[0]!;
    const next = applySuggestion(project, s.id);
    const q = next.questions.at(-1)!;
    expect(describeItem(next, q.id)).toMatchObject({ type: 'Question', code: q.code });
  });

  it('reopens questions whose item was deleted and lists items left without a sentence', () => {
    const s = project.suggestions[0]!;
    const added = applySuggestion(project, s.id);
    const itemId = added.suggestions[0]!.addedItemId!;
    // Deleting by hand without the cascade (e.g. an older file): recheck still reopens it.
    const gone = { ...added, questions: added.questions.filter((q) => q.id !== itemId) };
    const result = recheck(gone);
    expect(result.reopened).toBe(1);
  });

  it('lists items that no report sentence supports any more', () => {
    const d = demo();
    const reportId = d.reports[0]!.id;
    const only = linkedItems(d, '2.3').filter((id) =>
      d.evidence.every((e) => e.itemId !== id || e.passageId === '2.3'),
    );
    expect(only.length).toBeGreaterThan(0);
    expect(recheck(unlinkSentence(d, reportId, '2.3')).unsupported).toEqual(
      expect.arrayContaining(only),
    );
  });

  it('the "i" knows which sentences have something to show', () => {
    const d = demo();
    expect(hasSentenceInfo(d, '2.3', d.reports[0]!.id)).toBe(true);
    expect(hasSentenceInfo(d, '4.2', d.reports[0]!.id)).toBe(false);
    const box = d.components.find((c) => c.kind === 'human')!;
    expect(describeItem(d, box.id)).toMatchObject({
      type: 'Component',
      kind: 'Human',
      text: box.name,
    });
    const arrow = d.links[0]!;
    expect(describeItem(d, arrow.id)!.text).toContain(' → ');
  });
});
