import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { nextCode } from './ids';
import { FindingSchema, ProjectSchema } from './schema';
import {
  addItem,
  createEmptyProject,
  fixLinkCodes,
  removeItem,
  toggleId,
  updateItem,
} from './operations';

describe('nextCode', () => {
  it('starts at 1 and continues after the highest number', () => {
    expect(nextCode('H', [])).toBe('H-1');
    expect(nextCode('H', [{ code: 'H-1' }, { code: 'H-4' }])).toBe('H-5');
  });

  it('ignores codes with another prefix', () => {
    expect(nextCode('S', [{ code: 'SC-3' }])).toBe('S-1');
  });
});

describe('addItem', () => {
  it('gives each item a unique id and the next code', () => {
    let project = createEmptyProject('Test');
    const first = addItem(project, 'losses', { text: 'A' });
    project = first.project;
    const second = addItem(project, 'losses', { text: 'B' });

    expect(second.project.losses.map((l) => l.code)).toEqual(['L-1', 'L-2']);
    expect(first.item.id).not.toBe(second.item.id);
  });

  it('numbers control actions and feedback separately', () => {
    let project = createEmptyProject('Test');
    const base = { sourceId: 'a', targetId: 'b', label: '' };
    project = addItem(project, 'links', { ...base, kind: 'control' }).project;
    project = addItem(project, 'links', { ...base, kind: 'feedback' }).project;
    project = addItem(project, 'links', { ...base, kind: 'control' }).project;

    expect(project.links.map((l) => l.code)).toEqual(['CA-1', 'FB-1', 'CA-2']);
  });

  it('does not change the original project', () => {
    const project = createEmptyProject('Test');
    addItem(project, 'losses', { text: 'A' });
    expect(project.losses).toHaveLength(0);
  });
});

describe('updateItem', () => {
  it('changes only the given item', () => {
    let project = createEmptyProject('Test');
    const a = addItem(project, 'losses', { text: 'A' });
    const b = addItem(a.project, 'losses', { text: 'B' });
    project = updateItem(b.project, 'losses', a.item.id, { text: 'A2' });

    expect(project.losses.map((l) => l.text)).toEqual(['A2', 'B']);
  });
});

describe('removeItem', () => {
  it('removes references to a deleted loss', () => {
    let project = createEmptyProject('Test');
    const loss = addItem(project, 'losses', { text: 'L' });
    const hazard = addItem(loss.project, 'hazards', { text: 'H', lossIds: [loss.item.id] });
    project = removeItem(hazard.project, 'losses', loss.item.id);

    expect(project.losses).toHaveLength(0);
    expect(project.hazards[0]?.lossIds).toEqual([]);
  });

  it('removes a component together with its arrows and findings', () => {
    let project = createEmptyProject('Test');
    const a = addItem(project, 'components', {
      name: 'A',
      kind: 'controller',
      position: { x: 0, y: 0 },
    });
    const b = addItem(a.project, 'components', {
      name: 'B',
      kind: 'process',
      position: { x: 0, y: 100 },
    });
    const link = addItem(b.project, 'links', {
      kind: 'control',
      sourceId: a.item.id,
      targetId: b.item.id,
      label: '',
    });
    const finding = addItem(link.project, 'findings', {
      componentId: a.item.id,
      category: 'contribution',
      text: 'F',
      hazardIds: [],
    });
    const factor = addItem(finding.project, 'systemicFactors', {
      category: 'communication',
      text: 'S',
      findingIds: [finding.item.id],
    });
    project = removeItem(factor.project, 'components', a.item.id);

    expect(project.components.map((c) => c.name)).toEqual(['B']);
    expect(project.links).toHaveLength(0);
    expect(project.findings).toHaveLength(0);
    expect(project.systemicFactors[0]?.findingIds).toEqual([]);
  });
});

describe('toggleId', () => {
  it('adds a missing id and removes an existing one', () => {
    expect(toggleId(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleId(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('renames an arrow when its type changes (CA-1 → D-1)', () => {
    const project = createWaterTankExample();
    const ca = project.links.find((l) => l.kind === 'control')!;
    const next = updateItem(project, 'links', ca.id, { kind: 'disturbance' });
    expect(next.links.find((l) => l.id === ca.id)!.code).toBe('D-1');
  });

  it('fixes arrow codes that do not match their type in older files', () => {
    const project = createWaterTankExample();
    const fb = project.links.find((l) => l.kind === 'feedback')!;
    const broken = {
      ...project,
      links: project.links.map((l) => (l.id === fb.id ? { ...l, code: 'CA-9' } : l)),
    };
    const fixed = fixLinkCodes(broken);
    expect(fixed.links.find((l) => l.id === fb.id)!.code).toMatch(/^FB-\d+$/);
    expect(fixLinkCodes(project)).toBe(project);
  });
});

describe('violated constraints', () => {
  it('old files without constraintIds open with an empty list', () => {
    const f = FindingSchema.parse({
      id: 'f',
      code: 'F-1',
      componentId: 'c',
      category: 'contribution',
      text: '',
      hazardIds: [],
    });
    expect(f.constraintIds).toEqual([]);
  });
  it('deleting a constraint removes it from findings', () => {
    const p = createWaterTankExample();
    const sc = p.constraints[0]!;
    expect(p.findings.some((f) => f.constraintIds.includes(sc.id))).toBe(true);
    const after = removeItem(p, 'constraints', sc.id);
    expect(after.findings.some((f) => f.constraintIds.includes(sc.id))).toBe(false);
  });
});

describe('assumptions', () => {
  it('old files open without assumptions', () => {
    const { assumptions, ...old } = createWaterTankExample();
    void assumptions;
    expect(ProjectSchema.parse(old).assumptions).toEqual([]);
  });
  it('get codes A-1, A-2 … and lose deleted boxes', () => {
    const p = createWaterTankExample();
    const r = addItem(p, 'assumptions', { text: 'Operators always read the log' });
    expect(r.item.code).toBe('A-2');
    const box = p.assumptions[0]!.componentIds[0]!;
    const after = removeItem(r.project, 'components', box);
    expect(after.assumptions[0]!.componentIds).not.toContain(box);
  });
});
