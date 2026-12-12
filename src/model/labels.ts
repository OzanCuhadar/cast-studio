/** Display names shared by several screens. */
import type {
  ComponentKind,
  FindingCategory,
  ControlLevel,
  LinkKind,
  LinkStatus,
  Priority,
  RecommendationStatus,
  SystemicCategory,
  UcaType,
} from './schema';
import type { CastStep } from '../rules/completeness';

/**
 * The five CAST steps. `full` is the CAST Handbook name (page titles, Home, Review, exports);
 * `short` fits the sidebar.
 */
export const STEP_NAMES: Record<CastStep, { short: string; full: string }> = {
  1: { short: 'Basic information', full: 'Assemble basic information' },
  2: { short: 'Control structure', full: 'Model the safety control structure' },
  3: { short: 'Component analysis', full: 'Analyze each component in the loss' },
  4: { short: 'Control structure flaws', full: 'Identify control structure flaws' },
  5: { short: 'Improvement program', full: 'Create an improvement program' },
};

/** "1 gap", "3 gaps". Pass the plural when it is not just word + s. */
export function plural(n: number, word: string, many = `${word}s`): string {
  return `${n} ${n === 1 ? word : many}`;
}

export const STATUS_LABEL: Record<RecommendationStatus, string> = {
  open: 'Open',
  inProgress: 'In progress',
  done: 'Done',
};

export const COMPONENT_KIND_LABEL: Record<ComponentKind, string> = {
  controller: 'Controller',
  process: 'Controlled process',
  human: 'Human',
  organization: 'Organization',
  environment: 'Environment',
};

export const LINK_KIND_LABEL: Record<LinkKind, string> = {
  control: 'Control action',
  feedback: 'Feedback',
  coordination: 'Coordination',
  disturbance: 'Disturbance',
};

/** Did the arrow work at the time of the accident? `short` is used in tables. */
export const LINK_STATUS: Record<LinkStatus, { label: string; short: string }> = {
  worked: { label: 'Worked as designed', short: 'Worked' },
  inadequate: { label: 'Inadequate (late, wrong or unclear)', short: 'Inadequate' },
  missing: { label: 'Missing (never sent or did not exist)', short: 'Missing' },
};

export const FINDING_CATEGORY: Record<FindingCategory, { title: string; question: string }> = {
  responsibility: {
    title: 'Safety responsibilities',
    question: 'What was this component supposed to do to keep the system safe?',
  },
  contribution: {
    title: 'Contribution to the hazardous state',
    question: 'What did it do, or not do, that helped create the hazardous state?',
  },
  processModelFlaw: {
    title: 'Process model flaws',
    question: 'What did it believe about the system that turned out to be wrong?',
  },
  physicalFailure: {
    title: 'Physical failures and missing barriers',
    question:
      'Which parts failed or behaved unexpectedly, and which physical protection (barrier, relief, interlock) was missing?',
  },
  context: {
    title: 'Contextual factors',
    question:
      'Why did its actions make sense at the time? Which information, pressures or design shaped them?',
  },
};

export const SYSTEMIC_CATEGORY: Record<SystemicCategory, { title: string; hint: string }> = {
  communication: {
    title: 'Communication and coordination',
    hint: 'Information that did not reach the right controller, or unclear responsibilities.',
  },
  safetyCulture: {
    title: 'Safety culture',
    hint: 'Attitudes and habits that made unsafe behaviour normal.',
  },
  changesOverTime: {
    title: 'Changes over time',
    hint: 'Slow drift, changed procedures or equipment that nobody re-checked for safety.',
  },
  economicPressure: {
    title: 'Economic and schedule pressure',
    hint: 'Cost or time pressure that pushed decisions away from safety.',
  },
  safetyManagement: {
    title: 'Safety management system',
    hint: 'How hazards, audits and changes are managed in the organization.',
  },
  safetyInformation: {
    title: 'Safety information system',
    hint: 'How incidents and lessons are recorded, shared and used.',
  },
  other: { title: 'Other', hint: 'Anything that does not fit the categories above.' },
};

