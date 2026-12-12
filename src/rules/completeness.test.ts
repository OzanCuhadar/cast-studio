import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { addItem, createEmptyProject, updateItem } from '../model/operations';
import { checkProject } from './completeness';

const rules = (project: Parameters<typeof checkProject>[0]) =>
  checkProject(project).map((g) => g.rule);

describe('checkProject', () => {
  it('asks for losses and a control structure in an empty project', () => {
    expect(rules(createEmptyProject('Empty'))).toEqual(['no-losses', 'no-components']);
  });

  it('finds the gaps of the partly analyzed water tank example', () => {
    const gaps = checkProject(createWaterTankExample());
    expect(gaps.map((g) => g.message)).toEqual([
      'H-2 · Water reaches electrical equipment has no safety constraint.',
      'No management, company or regulator box. CAST asks why the levels above the people at the sharp end did not prevent the loss.',
      'C-1 · Operator has no findings yet.',
      'C-3 · Water tank and inlet valve has no findings yet.',
    ]);
    expect(gaps[0]?.severity).toBe('missing');
  });

  it('flags a controller that sends control actions but gets no feedback', () => {
    let project = createEmptyProject('Test');
    const a = addItem(project, 'components', {
      name: 'Controller',
      kind: 'controller',
      position: { x: 0, y: 0 },
    });
    const b = addItem(a.project, 'components', {
      name: 'Process',
      kind: 'process',
      position: { x: 0, y: 100 },
    });
    project = addItem(b.project, 'links', {
      kind: 'control',
      sourceId: a.item.id,
      targetId: b.item.id,
      label: 'Open',
    }).project;

    const gap = checkProject(project).find((g) => g.rule === 'controller-without-feedback');
    expect(gap?.itemId).toBe(a.item.id);
  });

  it('counts a finding as fixed when a recommendation fixes its systemic factor', () => {
    const project = createWaterTankExample();
    expect(rules(project)).not.toContain('finding-without-recommendation');

    const withoutRecommendations = { ...project, recommendations: [] };
    expect(rules(withoutRecommendations)).toContain('finding-without-recommendation');
  });

  it('marks a recommendation that fixes nothing as missing', () => {
    const project = addItem(createWaterTankExample(), 'recommendations', {
      text: 'Train staff',
      addressesIds: [],
      priority: 'low',
      owner: '',
    }).project;
    const gap = checkProject(project).find((g) => g.rule === 'recommendation-without-target');
    expect(gap?.severity).toBe('missing');
  });

  it('asks for a stronger fix when every rated recommendation relies on people', () => {
    let project = createWaterTankExample();
    for (const r of project.recommendations) {
      project = updateItem(project, 'recommendations', r.id, { controlLevel: 'training' });
    }
    expect(rules(project)).toContain('only-weak-fixes');
    const first = project.recommendations[0]!.id;
    project = updateItem(project, 'recommendations', first, { controlLevel: 'engineering' });
    expect(rules(project)).not.toContain('only-weak-fixes');
  });

  it('does not ask for findings on an environment box', () => {
    const project = addItem(createEmptyProject('Test'), 'components', {
      name: 'Weather',
      kind: 'environment',
      position: { x: 0, y: 0 },
    }).project;
    expect(rules(project)).not.toContain('component-without-findings');
  });

  it('wants a fix for a physical failure', () => {
    let project = createWaterTankExample();
    const tank = project.components.find((c) => c.code === 'C-3')!.id;
    project = addItem(project, 'findings', {
      componentId: tank,
      category: 'physicalFailure',
      text: 'Valve seat worn',
      hazardIds: [],
    }).project;
    expect(rules(project)).toContain('finding-without-recommendation');
  });

  describe('environment and duplicate arrows', () => {
    const setup = () => {
      let p = createEmptyProject('T');
      const add = (name: string, kind: 'environment' | 'process' | 'organization') => {
        const r = addItem(p, 'components', { name, kind, position: { x: 0, y: 0 } });
        p = r.project;
        return r.item.id;
      };
      const env = add('Weather', 'environment');
      const tank = add('Tank', 'process');
      const org = add('Company', 'organization');
      return {
        get p() {
          return p;
        },
        set p(v) {
          p = v;
        },
        env,
        tank,
        org,
      };
    };

    it('flags an environment that sends a control action', () => {
      const s = setup();
      const p = addItem(s.p, 'links', {
        kind: 'control',
        sourceId: s.env,
        targetId: s.tank,
        label: '',
      }).project;
      expect(rules(p)).toContain('environment-sends-control');
    });

    it('flags a control action into the environment', () => {
      const s = setup();
      const p = addItem(s.p, 'links', {
        kind: 'control',
        sourceId: s.org,
        targetId: s.env,
        label: '',
      }).project;
      expect(rules(p)).toContain('environment-controlled');
    });

    it('accepts a disturbance from the environment into a process', () => {
      const s = setup();
      const p = addItem(s.p, 'links', {
        kind: 'disturbance',
        sourceId: s.env,
        targetId: s.tank,
        label: 'Rain',
      }).project;
      const r = rules(p);
      expect(r).not.toContain('environment-sends-control');
      expect(r).not.toContain('disturbance-not-into-process');
    });

    it('asks about a disturbance into something that is not a process', () => {
      const s = setup();
      const p = addItem(s.p, 'links', {
        kind: 'disturbance',
        sourceId: s.env,
        targetId: s.org,
        label: '',
      }).project;
      expect(rules(p)).toContain('disturbance-not-into-process');
    });

    it('flags the same action twice on one arrow', () => {
      const s = setup();
      let p = addItem(s.p, 'links', {
        kind: 'control',
        sourceId: s.org,
        targetId: s.tank,
        label: 'Stop',
      }).project;
      p = addItem(p, 'links', {
        kind: 'control',
        sourceId: s.org,
        targetId: s.tank,
        label: 'stop ',
      }).project;
      expect(rules(p)).toContain('duplicate-arrow');
    });
  });
});

