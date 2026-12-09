import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { buildTraceTree, countBreaks, involvedIn } from './trace';

describe('involvedIn', () => {
  it('combines the chosen boxes with the boxes and arrows of the findings that show the flaw', () => {
    const project = createWaterTankExample();
    const s1 = project.systemicFactors[0]!;
    const code = (id: string) =>
      [...project.components, ...project.links].find((c) => c.id === id)?.code;
    // The boxes, plus the arrows the findings are about.
    expect([...involvedIn(project, s1.id)].map(code).sort()).toEqual([
      'C-1',
      'C-2',
      'FB-1',
      'FB-2',
    ]);
  });
});
import type { TraceNode } from './trace';

const find = (nodes: TraceNode[], code: string): TraceNode | undefined => {
  for (const n of nodes) {
    if (n.code === code) return n;
    const found = find(n.children, code);
    if (found) return found;
  }
  return undefined;
};

describe('buildTraceTree', () => {
  const tree = buildTraceTree(createWaterTankExample());

  it('follows the chain from a loss down to its fix', () => {
    const loss = tree[0]!;
    expect(loss.code).toBe('L-1');
    const h1 = find(loss.children, 'H-1')!;
    expect(h1.children.map((c) => c.code)).toEqual(['SC-1', 'F-1', 'F-2', 'F-3']);
    const s1 = find(find(h1.children, 'F-1')!.children, 'S-1')!;
    expect(s1.children.map((c) => c.code)).toEqual(['R-1']);
    expect(s1.children[0]?.status).toBe('open');
  });

  it('marks breaks in the chain', () => {
    expect(find(tree, 'H-2')?.breaks).toEqual([
      'No safety constraint',
      'No finding explains this hazard',
    ]);
    expect(find(tree, 'F-1')?.breaks).toEqual([]);
    expect(countBreaks(tree)).toBe(2);
  });

  it('flags a finding that needs a fix but has none', () => {
    const project = createWaterTankExample();
    const tree2 = buildTraceTree({ ...project, recommendations: [] });
    expect(find(tree2, 'F-1')?.breaks).toEqual(['No recommendation fixes this']);
    expect(find(tree2, 'F-2')?.breaks).toEqual([]); // a responsibility needs no fix
  });
});
