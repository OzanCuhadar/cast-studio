import { describe, expect, it } from 'vitest';
import { applyDraft } from '../engine/applyDraft';
import { emptyDraft } from '../ai/draftSchema';
import type { Draft } from '../ai/draftSchema';
import { buildMarkdownReport } from '../export/markdownReport';
import { parseProject } from '../export/jsonIO';
import { createWaterTankExample } from '../examples/waterTank';
import { draftCounts, draftNote, draftSummary, markDrafted } from './draftMarks';
import { addItem, createEmptyProject, updateItem } from './operations';

function smallDraft(): Draft {
  const draft = emptyDraft();
  draft.losses.push({ ref: 'L1', text: 'A person was injured.', passageIds: [], reasons: [] });
  draft.components.push({
    name: 'Operator',
    kind: 'human',
    responsibilities: 'Watch the level.',
    passageIds: [],
    reasons: [],
  });
  draft.findings.push({
    ref: 'F1',
    component: 'Operator',
    category: 'processModelFlaw',
    text: 'Believed the level was normal.',
    believed: 'The level was normal.',
    actually: 'The tank was full.',
    hazardRefs: [],
    arrowRefs: [],
    passageIds: [],
    reasons: [],
  });
  return draft;
}

describe('draft marks', () => {
  const drafted = applyDraft(createEmptyProject('Test'), [], smallDraft(), 'rules');

  it('marks every drafted item with who drafted it', () => {
    const counts = draftCounts(drafted);
    expect(counts.rules).toBeGreaterThan(0);
    expect(counts.ai).toBe(0);
    expect(counts.unchecked).toBe(counts.rules);
  });

  it('leaves the engineer’s own items unmarked', () => {
    const own = addItem(createEmptyProject('Own'), 'losses', { text: 'Injury' });
    const later = markDrafted(
      own.project,
      addItem(own.project, 'losses', { text: 'Damage' }).project,
      'ai',
    );
    expect(later.losses.map((l) => l.origin)).toEqual([undefined, 'ai']);
  });

  it('counts an edit of the words as checked, but not a move', () => {
    const finding = drafted.findings[0]!;
    const moved = updateItem(drafted, 'components', drafted.components[0]!.id, {
      position: { x: 5, y: 5 },
    });
    expect(moved.components[0]!.checked).toBeUndefined();
    const edited = updateItem(drafted, 'findings', finding.id, { text: 'Reworded.' });
    expect(edited.findings[0]!.checked).toBe(true);
  });

  it('notes unchecked drafts in the exports', () => {
    expect(draftSummary(drafted)).toMatch(/drafted by rules; \d+ not yet checked/);
    const md = buildMarkdownReport(drafted);
    expect(md).toContain('(Rules draft, not checked)');
    expect(draftNote({ origin: 'ai', checked: true })).toBe('');
    expect(draftSummary(createWaterTankExample())).toBe('');
  });

  it('opens old files without marks', () => {
    const old = createWaterTankExample();
    const result = parseProject(JSON.stringify(old));
    expect(result.ok && result.project.losses[0]!.origin).toBeUndefined();
  });
});
