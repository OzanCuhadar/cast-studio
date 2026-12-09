import { describe, expect, it } from 'vitest';
import { lineHitsRect } from '../../model/labelPlacement';
import { addItem, createEmptyProject } from '../../model/operations';
import type { ComponentKind, LinkKind, Project } from '../../model/schema';
import { bendAround, layoutArrows } from './edgeGeometry';

function build(
  boxes: [string, number, number][],
  arrows: [LinkKind, string, string][],
  kind: ComponentKind = 'controller',
) {
  let p: Project = createEmptyProject('X');
  const ids: Record<string, string> = {};
  for (const [name, x, y] of boxes) {
    const r = addItem(p, 'components', { name, kind, position: { x, y } });
    p = r.project;
    ids[name] = r.item.id;
  }
  for (const [k, s, t] of arrows) {
    p = addItem(p, 'links', { kind: k, sourceId: ids[s]!, targetId: ids[t]!, label: '' }).project;
  }
  return { p, ids };
}

describe('layoutArrows', () => {
  it('bends an arrow around a box that sits between its two boxes', () => {
    // Operator, tank, controller in one row: Operator → Controller must not cross the tank.
    const { p } = build(
      [
        ['Operator', 0, 0],
        ['Tank', 300, 0],
        ['Controller', 600, 0],
      ],
      [['control', 'Operator', 'Controller']],
    );
    const [arrow] = layoutArrows(p.components, p.links);
    expect(arrow!.bend).toBeDefined();
  });

  it('keeps a straight arrow when nothing is in the way', () => {
    const { p } = build(
      [
        ['A', 0, 0],
        ['B', 0, 300],
      ],
      [['control', 'A', 'B']],
    );
    expect(layoutArrows(p.components, p.links)[0]!.bend).toBeUndefined();
  });

  it('puts two control actions in opposite directions on different points', () => {
    const { p } = build(
      [
        ['C-2', 0, 0],
        ['C-4', 500, 0],
      ],
      [
        ['control', 'C-2', 'C-4'],
        ['control', 'C-4', 'C-2'],
      ],
    );
    const [a, b] = layoutArrows(p.components, p.links);
    expect(a!.sourceHandle).toBe('r35');
    expect(b!.sourceHandle).toBe('l65');
    expect(a!.targetHandle).not.toBe(b!.sourceHandle);
  });
});

describe('bendAround', () => {
  it('finds a curve that misses the box in the way', () => {
    const box = { left: 250, top: -10, right: 450, bottom: 90 };
    const p = { x: 180, y: 40 };
    const q = { x: 600, y: 40 };
    const bend = bendAround(p, q, [box])!;
    expect(lineHitsRect({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, bend }, box)).toBe(false);
  });
});
