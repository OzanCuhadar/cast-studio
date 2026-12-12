/**
 * Readiness: one number for "how complete is this CAST analysis?", built from a short
 * checklist per step. A checklist item about "every X" only counts once there is an X,
 * so an empty analysis is 0 %. Pure function, unit-tested.
 */
import type { Project } from '../model/schema';
import { checkProject } from './completeness';
import type { CastStep } from './completeness';

export interface ReadinessCheck {
  step: CastStep;
  label: string;
  ok: boolean;
}

export interface Readiness {
  percent: number;
  checks: ReadinessCheck[];
  byStep: { step: CastStep; done: number; total: number }[];
}

export function readiness(project: Project): Readiness {
  const gaps = checkProject(project);
  const none = (rule: string) => !gaps.some((g) => g.rule === rule);
  const noMissing = (step: CastStep) =>
    !gaps.some((g) => g.step === step && g.severity === 'missing');
  const has = {
    hazards: project.hazards.length > 0,
    boxes: project.components.length >= 2,
    findings: project.findings.length > 0,
    factors: project.systemicFactors.length > 0,
    fixes: project.recommendations.length > 0,
  };

  const checks: ReadinessCheck[] = [
    { step: 1, label: 'At least one loss', ok: project.losses.length > 0 },
    { step: 1, label: 'At least one hazard', ok: has.hazards },
    {
      step: 1,
      label: 'Every hazard has a safety constraint',
      ok: has.hazards && none('hazard-without-constraint'),
    },
    { step: 1, label: 'Timeline of events', ok: project.events.length > 0 },

    { step: 2, label: 'Controllers and processes drawn', ok: has.boxes },
    { step: 2, label: 'Control actions', ok: project.links.some((l) => l.kind === 'control') },
    { step: 2, label: 'Feedback', ok: project.links.some((l) => l.kind === 'feedback') },
    { step: 2, label: 'Nothing missing in the structure', ok: has.boxes && noMissing(2) },

    {
      step: 3,
      label: 'Every component analysed',
      ok: has.findings && none('component-without-findings'),
    },
    {
      step: 3,
      label: 'Every question answered',
      ok: has.findings && none('question-unanswered'),
    },
    {
      step: 3,
      label: 'Inadequate control actions and feedback are explained',
      ok: has.findings && none('broken-arrow-unexplained'),
    },
    {
      step: 3,
      label: 'Each finding names the violated constraint',
      ok: has.findings && none('finding-without-violated-constraint'),
    },
    { step: 3, label: 'Blame-free wording', ok: has.findings && none('blame-language') },

    { step: 4, label: 'Systemic factors found', ok: has.factors },
    {
      step: 4,
      label: 'Each factor linked to findings',
      ok: has.factors && none('systemic-without-findings'),
    },

    { step: 5, label: 'Recommendations written', ok: has.fixes },
    {
      step: 5,
      label: 'Every finding has a recommendation',
      ok: has.fixes && none('finding-without-recommendation'),
    },
    {
      step: 5,
      label: 'Each recommendation says what it addresses',
      ok: has.fixes && none('recommendation-without-target'),
    },
  ];

  const byStep = ([1, 2, 3, 4, 5] as CastStep[]).map((step) => {
    const mine = checks.filter((c) => c.step === step);
    return { step, done: mine.filter((c) => c.ok).length, total: mine.length };
  });
  const done = checks.filter((c) => c.ok).length;
  return { percent: Math.round((done / checks.length) * 100), checks, byStep };
}