/**
 * Which finding categories a box gets. Equipment has no beliefs, so a controlled process
 * gets physical failures instead of process model flaws. Categories that already hold
 * findings (e.g. from an older file) are always shown so nothing is hidden.
 */
export function categoriesFor(
  kind: ComponentKind,
  used: Iterable<FindingCategory> = [],
): FindingCategory[] {
  const base: FindingCategory[] =
    kind === 'process' || kind === 'environment'
      ? ['responsibility', 'contribution', 'physicalFailure', 'context']
      : ['responsibility', 'contribution', 'processModelFlaw', 'context'];
  const all = new Set<FindingCategory>([...base, ...used]);
  return (Object.keys(FINDING_CATEGORY) as FindingCategory[]).filter((c) => all.has(c));
}

/** Kinds of box that issue control actions, so their contributions can be unsafe control actions. */
export const ISSUES_CONTROL = new Set<ComponentKind>(['controller', 'human', 'organization']);

export const UCA_LABEL: Record<UcaType, string> = {
  notProvided: 'Not provided',
  providedUnsafe: 'Provided, but unsafe',
  wrongTiming: 'Too early, too late or wrong order',
  wrongDuration: 'Stopped too soon or applied too long',
};

/** Hierarchy of controls, strongest first. */
export const CONTROL_LEVEL: Record<ControlLevel, { label: string; hint: string; strong: boolean }> =
  {
    eliminate: { label: 'Eliminate the hazard', hint: 'Design it out', strong: true },
    engineering: {
      label: 'Engineering control',
      hint: 'Interlock, barrier, automation',
      strong: true,
    },
    administrative: {
      label: 'Procedure or rule',
      hint: 'Checklists, work rules, sign-offs',
      strong: false,
    },
    training: { label: 'Training or warning', hint: 'Relies on people remembering', strong: false },
  };

export const PRIORITY_LABEL: Record<Priority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

/** "H-2 · Water reaches electrical equipment", shortened for chips and lists. */
export function itemLabel(item: { code: string; text?: string; name?: string }, max = 60): string {
  const body = (item.name ?? item.text ?? '').trim().replace(/\.$/, '');
  if (!body) return item.code;
  const short = body.length > max ? `${body.slice(0, max - 1)}…` : body;
  return `${item.code} · ${short}`;
}

/**
 * Hint words: short prompts that help find causes, like the guide words of the CAST
 * Handbook. Clicking one starts a new finding with the hint as its first words.
 */
export const HINT_WORDS: Record<FindingCategory, string[]> = {
  responsibility: [
    'Keep the process within safe limits',
    'Stop the process when unsafe',
    'Report problems upward',
    'Check before restarting',
    'Supervise contractors',
  ],
  contribution: [
    'Action not given',
    'Action given when unsafe',
    'Too early or too late',
    'Stopped too soon or kept too long',
    'Feedback not passed on',
  ],
  processModelFlaw: [
    'Feedback missing',
    'Feedback delayed',
    'Wrong reading trusted',
    'Wrong belief about the mode',
    'Did not know about a change',
    'Outdated procedure',
  ],
  physicalFailure: [
    'Sensor failed',
    'Valve stuck',
    'No interlock',
    'No relief or overflow',
    'Alarm not loud enough',
    'Wear not inspected',
  ],
  context: [
    'Time pressure',
    'Conflicting goals',
    'Too many alarms',
    'Night shift / fatigue',
    'Unclear responsibility',
    'Training did not cover this',
    'Normal practice at the time',
  ],
};

/** Hint words for systemic factors (Step 4), per category. */
export const SYSTEMIC_HINTS: Record<SystemicCategory, string[]> = {
  communication: ['Handover lost information', 'Two controllers, nobody in charge'],
  safetyCulture: ['Shortcuts were normal', 'Bad news not welcome'],
  changesOverTime: ['Slow drift from the procedure', 'Change not checked for safety'],
  economicPressure: ['Production before safety', 'Maintenance budget cut'],
  safetyManagement: ['Earlier incidents not followed up', 'Audits only on paper'],
  safetyInformation: ['Lessons not shared', 'Hazard log out of date'],
  other: ['Regulator did not check this'],
};
