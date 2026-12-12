import { describe, expect, it } from 'vitest';
import { createImportedReportDemo } from '../../examples/sampleReport';
import { checkCounts, glowLevel, isDimmed, passagesIn, relatedTo } from './highlight';
import type { Highlight } from './highlight';

const project = createImportedReportDemo();
const controller = project.components.find((c) => c.code === 'C-2')!.id;
const operator = project.components.find((c) => c.code === 'C-1')!.id;

describe('hover (soft) and click (strong) highlighting', () => {
  it('hover outlines the partners softly and fades nothing', () => {
    const h: Highlight = { soft: relatedTo(project, { type: 'passage', id: '2.3' }), strong: null };
    expect(glowLevel(h, 'items', controller)).toBe('soft');
    expect(glowLevel(h, 'items', operator)).toBeUndefined();
    expect(isDimmed(h, 'items', operator)).toBe(false);
  });

  it('click focuses: partners glow strongly and the rest fades', () => {
    const h: Highlight = { soft: null, strong: relatedTo(project, { type: 'passage', id: '2.3' }) };
    expect(glowLevel(h, 'items', controller)).toBe('strong');
    expect(isDimmed(h, 'items', operator)).toBe(true);
    expect(isDimmed(h, 'passages', '1.1')).toBe(true);
    expect(isDimmed(h, 'passages', '2.3')).toBe(false);
  });

  it('while focused, what the mouse points at is not faded', () => {
    const h: Highlight = {
      soft: relatedTo(project, { type: 'passage', id: '1.1' }),
      strong: relatedTo(project, { type: 'passage', id: '2.3' }),
    };
    expect(glowLevel(h, 'items', operator)).toBe('soft');
    expect(isDimmed(h, 'items', operator)).toBe(false);
  });
});

describe('several reports: the shown one decides', () => {
  // A second report with the same sentence numbers that nothing is linked to yet.
  const first = project.reports[0]!;
  const two = { ...project, reports: [first, { ...first, id: 'second', name: 'Second' }] };

  it('a sentence number glows its items only in its own report', () => {
    const passage = { type: 'passage' as const, id: '2.3' };
    expect(relatedTo(two, passage, first.id)?.items.has(controller)).toBe(true);
    expect(relatedTo(two, passage, 'second')?.items.size).toBe(0);
  });

  it("an item's sentences are those of the shown report", () => {
    const item = { type: 'item' as const, id: controller };
    expect(relatedTo(two, item, first.id)?.passages.has('2.3')).toBe(true);
    expect(relatedTo(two, item, 'second')?.passages.size).toBe(0);
    expect(passagesIn(two, controller, 'second')).toEqual([]);
  });

  it('counts only the shown report, and all reports without one', () => {
    const one = checkCounts(two, first.id);
    expect(checkCounts(two, 'second').covered).toBe(0);
    expect(checkCounts(two, 'second').beyond).toBe(one.beyond);
    expect(checkCounts(two).covered).toBe(one.covered);
  });
});
