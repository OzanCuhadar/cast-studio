import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import type { CastComponent, ControlLink, Finding, TimelineEvent } from './schema';
import {
  accidentPath,
  groupKey,
  groupLabelLines,
  groupLinks,
  groupOf,
  groupStatus,
  labelLinesFor,
  orderedAccidentPath,
  relationsOf,
} from './linkGroups';

const link = (
  id: string,
  kind: ControlLink['kind'],
  s: string,
  t: string,
  label = '',
): ControlLink => ({
  id,
  code: id.toUpperCase(),
  kind,
  sourceId: s,
  targetId: t,
  label,
  status: 'worked',
  statusNote: '',
});

describe('groupLinks', () => {
  const links = [
    link('ca-1', 'control', 'a', 'b', 'Open'),
    link('ca-2', 'control', 'a', 'b', 'Close'),
    link('fb-1', 'feedback', 'b', 'a'),
    link('co-1', 'coordination', 'a', 'c'),
    link('co-2', 'coordination', 'c', 'a'),
  ];

  it('puts actions between the same boxes with the same type on one arrow', () => {
    const groups = groupLinks(links);
    expect(groups).toHaveLength(3);
    expect(groups[0]!.links.map((l) => l.id)).toEqual(['ca-1', 'ca-2']);
    expect(groups[0]!.id).toBe('ca-1');
  });

  it('treats coordination in both directions as one arrow', () => {
    expect(groupKey(links[3]!)).toBe(groupKey(links[4]!));
    expect(groupOf(links, 'co-2')!.links).toHaveLength(2);
  });

  it('shortens long lists on the label', () => {
    const many = ['1', '2', '3', '4', '5'].map((n) => link(`ca-${n}`, 'control', 'a', 'b'));
    expect(groupLabelLines(groupLinks(many)[0]!)).toEqual(['CA-1', 'CA-2', 'CA-3', '+2 more']);
  });
});

describe('relationsOf', () => {
  it('keeps a box, its arrows and the boxes at their other ends', () => {
    const links = [
      link('a', 'control', 'op', 'ctrl'),
      link('b', 'feedback', 'ctrl', 'op'),
      link('c', 'control', 'ctrl', 'tank'),
      link('d', 'control', 'boss', 'op'),
    ];
    const r = relationsOf('tank', links);
    expect([...r.boxes].sort()).toEqual(['ctrl', 'tank']);
    expect([...r.links]).toEqual(['c']);
    expect(relationsOf('op', links).links.size).toBe(3);
  });
});

describe('labelLinesFor', () => {
  const group = groupLinks([
    link('ca-1', 'control', 'a', 'b', 'Open valve'),
    link('ca-2', 'control', 'a', 'b', 'Close valve'),
  ])[0]!;

  it('shows full text, only codes, or nothing', () => {
    expect(labelLinesFor(group, 'full')).toEqual(['CA-1 · Open valve', 'CA-2 · Close valve']);
    expect(labelLinesFor(group, 'codes')).toEqual(['CA-1, CA-2']);
    expect(labelLinesFor(group, 'off')).toEqual([]);
  });
});

describe('groupStatus', () => {
  it('takes the worst status of the actions on the arrow', () => {
    const [g] = groupLinks([
      { ...link('a', 'feedback', 'x', 'y'), status: 'inadequate' },
      { ...link('b', 'feedback', 'x', 'y'), status: 'missing' },
    ]);
    expect(groupStatus(g!)).toBe('missing');
    expect(groupStatus(groupLinks([link('c', 'control', 'x', 'y')])[0]!)).toBe('worked');
  });
});

describe('accidentPath', () => {
  const code = (project: ReturnType<typeof createWaterTankExample>, ids: Set<string>) =>
    [...project.components, ...project.links]
      .filter((x) => ids.has(x.id))
      .map((x) => x.code)
      .sort();

  it('keeps the boxes with findings and the arrows those findings are about', () => {
    const project = createWaterTankExample();
    const path = accidentPath(project);
    expect(code(project, path.links)).toEqual(['FB-1', 'FB-2']);
    expect(code(project, path.boxes)).toEqual(['C-1', 'C-2', 'C-3']);
  });

  it('adds arrows that did not work, and leaves out boxes with no part in it', () => {
    const project = createWaterTankExample();
    project.findings = [];
    project.links.find((l) => l.code === 'CA-2')!.status = 'missing';
    const path = accidentPath(project);
    expect(code(project, path.links)).toEqual(['CA-2']);
    expect(code(project, path.boxes)).toEqual(['C-2', 'C-3']);
  });

  it('is empty without findings or broken arrows', () => {
    const project = createWaterTankExample();
    project.findings = [];
    expect(accidentPath(project).boxes.size).toBe(0);
  });
});

