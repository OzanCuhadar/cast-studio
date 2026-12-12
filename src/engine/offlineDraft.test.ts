import { describe, expect, it } from 'vitest';
import { createEmptyProject } from '../model/operations';
import { buildReports } from '../import/splitPassages';
import { checkProject } from '../rules/completeness';
import { applyDraft, clearedForDraft } from './applyDraft';
import { neutral, offlineDraft } from './offlineDraft';
import { emptyDraft } from '../ai/draftSchema';

/** A short report in the style of an NTSB highway accident report. */
const TEXT = [
  'Collision Between Test Vehicle and Pedestrian',
  '',
  '1 Factual Information',
  '1.1 Crash Events',
  'On March 18, 2018, at 9:58 p.m., an automated test vehicle operated by the Uber Advanced Technologies Group (ATG) struck a pedestrian.',
  'The pedestrian died in the crash. The vehicle was damaged.',
  'The automated driving system (ADS) detected the pedestrian 5.6 seconds before impact.',
  'The ADS classified the pedestrian as a vehicle. The ADS did not predict her path.',
  'The ADS did not brake. The ADS handed control to the vehicle operator.',
  'The vehicle operator was looking down at a phone. The vehicle operator looked up 1 second before impact.',
  'The vehicle operator steered left. The vehicle operator was not injured. The vehicle operator worked for ATG.',
  'ATG trained the vehicle operator. ATG removed the second operator. ATG had no safety manager.',
  'The pedestrian crossed outside a crosswalk. The pedestrian pushed a bicycle. The pedestrian wore dark clothes.',
  '',
  '2 Analysis',
  'The operator relied on the automation.',
  '',
  '3 Conclusions',
  '3.1 Findings',
  '1. The ADS did not correctly classify the pedestrian.',
  '2. The Uber Advanced Technologies Group did not adequately oversee the vehicle operator.',
  '3.2 Probable Cause',
  'The board determines that the probable cause of the crash was the failure of the vehicle operator to monitor the road. Contributing to the crash were the Uber Advanced Technologies Group’s (1) inadequate safety risk assessment procedures, and (2) ineffective oversight of vehicle operators.',
  '',
  '4 Recommendations',
  'To the National Highway Traffic Safety Administration:',
  '',
  'Require a safety self-assessment report from every developer. (H-19-47)',
].join('\n');

const [report] = buildReports([{ name: 'report.txt', text: TEXT }]);

describe('offlineDraft', () => {
  const draft = offlineDraft(report!);

  it('finds the boxes of the control structure', () => {
    expect(draft.components.map((c) => [c.name, c.kind])).toEqual(
      expect.arrayContaining([
        ['Uber Advanced Technologies Group (ATG)', 'organization'],
        ['National Highway Traffic Safety Administration', 'organization'],
        ['Vehicle operator', 'human'],
        ['Automated driving system (ADS)', 'controller'],
        ['Vehicle', 'process'],
        ['Pedestrian', 'environment'],
      ]),
    );
  });

  it('joins them like a usual control structure', () => {
    const arrows = draft.links.map((l) => `${l.kind}: ${l.from} → ${l.to}`);
    expect(arrows).toEqual(
      expect.arrayContaining([
        'control: National Highway Traffic Safety Administration → Uber Advanced Technologies Group (ATG)',
        'control: Uber Advanced Technologies Group (ATG) → Vehicle operator',
        'control: Automated driving system (ADS) → Vehicle',
        'disturbance: Pedestrian → Vehicle',
      ]),
    );
  });

  it('takes losses, events, findings, factors and recommendations from the report', () => {
    expect(draft.losses.map((l) => l.text)).toEqual([
      'Loss of human life or injury',
      'Damage to vehicles, equipment or property',
    ]);
    expect(draft.events.map((e) => e.time)).toEqual([
      '9:58 p.m.',
      '5.6 seconds before impact',
      '1 second before impact',
    ]);
    expect(draft.findings.map((f) => [f.component, f.category])).toEqual([
      ['Automated driving system (ADS)', 'processModelFlaw'],
      ['Uber Advanced Technologies Group (ATG)', 'contribution'],
    ]);
    expect(draft.systemicFactors.map((s) => s.text)).toEqual([
      'Uber Advanced Technologies Group’s inadequate safety risk assessment procedures',
      'Uber Advanced Technologies Group’s ineffective oversight of vehicle operators',
    ]);
    expect(draft.recommendations).toEqual([
      expect.objectContaining({ owner: 'National Highway Traffic Safety Administration' }),
    ]);
  });

  it('turns single-cause wording into a question', () => {
    expect(draft.critique[0]).toMatchObject({
      passageId: '3.2.1',
      title: 'Single-cause wording: “the probable cause”',
    });
  });
});

