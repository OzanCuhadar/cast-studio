import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { beliefGaps } from './beliefGaps';

describe('beliefGaps', () => {
  it('lists the controller’s wrong belief with the feedback that should have told it', () => {
    const rows = beliefGaps(createWaterTankExample());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ code: 'F-3', boxCode: 'C-2', feedback: ['FB-2'] });
    expect(rows[0]!.believed).toContain('62 %');
  });

  it('skips process model flaws with nothing believed or actual written', () => {
    const project = createWaterTankExample();
    const f3 = project.findings.find((f) => f.code === 'F-3')!;
    f3.believed = ' ';
    f3.actually = '';
    expect(beliefGaps(project)).toEqual([]);
  });

  it('falls back to every feedback into the box when the finding names none', () => {
    const project = createWaterTankExample();
    const f3 = project.findings.find((f) => f.code === 'F-3')!;
    f3.linkIds = [];
    const controller = project.components.find((c) => c.code === 'C-2')!;
    const fb = project.links.find((l) => l.code === 'FB-2')!;
    project.links.push({ ...fb, id: 'extra', code: 'FB-3', targetId: controller.id });
    expect(beliefGaps(project)[0]!.feedback).toEqual(['FB-2', 'FB-3']);
  });
});
