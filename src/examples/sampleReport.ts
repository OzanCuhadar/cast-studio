/**
 * DEMO DATA for "Import report → CAST → Check against report".
 *
 * Real report reading and AI extraction don't exist yet. Whatever files the user picks,
 * this fictional incident report and this scripted check result are used, so the
 * interface can be shown and tested. The text is our own, written for this demo.
 */
import { newId } from '../model/ids';
import type { EvidenceLink, Project, Report, Suggestion } from '../model/schema';
import { createWaterTankExample } from './waterTank';

const SECTION_TITLES: Record<string, string> = {
  '1': 'Summary',
  '2': 'Sequence of events',
  '3': 'Organizational background',
  '4': 'Conclusions of the investigation',
};

const PASSAGES: [id: string, text: string][] = [
  [
    '1.1',
    'On 14 March at 09:18 the main water tank in Building C overflowed. The control room operator did not notice the rising level before the overflow.',
  ],
  [
    '1.2',
    'Water ran into the neighbouring switchgear room and damaged electrical equipment. Repair costs are estimated at €40,000.',
  ],
  [
    '2.1',
    'At 09:10 the tank controller received its last level reading from the level sensor: 62 %.',
  ],
  [
    '2.2',
    'From 09:10 no further readings arrived. A connector on the sensor cable had worked loose; the cable had been reconnected during maintenance two weeks earlier.',
  ],
  [
    '2.3',
    'The controller kept showing 62 % on the operator display. The screen gave no sign that the value had not been updated for eight minutes.',
  ],
  [
    '2.4',
    'The operator on duty was responsible for the tank and three other process screens at the same time.',
  ],
  [
    '2.5',
    'Because the controller still saw 62 %, it kept the inlet valve open. The tank overflowed at 09:18.',
  ],
  [
    '2.6',
    'The week before, the shift supervisor had approved switching off the independent high-level alarm because it had raised several false alarms.',
  ],
  [
    '3.1',
    'The sensor wiring had been replaced by an external maintenance contractor. There was no procedure to test the level measurement after maintenance.',
  ],
  [
    '3.2',
    'After budget cuts in 2025, the control room was staffed by one operator per shift instead of two.',
  ],
  [
    '3.3',
    'A similar case of a frozen level reading occurred in 2025 at another tank. It was fixed locally and never reported.',
  ],
  ['4.1', 'The investigation concludes that the direct cause was operator inattention.'],
  ['4.2', 'The report recommends retraining the operator on monitoring procedures.'],
];

/** Green links: passage → CAST item codes it backs, with the reasoning shown under "Why?". */
const COVERED: [passageId: string, codes: string[], reasoning: string][] = [
  [
    '1.1',
    ['E-3', 'C-1', 'C-3'],
    'The report states the tank overflowed at 09:18 and that the operator was watching. This matches event E-3 and the boxes for the operator and the tank.',
  ],
  [
    '1.2',
    ['L-1', 'H-2'],
    'Water reaching the switchgear and damaging equipment is the loss L-1, and the hazardous state H-2 (water reaches electrical equipment).',
  ],
  [
    '2.1',
    ['E-1', 'FB-2'],
    'The last level reading at 09:10 is event E-1, and it travels over the feedback arrow FB-2 (level reading).',
  ],
  [
    '2.3',
    ['F-1', 'F-3', 'C-2', 'FB-1'],
    'The display showed an old value with no warning. Findings F-1 and F-3 describe this for the tank controller, and FB-1 is the displayed level.',
  ],
  [
    '2.5',
    ['H-1', 'E-3', 'CA-2'],
    'The controller kept the valve open (control action CA-2) until the tank level exceeded the safe maximum (H-1) at 09:18 (E-3).',
  ],
];

