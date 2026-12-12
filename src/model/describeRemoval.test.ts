import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { addItem, describeRemoval, removeItem } from './operations';

describe('describeRemoval', () => {
  const project = createWaterTankExample();
  const id = (code: string) =>
    [...project.components, ...project.losses, ...project.findings].find((i) => i.code === code)!
      .id;

  it('names what a box takes with it', () => {
    expect(describeRemoval(project, 'components', id('C-2'))).toBe(
      'Delete C-2 “Tank controller”? This also removes 4 arrows and 4 findings. 2 links to it will be removed.',
    );
  });

  it('mentions links that point to the item', () => {
    expect(describeRemoval(project, 'losses', id('L-1'))).toContain(
      '2 links to it will be removed',
    );
  });

  it('asks nothing for an empty, unused item', () => {
    const empty = addItem(project, 'losses', { text: '' });
    expect(describeRemoval(empty.project, 'losses', empty.item.id)).toBeNull();
  });
});

describe('removeItem with the new links', () => {
  it('cleans answered questions and finding links when a finding goes', () => {
    const project = createWaterTankExample();
    const f3 = project.findings.find((f) => f.code === 'F-3')!.id;
    const after = removeItem(project, 'findings', f3);
    expect(after.questions[0]?.answeredByIds).toEqual([]);
  });
});
