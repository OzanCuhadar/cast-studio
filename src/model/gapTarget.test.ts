import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { checkProject } from '../rules/completeness';
import type { Gap } from '../rules/completeness';
import { gapLink } from './gapTarget';
import { addItem, createEmptyProject } from './operations';

const params = (link: string) => new URLSearchParams(link.split('?')[1]);

describe('gapLink', () => {
  const project = createWaterTankExample();
  const gaps = checkProject(project);

  it('opens the gap’s step and names the gap for the banner', () => {
    for (const gap of gaps) {
      const link = gapLink(project, gap);
      expect(link.startsWith(`/step/${gap.step}?`)).toBe(true);
      expect(params(link).get('gap')).toBe(gap.key);
    }
  });

  it('lights up an item that the step page shows', () => {
    let p = createEmptyProject('t');
    const loss = addItem(p, 'losses', { text: 'Overflow' });
    p = loss.project;
    const gap = checkProject(p).find((g) => g.rule === 'loss-without-hazard')!;
    expect(params(gapLink(p, gap)).get('item')).toBe(loss.item.id);
  });

  it('opens the right box on step 3, also for a broken arrow', () => {
    const link = project.links.find((l) => l.kind === 'control')!;
    const gap: Gap = {
      key: 'broken-arrow-unexplained:x',
      rule: 'broken-arrow-unexplained',
      step: 3,
      severity: 'check',
      itemId: link.id,
      message: '',
    };
    const p = params(gapLink(project, gap));
    expect(p.get('component')).toBe(link.sourceId);
    expect(p.get('item')).toBeNull(); // the arrow is not listed on step 3
  });

  it('does not point at an item the step page does not show', () => {
    const finding = project.findings[0]!;
    const gap: Gap = {
      key: 'finding-without-recommendation:x',
      rule: 'finding-without-recommendation',
      step: 5,
      severity: 'check',
      itemId: finding.id,
      message: '',
    };
    expect(params(gapLink(project, gap)).get('item')).toBeNull();
  });
});