export function createImportedReportDemo(fileNames: string[] = []): Project {
  const base = createWaterTankExample();
  const all = [
    ...base.losses,
    ...base.hazards,
    ...base.constraints,
    ...base.events,
    ...base.components,
    ...base.links,
    ...base.findings,
    ...base.systemicFactors,
    ...base.recommendations,
  ];
  const idOf = (code: string): string => {
    const item = all.find((i) => i.code === code);
    if (!item) throw new Error(`Demo data refers to unknown item ${code}`);
    return item.id;
  };

  const report: Report = {
    id: newId(),
    name:
      fileNames.length > 0
        ? fileNames.join(', ')
        : 'Incident report: water tank overflow, Building C',
    passages: PASSAGES.map(([id, text]) => ({ id, text })),
    sectionTitles: SECTION_TITLES,
  };

  const evidence: EvidenceLink[] = COVERED.flatMap(([passageId, codes, note]) =>
    codes.map((code) => ({
      id: newId(),
      itemId: idOf(code),
      reportId: report.id,
      passageId,
      source: 'ai' as const,
      status: 'accepted' as const,
      note,
    })),
  );

  const operator = idOf('C-1');
  const controller = idOf('C-2');
  const tank = idOf('C-3');
  const H1 = idOf('H-1');
  const F1 = idOf('F-1');

  const suggest = (s: Omit<Suggestion, 'id' | 'reportId' | 'status'>): Suggestion => ({
    ...s,
    id: newId(),
    reportId: report.id,
    status: 'open',
  });

  const suggestions: Suggestion[] = [
    suggest({
      passageId: '2.2',
      severity: 'check',
      title: 'Event missing from the timeline',
      reasoning:
        'The report says the readings stopped at 09:10 because a sensor connector worked loose. The timeline has no event for this, so the reason the feedback stopped is not visible in the analysis.',
      proposal: {
        key: 'events',
        fields: {
          time: '09:10',
          actor: 'Level sensor',
          description: 'A loose cable connector stops the level readings.',
        },
      },
    }),
    suggest({
      passageId: '2.4',
      severity: 'check',
      title: 'Context for the operator',
      reasoning:
        'The operator had to watch three other screens at the same time. This helps explain why the old value was not noticed, which is a contextual factor CAST asks for.',
      proposal: {
        key: 'findings',
        fields: {
          componentId: operator,
          category: 'context',
          text: 'The operator watched the tank and three other process screens at the same time.',
          hazardIds: [H1],
        },
      },
    }),
    suggest({
      passageId: '2.6',
      severity: 'missing',
      title: 'Controller missing: Shift supervisor',
      reasoning:
        'The report names a shift supervisor who decided to switch off the high-level alarm. That decision controls the safety system, but nobody in the control structure has this role.',
      proposal: {
        key: 'components',
        fields: { name: 'Shift supervisor', kind: 'human', position: { x: -140, y: 100 } },
        link: {
          kind: 'control',
          otherId: controller,
          label: 'Switch off high-level alarm',
          newIsSource: true,
        },
      },
    }),
    suggest({
      passageId: '3.1',
      severity: 'missing',
      title: 'Controller missing: Maintenance contractor',
      reasoning:
        'An external contractor changed the sensor wiring that later failed. The contractor acts on the controlled process, but is not part of the control structure.',
      proposal: {
        key: 'components',
        fields: {
          name: 'Maintenance contractor',
          kind: 'organization',
          position: { x: 560, y: 300 },
        },
        link: { kind: 'control', otherId: tank, label: 'Rewire level sensor', newIsSource: true },
      },
    }),
    suggest({
      passageId: '3.2',
      severity: 'check',
      title: 'Possible systemic factor: staffing',
      reasoning:
        'Fewer operators per shift means more screens per person (see 2.4). This may be economic pressure that shaped the operator’s situation.',
      proposal: {
        key: 'systemicFactors',
        fields: {
          category: 'economicPressure',
          text: 'Budget cuts reduced the control room from two operators to one per shift.',
          findingIds: [],
        },
      },
    }),
    suggest({
      passageId: '3.3',
      severity: 'check',
      title: 'Possible systemic factor: lessons not shared',
      reasoning:
        'The same kind of frozen reading happened before but was never reported, so nobody could learn from it. This points to a gap in the safety information system.',
      proposal: {
        key: 'systemicFactors',
        fields: {
          category: 'safetyInformation',
          text: 'A similar frozen-reading event in 2025 was fixed locally but never reported.',
          findingIds: [F1],
        },
      },
    }),
    suggest({
      passageId: '4.1',
      severity: 'check',
      title: 'Blame wording in the report: ask why',
      reasoning:
        '“Operator inattention” stops the explanation at a person. CAST asks why the behaviour made sense: the display showed a believable value (2.3) and the operator watched four screens (2.4). Record what the operator believed instead.',
      proposal: {
        key: 'findings',
        fields: {
          componentId: operator,
          category: 'processModelFlaw',
          text: 'The operator believed the displayed 62 % was the current tank level.',
          hazardIds: [H1],
        },
      },
    }),
  ];

  return {
    ...base,
    name: 'Water tank overflow (imported report, demo)',
    reports: [report],
    evidence,
    suggestions,
  };
}