describe('orderedAccidentPath', () => {
  it('numbers the water tank path from the top: operator, controller, tank', () => {
    const project = createWaterTankExample();
    const path = orderedAccidentPath(project);
    const codeOf = (id: string) =>
      [...project.components, ...project.links, ...project.findings].find((x) => x.id === id)?.code;
    expect(path.steps.map((s) => codeOf(s.boxId))).toEqual(['C-1', 'C-2', 'C-3']);
    expect(path.steps.map((s) => s.n)).toEqual([1, 2, 3]);
    expect(path.steps[1]!.findingIds.map(codeOf)).toEqual(['F-1', 'F-3']);
    expect(path.steps[1]!.brokenLinkIds.map(codeOf)).toEqual(['FB-1']);
    expect(path.steps[2]!.brokenLinkIds.map(codeOf)).toEqual(['FB-2']);
    const fb1 = project.links.find((l) => l.code === 'FB-1')!;
    const fb2 = project.links.find((l) => l.code === 'FB-2')!;
    expect(path.linkStep.get(fb1.id)).toBe(2);
    expect(path.linkStep.get(fb2.id)).toBe(3);
    expect(path.hazardIds.map((id) => project.hazards.find((h) => h.id === id)?.code)).toEqual([
      'H-1',
    ]);
    expect(path.lossIds).toEqual([project.losses[0]!.id]);
  });

  it('is empty without findings or broken arrows', () => {
    const project = createWaterTankExample();
    project.findings = [];
    const path = orderedAccidentPath(project);
    expect(path.steps).toEqual([]);
    expect(path.linkStep.size).toBe(0);
    expect(path.hazardIds).toEqual([]);
  });

  // A small hand-made structure: regulator → company → two operators → automation → pump,
  // with heavy rain disturbing the pump and one box that played no part.
  const box = (id: string, kind: CastComponent['kind'], x: number): CastComponent => ({
    id,
    code: id,
    name: id,
    kind,
    position: { x, y: 0 },
  });
  const finding = (
    id: string,
    componentId: string,
    category: Finding['category'],
    hazardIds: string[] = [],
  ): Finding => ({
    id,
    code: id,
    componentId,
    category,
    text: '',
    hazardIds,
    believed: '',
    actually: '',
    linkIds: [],
    eventIds: [],
    constraintIds: [],
  });
  const event = (actor: string): TimelineEvent => ({
    id: actor,
    code: actor,
    time: '',
    actor,
    description: '',
  });
  const handMade = () => {
    const broken = (l: ControlLink): ControlLink => ({ ...l, status: 'inadequate' });
    return {
      components: [
        box('Pump', 'process', 0),
        box('Heavy rain', 'environment', 300),
        box('Operator B', 'human', 200),
        box('Automation', 'controller', 0),
        box('Regulator', 'organization', 0),
        box('Operator A', 'human', -200),
        box('Company', 'organization', 0),
        box('Spare panel', 'controller', 600),
      ],
      links: [
        link('Regulator>Company', 'control', 'Regulator', 'Company'),
        link('Company>A', 'control', 'Company', 'Operator A'),
        link('Company>B', 'control', 'Company', 'Operator B'),
        link('A>Auto', 'control', 'Operator A', 'Automation'),
        link('B>Auto', 'control', 'Operator B', 'Automation'),
        broken(link('Auto>Pump', 'control', 'Automation', 'Pump')),
        broken(link('Rain>Pump', 'disturbance', 'Heavy rain', 'Pump')),
        link('Spare>Pump', 'control', 'Spare panel', 'Pump'),
      ],
      findings: [
        finding('F-pump', 'Pump', 'physicalFailure', ['H2']),
        finding('F-a', 'Operator A', 'contribution'),
        finding('F-b', 'Operator B', 'processModelFlaw', ['H1']),
        finding('F-b-resp', 'Operator B', 'responsibility', ['H3']),
        finding('F-reg', 'Regulator', 'contribution', ['H1']),
        finding('F-co', 'Company', 'contribution'),
      ],
      // Operator B acts first in the timeline (the names match ignoring case).
      events: [event('operator b'), event('The Operator A on shift')],
      hazards: [
        { id: 'H1', code: 'H-1', text: '', lossIds: ['L1'] },
        { id: 'H2', code: 'H-2', text: '', lossIds: ['L1', 'L2'] },
        { id: 'H3', code: 'H-3', text: '', lossIds: ['L3'] },
      ],
      losses: [
        { id: 'L1', code: 'L-1', text: '' },
        { id: 'L2', code: 'L-2', text: '' },
        { id: 'L3', code: 'L-3', text: '' },
      ],
    };
  };

  it('goes top down, timeline first on a level, environment right before what it disturbs', () => {
    const path = orderedAccidentPath(handMade());
    expect(path.steps.map((s) => s.boxId)).toEqual([
      'Regulator',
      'Company',
      'Operator B',
      'Operator A',
      'Automation',
      'Heavy rain',
      'Pump',
    ]);
    expect(path.steps.find((s) => s.boxId === 'Operator B')!.findingIds).toEqual(['F-b']);
    expect(path.linkStep.get('Auto>Pump')).toBe(5);
    expect(path.linkStep.get('Rain>Pump')).toBe(6);
    expect(path.linkStep.has('Spare>Pump')).toBe(false);
    expect(path.hazardIds).toEqual(['H1', 'H2']);
    expect(path.lossIds).toEqual(['L1', 'L2']);
  });

  it('goes left to right on a level when the timeline does not name the boxes', () => {
    const project = { ...handMade(), events: [] };
    const ids = orderedAccidentPath(project).steps.map((s) => s.boxId);
    expect(ids.indexOf('Operator A')).toBeLessThan(ids.indexOf('Operator B'));
  });
});