describe('applyDraft', () => {
  const project = applyDraft(
    createEmptyProject('Tempe'),
    [report!],
    offlineDraft(report!),
    'rules',
  );
  const withReport = { ...project, reports: [report!] };

  it('creates the items, arranged in levels', () => {
    expect(project.components.length).toBeGreaterThanOrEqual(6);
    expect(project.links.length).toBeGreaterThanOrEqual(8);
    const ys = new Set(project.components.map((c) => c.position.y));
    expect(ys.size).toBeGreaterThan(2);
    expect(project.findings.some((f) => f.category === 'processModelFlaw')).toBe(true);
    expect(project.hazards[0]?.lossIds).toHaveLength(2);
  });

  it('links every item to the sentences it comes from', () => {
    const ads = project.components.find((c) => c.name.startsWith('Automated'))!;
    expect(project.evidence.some((e) => e.itemId === ads.id && e.status === 'accepted')).toBe(true);
  });

  it('adds the report wording as questions to check', () => {
    expect(project.suggestions[0]).toMatchObject({
      passageId: '3.2.1',
      severity: 'check',
      proposal: { key: 'questions' },
    });
  });

  it('gives a project the gap checks can work with', () => {
    expect(() => checkProject(withReport)).not.toThrow();
  });

  it('drops unknown boxes and passages instead of failing', () => {
    const odd = applyDraft(
      createEmptyProject('x'),
      [report!],
      {
        ...offlineDraft(report!),
        links: [
          {
            ref: 'A1',
            kind: 'control',
            from: 'Nobody',
            to: 'Vehicle',
            label: '',
            status: 'worked',
            statusNote: '',
            passageIds: ['99.9'],
            reasons: [],
          },
        ],
      },
      'ai',
    );
    expect(odd.links).toHaveLength(0);
    expect(odd.evidence.some((e) => e.passageId === '99.9')).toBe(false);
  });
});

describe('broken arrows and their findings', () => {
  const draft = offlineDraft(report!);
  const project = applyDraft(createEmptyProject('Tempe'), [report!], draft, 'rules');

  it('marks the controls the findings are about as not working, explained by them', () => {
    const atgToOperator = draft.links.find(
      (l) => l.kind === 'control' && l.from.startsWith('Uber') && l.to === 'Vehicle operator',
    )!;
    expect(atgToOperator.status).toBe('inadequate');
    const finding = draft.findings.find((f) => f.component.startsWith('Uber'))!;
    expect(finding.arrowRefs).toContain(atgToOperator.ref);
    const adsToVehicle = draft.links.find(
      (l) => l.from.startsWith('Automated') && l.to === 'Vehicle',
    )!;
    expect(adsToVehicle.status).toBe('inadequate');
  });

  it('leaves no broken arrow without a finding', () => {
    const gaps = checkProject({ ...project, reports: [report!] });
    expect(gaps.filter((g) => g.rule === 'broken-arrow-unexplained')).toEqual([]);
    expect(project.links.some((l) => l.status !== 'worked')).toBe(true);
  });

  it('rewrites "failed to" without changing the meaning', () => {
    expect(neutral('The operator failed to monitor the road.')).toBe(
      'The operator did not monitor the road.',
    );
  });

  it('explains broken arrows of older drafts by a finding of their box', () => {
    const old = {
      ...draft,
      links: draft.links.map((l) => ({ ...l, ref: '' })),
      findings: draft.findings.map((f) => ({ ...f, arrowRefs: [] })),
    };
    const p = applyDraft(createEmptyProject('Old'), [report!], old, 'rules');
    const gaps = checkProject({ ...p, reports: [report!] });
    expect(gaps.filter((g) => g.rule === 'broken-arrow-unexplained')).toEqual([]);
  });

  it('joins a fix to the findings of its addressee and of the boxes it controls', () => {
    const one = {
      ...draft,
      recommendations: [
        {
          text: 'Train vehicle operators and review the automated driving system design.',
          owner: 'Uber Technologies, Inc., Advanced Technologies Group',
          addressesRefs: [],
          passageIds: [],
          reasons: [],
        },
      ],
    };
    const p = applyDraft(createEmptyProject('Owner'), [report!], one, 'rules');
    const atg = p.components.find((c) => c.name.startsWith('Uber'))!;
    const ads = p.components.find((c) => c.name.startsWith('Automated'))!;
    const fixed = new Set(p.recommendations[0]!.addressesIds);
    const of = (id: string) =>
      p.findings.filter((f) => f.componentId === id && f.category !== 'responsibility');
    expect(of(atg.id).length).toBeGreaterThan(0);
    expect(of(atg.id).every((f) => fixed.has(f.id))).toBe(true);
    expect(of(ads.id).every((f) => fixed.has(f.id))).toBe(true);
  });
});

