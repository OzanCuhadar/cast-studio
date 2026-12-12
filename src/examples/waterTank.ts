/**
 * The example from our pitch: a controller fills a water tank, the level reading
 * stops updating, the screen keeps showing the old value and the tank overflows.
 * It is deliberately incomplete, so the gap checker has three things to show.
 */
import { newId } from '../model/ids';
import { ProjectSchema } from '../model/schema';
import type { Project, ProjectInput } from '../model/schema';

export function createWaterTankExample(): Project {
  const E2 = newId();
  const L1 = newId();
  const H1 = newId();
  const H2 = newId();
  const SC1 = newId();
  const operator = newId();
  const controller = newId();
  const tank = newId();
  const F1 = newId();
  const F2 = newId();
  const F3 = newId();
  const F4 = newId();
  const S1 = newId();
  const FB1 = newId();
  const FB2 = newId();

  // Written without the fields that have defaults; the schema fills them in.
  const project: ProjectInput = {
    schemaVersion: 1,
    id: newId(),
    name: 'Water tank overflow (example)',
    updatedAt: new Date().toISOString(),
    system: {
      name: 'Automated water tank filling',
      description:
        'A software controller fills a water tank. An operator watches the level on a screen. ' +
        'The level reading stopped updating, but the screen kept showing the old value. ' +
        'Nobody noticed, and the tank overflowed.',
      boundary: 'Tank, inlet valve, level sensor, tank controller and operator.',
    },
    losses: [{ id: L1, code: 'L-1', text: 'Water damaged nearby equipment.' }],
    hazards: [
      { id: H1, code: 'H-1', text: 'Tank level exceeds the safe maximum.', lossIds: [L1] },
      { id: H2, code: 'H-2', text: 'Water reaches electrical equipment.', lossIds: [L1] },
    ],
    constraints: [
      {
        id: SC1,
        code: 'SC-1',
        text: 'Filling must stop before the tank reaches the safe level.',
        hazardIds: [H1],
      },
    ],
    events: [
      {
        id: newId(),
        code: 'E-1',
        time: '09:10',
        actor: 'Level sensor',
        description: 'Last level reading arrives: 62 %.',
      },
      {
        id: E2,
        code: 'E-2',
        time: '09:10–09:18',
        actor: 'Tank controller',
        description: 'No new readings arrive. The screen keeps showing 62 %. Filling continues.',
      },
      {
        id: newId(),
        code: 'E-3',
        time: '09:18',
        actor: 'Water tank',
        description: 'The tank overflows and water reaches nearby equipment.',
      },
    ],
    components: [
      {
        id: operator,
        code: 'C-1',
        name: 'Operator',
        kind: 'human',
        position: { x: 250, y: 0 },
      },
      {
        id: controller,
        code: 'C-2',
        name: 'Tank controller',
        kind: 'controller',
        position: { x: 250, y: 200 },
      },
      {
        id: tank,
        code: 'C-3',
        name: 'Water tank and inlet valve',
        kind: 'process',
        position: { x: 250, y: 400 },
      },
    ],
    links: [
      {
        id: newId(),
        code: 'CA-1',
        kind: 'control',
        sourceId: operator,
        targetId: controller,
        label: 'Stop filling',
      },
      {
        id: FB1,
        code: 'FB-1',
        kind: 'feedback',
        sourceId: controller,
        targetId: operator,
        label: 'Displayed level',
      },
      {
        id: newId(),
        code: 'CA-2',
        kind: 'control',
        sourceId: controller,
        targetId: tank,
        label: 'Open / close valve',
      },
      {
        id: FB2,
        code: 'FB-2',
        kind: 'feedback',
        sourceId: tank,
        targetId: controller,
        label: 'Level reading',
      },
    ],
    findings: [
      {
        id: F1,
        code: 'F-1',
        componentId: controller,
        category: 'contribution',
        text: 'The display showed the last reading but did not mark it as old.',
        hazardIds: [H1],
        constraintIds: [SC1],
        linkIds: [FB1],
      },
      {
        id: F2,
        code: 'F-2',
        componentId: controller,
        category: 'responsibility',
        text: 'Show the operator the current tank level.',
        hazardIds: [H1],
      },
      {
        id: F3,
        code: 'F-3',
        componentId: controller,
        category: 'processModelFlaw',
        text: 'The controller treated the last reading (62 %) as the current level.',
        hazardIds: [H1],
        believed: 'The level was 62 %, so filling could continue.',
        actually: 'The tank was almost full and still rising.',
        constraintIds: [SC1],
        linkIds: [FB2],
      },
      {
        id: F4,
        code: 'F-4',
        componentId: controller,
        category: 'context',
        text: 'Nothing in the design detected that readings had stopped arriving.',
        hazardIds: [],
      },
    ],
    systemicFactors: [
      {
        id: S1,
        code: 'S-1',
        category: 'communication',
        text: 'The feedback could not show the difference between live data and old data.',
        findingIds: [F1, F3],
        involvedIds: [controller, operator],
      },
    ],
    assumptions: [
      {
        id: newId(),
        code: 'A-1',
        text: 'A reading on the display is always the current level.',
        evidence: 'The sensor link dropped and the display kept the last value without any mark.',
        indicator: 'Number of sensor link drops per month and how long each lasted.',
        componentIds: [controller, operator],
        systemicFactorIds: [S1],
      },
    ],
    recommendations: [
      {
        id: newId(),
        code: 'R-1',
        text: 'Show a warning when new level data stops arriving.',
        addressesIds: [S1],
        priority: 'high',
        owner: 'Controls team',
      },
    ],
    reports: [],
    evidence: [],
    suggestions: [],
    questions: [
      {
        id: newId(),
        code: 'Q-1',
        text: 'Why did the controller keep filling while no new readings arrived?',
        eventIds: [E2],
        answeredByIds: [F3],
      },
    ],
  };
  return ProjectSchema.parse(project);
}