describe('arrow status and blame language', () => {
  it('asks for a finding when an arrow did not work at the time', () => {
    let project = createWaterTankExample();
    const fb = project.links.find((l) => l.code === 'CA-2')!;
    project = updateItem(project, 'links', fb.id, { status: 'missing' });
    const gap = checkProject(project).find((g) => g.rule === 'broken-arrow-unexplained');
    expect(gap?.itemId).toBe(fb.id);
    expect(gap?.step).toBe(3);

    // Linking a finding to the arrow explains it.
    const finding = project.findings[0]!;
    project = updateItem(project, 'findings', finding.id, { linkIds: [fb.id] });
    expect(rules(project)).not.toContain('broken-arrow-unexplained');
  });

  it('flags blaming wording in findings and recommendations', () => {
    let project = createWaterTankExample();
    const finding = project.findings[0]!;
    project = updateItem(project, 'findings', finding.id, {
      text: 'The operator failed to notice the alarm.',
    });
    const gap = checkProject(project).find((g) => g.rule === 'blame-language');
    expect(gap?.itemId).toBe(finding.id);
    expect(gap?.message).toContain('“failed to”');
    expect(gap?.step).toBe(3);
  });
});

describe('CAST checks from the tutorial', () => {
  it('asks for coordination when two controllers act on the same box', () => {
    let project = createWaterTankExample();
    const tank = project.components.find((c) => c.code === 'C-3')!;
    const controller = project.components.find((c) => c.code === 'C-2')!;
    const added = addItem(project, 'components', {
      name: 'Maintenance',
      kind: 'human',
      position: { x: 600, y: 200 },
    });
    project = addItem(added.project, 'links', {
      kind: 'control',
      sourceId: added.item.id,
      targetId: tank.id,
      label: 'Replace sensor wiring',
    }).project;
    const gap = checkProject(project).find((g) => g.rule === 'no-coordination');
    expect(gap?.itemId).toBe(tank.id);
    expect(gap?.message).toContain('C-2 and C-4 both control C-3');

    project = addItem(project, 'links', {
      kind: 'coordination',
      sourceId: controller.id,
      targetId: added.item.id,
      label: 'Work permit',
    }).project;
    expect(rules(project)).not.toContain('no-coordination');
  });

  it('asks for a management, company or regulator box', () => {
    let project = createWaterTankExample();
    expect(rules(project)).toContain('no-higher-level');
    project = addItem(project, 'components', {
      name: 'Plant management',
      kind: 'organization',
      position: { x: 250, y: -200 },
    }).project;
    expect(rules(project)).not.toContain('no-higher-level');
  });

  it('flags recommendations that only fix the sharp end', () => {
    let project = createWaterTankExample();
    expect(rules(project)).not.toContain('fixes-only-at-sharp-end');
    const r1 = project.recommendations[0]!;
    const f1 = project.findings.find((f) => f.code === 'F-1')!;
    project = updateItem(project, 'recommendations', r1.id, { addressesIds: [f1.id] });
    expect(rules(project)).toContain('fixes-only-at-sharp-end');
  });

  it('flags root-cause wording as a blame-language check', () => {
    let project = createWaterTankExample();
    const f1 = project.findings[0]!;
    project = updateItem(project, 'findings', f1.id, { text: 'The root cause was the display.' });
    const gap = checkProject(project).find((g) => g.rule === 'blame-language');
    expect(gap?.message).toBe(
      'F-1 says “The root cause”: root-cause seduction wording. Try: list the contributing factors.',
    );
  });
});

describe('items still being written', () => {
  it('gives no warnings about an item with no words yet', () => {
    const empty = addItem(createEmptyProject('T'), 'losses', { text: '' }).project;
    expect(checkProject(empty).some((g) => g.rule === 'loss-without-hazard')).toBe(false);
    const written = updateItem(empty, 'losses', empty.losses[0]!.id, { text: 'Injury' });
    expect(checkProject(written).some((g) => g.rule === 'loss-without-hazard')).toBe(true);
  });
});