describe('reasons on drafted links', () => {
  it('gives each link the reason for its own sentence, after dropping duplicates and unknown ids', () => {
    const [small] = buildReports([
      { name: 'small.txt', text: 'The tank overflowed. The operator was away.' },
    ]);
    const [first, second] = small!.passages;
    const draft = {
      ...emptyDraft(),
      losses: [
        {
          ref: 'L1',
          text: 'Water damage',
          passageIds: ['99.9', first!.id, first!.id, second!.id],
          reasons: ['Unknown', 'Says the tank overflowed', 'Again', ''],
        },
      ],
    };
    const p = applyDraft(createEmptyProject('T'), [small!], draft, 'ai');
    expect(p.evidence.map((e) => [e.passageId, e.note])).toEqual([
      [first!.id, 'Says the tank overflowed'],
      [second!.id, 'Drafted by Claude'],
    ]);
  });

  it('the rules draft says which rule picked each sentence', () => {
    const p = applyDraft(createEmptyProject('T'), [report!], offlineDraft(report!), 'rules');
    const notes = new Set(p.evidence.map((e) => e.note));
    expect(notes.has('Drafted by rules')).toBe(false);
    expect([...notes].some((n) => n?.startsWith('Gives the time'))).toBe(true);
  });
});

describe('drafting again', () => {
  const draft = offlineDraft(report!);
  const counts = (p: ReturnType<typeof createEmptyProject>) =>
    [
      p.losses,
      p.hazards,
      p.constraints,
      p.events,
      p.components,
      p.links,
      p.findings,
      p.systemicFactors,
      p.recommendations,
      p.evidence,
      p.suggestions,
    ].map((list) => list.length);

  it('adds nothing twice when the same draft is merged again', () => {
    const once = applyDraft(createEmptyProject('T'), [report!], draft, 'rules');
    const twice = applyDraft(once, [report!], draft, 'rules', { merge: true });
    expect(counts(twice)).toEqual(counts(once));
  });

  it('keeps the engineer’s own links and the links they removed', () => {
    const once = applyDraft(createEmptyProject('T'), [report!], draft, 'rules');
    const [first, second] = once.evidence;
    const edited = {
      ...once,
      evidence: once.evidence.map((e) =>
        e.id === first!.id
          ? { ...e, status: 'dismissed' as const }
          : e.id === second!.id
            ? { ...e, source: 'manual' as const }
            : e,
      ),
    };
    const merged = applyDraft(edited, [report!], draft, 'rules', { merge: true });
    expect(merged.evidence.find((e) => e.id === first!.id)?.status).toBe('dismissed');
    expect(
      merged.evidence.filter((e) => e.itemId === first!.itemId && e.passageId === first!.passageId),
    ).toHaveLength(1);
    expect(merged.evidence.find((e) => e.id === second!.id)?.source).toBe('manual');
  });

  it('keeps the place of boxes already drawn', () => {
    const once = applyDraft(createEmptyProject('T'), [report!], draft, 'rules');
    const moved = {
      ...once,
      components: once.components.map((c) => ({ ...c, position: { x: 999, y: 999 } })),
    };
    const merged = applyDraft(moved, [report!], draft, 'rules', { merge: true });
    expect(merged.components.every((c) => c.position.x === 999)).toBe(true);
  });

  it('replacing starts from the same analysis without items', () => {
    const once = applyDraft(createEmptyProject('T'), [report!], draft, 'rules');
    const cleared = clearedForDraft({ ...once, reports: [report!] });
    expect(cleared.id).toBe(once.id);
    expect(cleared.reports).toHaveLength(1);
    expect(counts(cleared).every((n) => n === 0)).toBe(true);
  });
});

describe('violated constraints', () => {
  it('a finding gets the only constraint of its hazards, never a guess between two', () => {
    const draft = {
      ...emptyDraft(),
      hazards: [
        { ref: 'H1', text: 'Tank overflows', lossRefs: [], passageIds: [], reasons: [] },
        { ref: 'H2', text: 'Water reaches power', lossRefs: [], passageIds: [], reasons: [] },
      ],
      constraints: [
        { text: 'Stop filling in time', hazardRefs: ['H1'], passageIds: [], reasons: [] },
        { text: 'Keep power dry', hazardRefs: ['H2'], passageIds: [], reasons: [] },
        { text: 'Shield the panel', hazardRefs: ['H2'], passageIds: [], reasons: [] },
      ],
      components: [
        {
          name: 'Controller',
          kind: 'controller' as const,
          responsibilities: '',
          passageIds: [],
          reasons: [],
        },
      ],
      findings: [
        {
          ref: 'F1',
          component: 'Controller',
          category: 'contribution' as const,
          text: 'Kept filling',
          hazardRefs: ['H1'],
          believed: '',
          actually: '',
          arrowRefs: [],
          passageIds: [],
          reasons: [],
        },
        {
          ref: 'F2',
          component: 'Controller',
          category: 'contribution' as const,
          text: 'Wet panel',
          hazardRefs: ['H2'],
          believed: '',
          actually: '',
          arrowRefs: [],
          passageIds: [],
          reasons: [],
        },
      ],
    };
    const p = applyDraft(createEmptyProject('T'), [], draft, 'rules');
    const [f1, f2] = p.findings.filter((f) => f.category === 'contribution');
    expect(f1!.constraintIds).toEqual([p.constraints[0]!.id]);
    expect(f2!.constraintIds).toEqual([]);
    expect(
      checkProject(p).filter((g) => g.rule === 'finding-without-violated-constraint'),
    ).toHaveLength(1);
  });
});
