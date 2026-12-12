/**
 * Guiding questions for analysing one box (CAST step 3), in the spirit of Leveson's CAST
 * Handbook, worded for each kind of box. Each question belongs to the finding category its
 * answer goes into, so "+ Finding" can start the right kind of finding. Static, free, offline.
 */
import type { ComponentKind, FindingCategory } from '../model/schema';

export interface HandbookQuestion {
  text: string;
  category: FindingCategory;
}

const HUMAN: HandbookQuestion[] = [
  { text: 'What were its safety responsibilities for this hazard?', category: 'responsibility' },
  { text: 'What did it do, or not do, that helped create the hazard?', category: 'contribution' },
  {
    text: 'What did it believe about the state of the system, and where did that belief come from?',
    category: 'processModelFlaw',
  },
  {
    text: 'What information, alerts and feedback did it have at that moment?',
    category: 'processModelFlaw',
  },
  { text: 'What goals, pressures or incentives shaped its decisions?', category: 'context' },
  { text: 'What training, procedures and workload did it have?', category: 'context' },
  { text: 'Why did its actions make sense to it at the time?', category: 'context' },
];

const AUTOMATION: HandbookQuestion[] = [
  { text: 'What was it designed to do to prevent this hazard?', category: 'responsibility' },
  {
    text: 'Which commands did it give, not give, or give too early, too late or for too long?',
    category: 'contribution',
  },
  {
    text: 'What did its internal model of the process say, and how was that model updated?',
    category: 'processModelFlaw',
  },
  {
    text: 'Which sensor inputs or feedback did it rely on, and were they correct and on time?',
    category: 'processModelFlaw',
  },
  {
    text: 'Which requirements or design assumptions made this behaviour look correct?',
    category: 'context',
  },
  {
    text: 'How could the people working with it see what it was doing and take over?',
    category: 'context',
  },
];

const ORGANIZATION: HandbookQuestion[] = [
  {
    text: 'What safety responsibilities did it have over the levels below it?',
    category: 'responsibility',
  },
  {
    text: 'Which decisions, policies or gaps in oversight helped create the hazard?',
    category: 'contribution',
  },
  {
    text: 'What did it believe about the safety of the operation below, and from which reports?',
    category: 'processModelFlaw',
  },
  {
    text: 'What warnings about this risk did it receive before, and what happened to them?',
    category: 'processModelFlaw',
  },
  { text: 'What economic, schedule or political pressures did it face?', category: 'context' },
  { text: 'How had its rules, staffing or oversight changed over time?', category: 'context' },
];

const PROCESS: HandbookQuestion[] = [
  {
    text: 'Which physical parts failed or behaved in an unexpected way?',
    category: 'physicalFailure',
  },
  {
    text: 'Which barriers or protections were missing or did not work?',
    category: 'physicalFailure',
  },
  {
    text: 'How did the operating conditions differ from what the design assumed?',
    category: 'context',
  },
];

/** The questions for a kind of box. Outside influences (environment) are not analysed. */
export function handbookQuestions(kind: ComponentKind): HandbookQuestion[] {
  switch (kind) {
    case 'human':
      return HUMAN;
    case 'controller':
      return AUTOMATION;
    case 'organization':
      return ORGANIZATION;
    case 'process':
      return PROCESS;
    case 'environment':
      return [];
  }
}

/** How a handbook question is stored as an open question of the analysis, about one box. */
export function questionAbout(boxName: string, question: HandbookQuestion): string {
  return `${boxName.trim() || 'This box'}: ${question.text}`;
}
