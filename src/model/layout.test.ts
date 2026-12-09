import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { BOX_GAP, LEVEL_GAP, boxGap, countCrossings, layoutByHierarchy } from './layout';
import { createEmptyProject } from './operations';
import type { Project } from './schema';
import { addItem } from './operations';

describe('layoutByHierarchy', () => {
  it('puts each controller above what it controls', () => {
    const project = createWaterTankExample();
    const pos = layoutByHierarchy(project.components, project.links);
    const y = (code: string) => pos[project.components.find((c) => c.code === code)!.id]!.y;
    expect(y('C-1')).toBe(0); // operator
    expect(y('C-2')).toBe(LEVEL_GAP); // controller
    expect(y('C-3')).toBe(2 * LEVEL_GAP); // tank
  });

  it('spreads boxes on one level so they never overlap', () => {
    let project = createWaterTankExample();
    const controller = project.components.find((c) => c.code === 'C-2')!.id;
    const pump = addItem(project, 'components', {
      name: 'Pump',
      kind: 'process',
      position: { x: 900, y: 0 },
    });
    project = addItem(pump.project, 'links', {
      kind: 'control',
      sourceId: controller,
      targetId: pump.item.id,
      label: '',
    }).project;
    const pos = layoutByHierarchy(project.components, project.links);
    const bottom = Object.values(pos).filter((p) => p.y === 2 * LEVEL_GAP);
    expect(bottom).toHaveLength(2);
    expect(Math.abs(bottom[0]!.x - bottom[1]!.x)).toBe(boxGap(project.links));
    expect(boxGap(project.links)).toBeGreaterThanOrEqual(BOX_GAP);
  });

  it('does not loop forever when control actions go in a circle', () => {
    let project = createWaterTankExample();
    const [a, b] = project.components;
    project = addItem(project, 'links', {
      kind: 'control',
      sourceId: b!.id,
      targetId: a!.id,
      label: 'back',
    }).project;
    const pos = layoutByHierarchy(project.components, project.links);
    expect(Object.keys(pos)).toHaveLength(3);
  });

  it('keeps the tank below its controller when other control actions go in circles', () => {
    // Ozan's screenshot: the water tank example plus three boxes with two-way control actions.
    let project = createWaterTankExample();
    const code = (c: string) => project.components.find((x) => x.code === c)!.id;
    const box = (name: string, kind: 'human' | 'organization', x: number, y: number) => {
      const r = addItem(project, 'components', { name, kind, position: { x, y } });
      project = r.project;
      return r.item.id;
    };
    const c4 = box('New human', 'human', 1100, 380);
    const c5 = box('Shift supervisor', 'human', 700, -300);
    const c6 = box('Maintenance contractor', 'organization', 1400, 380);
    const control = (from: string, to: string) => {
      project = addItem(project, 'links', {
        kind: 'control',
        sourceId: from,
        targetId: to,
        label: '',
      }).project;
    };
    const [op, ctrl, tank] = [code('C-1'), code('C-2'), code('C-3')];
    control(ctrl, c4);
    control(c4, ctrl);
    control(c5, ctrl);
    control(c5, c4);
    control(c4, c5);
    control(c5, op);
    control(c4, c6);
    control(c6, c4);
    control(c5, c6);
    const pos = layoutByHierarchy(project.components, project.links);
    expect(pos[tank]!.y).toBeGreaterThan(pos[ctrl]!.y);
    expect(pos[ctrl]!.y).toBeGreaterThan(pos[op]!.y);
    expect(pos[op]!.y).toBeGreaterThan(pos[c5]!.y);
  });

  it('gives two boxes that control each other two rows', () => {
    let p: Project = createEmptyProject('X');
    const a = addItem(p, 'components', { name: 'A', kind: 'controller', position: { x: 0, y: 0 } });
    p = a.project;
    const b = addItem(p, 'components', {
      name: 'B',
      kind: 'controller',
      position: { x: 0, y: 99 },
    });
    p = b.project;
    p = addItem(p, 'links', {
      kind: 'control',
      sourceId: a.item.id,
      targetId: b.item.id,
      label: '',
    }).project;
    p = addItem(p, 'links', {
      kind: 'control',
      sourceId: b.item.id,
      targetId: a.item.id,
      label: '',
    }).project;
    const pos = layoutByHierarchy(p.components, p.links);
    expect(pos[a.item.id]!.y).toBe(0);
    expect(pos[b.item.id]!.y).toBe(LEVEL_GAP);
  });

  it('ignores coordination arrows when choosing levels', () => {
    let project = createWaterTankExample();
    const op = project.components.find((c) => c.code === 'C-1')!.id;
    const ctrl = project.components.find((c) => c.code === 'C-2')!.id;
    project = addItem(project, 'links', {
      kind: 'coordination',
      sourceId: ctrl,
      targetId: op,
      label: 'Handover',
    }).project;
    const pos = layoutByHierarchy(project.components, project.links);
    expect(pos[op]!.y).toBe(0);
    expect(pos[ctrl]!.y).toBe(LEVEL_GAP);
  });

  it('puts an outside disturbance on the level of the process it disturbs', () => {
    let project = createWaterTankExample();
    const tank = project.components.find((c) => c.code === 'C-3')!.id;
    const rain = addItem(project, 'components', {
      name: 'Heavy rain',
      kind: 'environment',
      position: { x: -400, y: 0 },
    });
    project = addItem(rain.project, 'links', {
      kind: 'disturbance',
      sourceId: rain.item.id,
      targetId: tank,
      label: 'Extra inflow',
    }).project;
    const pos = layoutByHierarchy(project.components, project.links);
    expect(pos[rain.item.id]!.y).toBe(pos[tank]!.y);
  });

  it('reorders a level so arrows do not cross', () => {
    // A is left of B, but A controls the box on the right and B the box on the left.
    let p: Project = createEmptyProject('X');
    const box = (name: string, x: number, y: number) => {
      const r = addItem(p, 'components', { name, kind: 'controller', position: { x, y } });
      p = r.project;
      return r.item.id;
    };
    const a = box('A', 0, 0);
    const b = box('B', 300, 0);
    const left = box('Left', 0, 200);
    const right = box('Right', 300, 200);
    p = addItem(p, 'links', { kind: 'control', sourceId: a, targetId: right, label: '' }).project;
    p = addItem(p, 'links', { kind: 'control', sourceId: b, targetId: left, label: '' }).project;
    const pos = layoutByHierarchy(p.components, p.links);
    expect(countCrossings(pos, p.links)).toBe(0);
  });

  it('puts boxes without arrows in their own row at the bottom', () => {
    const project = createWaterTankExample();
    const lonely = addItem(project, 'components', {
      name: 'Lonely',
      kind: 'organization',
      position: { x: -999, y: 0 },
    });
    const pos = layoutByHierarchy(lonely.project.components, lonely.project.links);
    expect(pos[lonely.item.id]!.y).toBe(3 * LEVEL_GAP);
  });

  it('puts an environment box right next to the process it disturbs', () => {
    let project = createWaterTankExample();
    const tank = project.components.find((c) => c.code === 'C-3')!.id;
    const rain = addItem(project, 'components', {
      name: 'Rain',
      kind: 'environment',
      position: { x: 2000, y: -500 },
    });
    project = addItem(rain.project, 'links', {
      kind: 'disturbance',
      sourceId: rain.item.id,
      targetId: tank,
      label: '',
    }).project;
    const pos = layoutByHierarchy(project.components, project.links);
    expect(Math.abs(pos[rain.item.id]!.x - pos[tank]!.x)).toBe(boxGap(project.links));
  });
});
