import { describe, expect, it } from 'vitest';
import { createImportedReportDemo } from '../../examples/sampleReport';
import { glowLevel, isDimmed, relatedTo } from './highlight';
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
