/**
 * Completeness checks: finds gaps in a CAST analysis.
 * Pure function of the project, so every rule is unit-tested.
 *
 * Severity:
 * - "missing": something CAST clearly needs is absent (shown red);
 * - "check":   probably incomplete, the engineer should look (shown orange).
 */
import { CONTROL_LEVEL, LINK_KIND_LABEL, itemLabel } from '../model/labels';
import type { ControlLink, Project } from '../model/schema';
import { lintBlame } from './blameLinter';
import { allItems } from '../model/items';

export type CastStep = 1 | 2 | 3 | 4 | 5;
export type Severity = 'missing' | 'check';

export interface Gap {
  /** Stable key: rule name plus item id. */
  key: string;
  rule: string;
  step: CastStep;
  severity: Severity;
  message: string;
  /** The item the gap is about, so the UI can jump to it. */
  itemId?: string;
}

/** Findings of these kinds describe something that went wrong, so they need a fix. */
/** Finding categories that need a recommendation that fixes them. */
export const NEEDS_FIX = new Set(['contribution', 'processModelFlaw', 'physicalFailure']);

export function checkProject(project: Project): Gap[] {
  const gaps: Gap[] = [];
  const add = (gap: Omit<Gap, 'key'>) =>
    gaps.push({ ...gap, key: `${gap.rule}:${gap.itemId ?? 'project'}` });

  // ---- Step 1 ----
  if (project.losses.length === 0) {
    add({ rule: 'no-losses', step: 1, severity: 'missing', message: 'Add at least one loss.' });
  }
  for (const loss of project.losses) {
    if (!project.hazards.some((h) => h.lossIds.includes(loss.id))) {
      add({
        rule: 'loss-without-hazard',
        step: 1,
        severity: 'check',
        itemId: loss.id,
        message: `${itemLabel(loss)} is not linked to any hazard.`,
      });
    }
  }
  for (const hazard of project.hazards) {
    if (hazard.lossIds.length === 0) {
      add({
        rule: 'hazard-without-loss',
        step: 1,
        severity: 'check',
        itemId: hazard.id,
        message: `${itemLabel(hazard)} is not linked to a loss.`,
      });
    }
    if (!project.constraints.some((c) => c.hazardIds.includes(hazard.id))) {
      add({
        rule: 'hazard-without-constraint',
        step: 1,
        severity: 'missing',
        itemId: hazard.id,
        message: `${itemLabel(hazard)} has no safety constraint.`,
      });
    }
  }
  for (const constraint of project.constraints) {
    if (constraint.hazardIds.length === 0) {
      add({
        rule: 'constraint-without-hazard',
        step: 1,
        severity: 'check',
        itemId: constraint.id,
        message: `${itemLabel(constraint)} does not say which hazard it prevents.`,
      });
    }
  }

  // ---- Step 2 ----
  if (project.components.length === 0) {
    add({
      rule: 'no-components',
      step: 2,
      severity: 'missing',
      message: 'Draw the control structure: add the controllers and controlled processes.',
    });
  }
  for (const component of project.components) {
    const outgoing = project.links.filter((l) => l.sourceId === component.id);
    const incoming = project.links.filter((l) => l.targetId === component.id);
    if (outgoing.length === 0 && incoming.length === 0) {
      add({
        rule: 'component-not-connected',
        step: 2,
        severity: 'check',
        itemId: component.id,
        message: `${itemLabel(component)} is not connected to anything.`,
      });
    }
    const sendsControl = outgoing.some((l) => l.kind === 'control');
    const getsFeedback = incoming.some((l) => l.kind === 'feedback');
    if (sendsControl && !getsFeedback) {
      add({
        rule: 'controller-without-feedback',
        step: 2,
        severity: 'check',
        itemId: component.id,
        message: `${itemLabel(component)} sends control actions but gets no feedback.`,
      });
    }
  }

  // The environment is outside the system's control: it can only disturb a process.
  const kindOf = (id: string) => project.components.find((c) => c.id === id)?.kind;
  for (const link of project.links) {
    const from = project.components.find((c) => c.id === link.sourceId);
    const to = project.components.find((c) => c.id === link.targetId);
    if (!from || !to) continue;
    if (from.kind === 'environment' && link.kind !== 'disturbance') {
      add({
        rule: 'environment-sends-control',
        step: 2,
        severity: 'missing',
        itemId: link.id,
        message: `${link.code}: ${itemLabel(from)} is the environment, so it can only disturb, not send a ${LINK_KIND_LABEL[link.kind].toLowerCase()}. Change its type to Disturbance.`,
      });
    }
    if (to.kind === 'environment') {
      add({
        rule: 'environment-controlled',
        step: 2,
        severity: 'missing',
        itemId: link.id,
        message: `${link.code}: nothing in the system controls the environment (${itemLabel(to)}). If you can control it, it is part of the system: change the component type.`,
      });
    }
    if (
      link.kind === 'disturbance' &&
      kindOf(link.targetId) !== 'process' &&
      to.kind !== 'environment'
    ) {
      add({
        rule: 'disturbance-not-into-process',
        step: 2,
        severity: 'check',
        itemId: link.id,
        message: `${link.code}: a disturbance usually acts on a controlled process, not on ${itemLabel(to)}.`,
      });
    }
  }
  // The same action twice on one arrow is usually a mistake.
  const seen = new Map<string, string>();
  for (const link of project.links) {
    const text = link.label.trim().toLowerCase();
    const key = `${link.kind}:${link.sourceId}>${link.targetId}:${text}`;
    const first = seen.get(key);
    if (first) {
      add({
        rule: 'duplicate-arrow',
        step: 2,
        severity: 'check',
        itemId: link.id,
        message: text
          ? `${link.code} repeats ${first} (same components, same text).`
          : `${link.code} and ${first} are both empty between the same components: fill them in or delete one.`,
      });
    } else seen.set(key, link.code);
  }

  // CAST "communication and coordination": two controllers acting on the same box need
  // a way to coordinate, unless one of them controls the other.
  const linked = (a: string, b: string, kind: ControlLink['kind']) =>
    project.links.some(
      (l) =>
        l.kind === kind &&
        ((l.sourceId === a && l.targetId === b) || (l.sourceId === b && l.targetId === a)),
    );
  for (const target of project.components) {
    const controllers = [
      ...new Set(
        project.links
          .filter((l) => l.kind === 'control' && l.targetId === target.id)
          .map((l) => l.sourceId),
      ),
    ]
      .map((id) => project.components.find((c) => c.id === id))
      .filter((c) => c !== undefined);
    const pairs: string[] = [];
    for (let i = 0; i < controllers.length; i++) {
      for (let j = i + 1; j < controllers.length; j++) {
        const [a, b] = [controllers[i]!, controllers[j]!];
        if (linked(a.id, b.id, 'coordination') || linked(a.id, b.id, 'control')) continue;
        pairs.push(`${a.code} and ${b.code}`);
      }
    }
    if (pairs.length > 0) {
      add({
        rule: 'no-coordination',
        step: 2,
        severity: 'check',
        itemId: target.id,
        message: `${pairs.join(', ')} both control ${itemLabel(target)}, but nothing coordinates them. If they did coordinate, add a coordination link; if not, that may be a systemic factor.`,
      });
    }
  }

  // CAST looks above the people at the sharp end: management, company and regulators.
  if (
    project.components.length >= 2 &&
    !project.components.some((c) => c.kind === 'organization')
  ) {
    add({
      rule: 'no-higher-level',
      step: 2,
      severity: 'check',
      message:
        'No management, company or regulator box. CAST asks why the levels above the people at the sharp end did not prevent the loss.',
    });
  }

  // ---- Step 3 ----
  for (const component of project.components) {
    // Outside influences (weather, grid) are not analyzed like the parts of the system.
    if (component.kind === 'environment') continue;
    if (!project.findings.some((f) => f.componentId === component.id)) {
      add({
        rule: 'component-without-findings',
        step: 3,
        severity: 'check',
        itemId: component.id,
        message: `${itemLabel(component)} has no findings yet.`,
      });
    }
  }
  // CAST: every question raised by the events must be answered by the analysis.
  for (const question of project.questions) {
    if (question.answeredByIds.length === 0) {
      add({
        rule: 'question-unanswered',
        step: 3,
        severity: 'check',
        itemId: question.id,
        message: `${itemLabel(question)} is not answered by any finding yet.`,
      });
    }
  }

  // An arrow that did not work at the time of the accident needs a finding that says why.
  for (const link of project.links) {
    if (link.status === 'worked') continue;
    if (!project.findings.some((f) => f.linkIds.includes(link.id))) {
      add({
        rule: 'broken-arrow-unexplained',
        step: 3,
        severity: 'check',
        itemId: link.id,
        message: `${link.code} was ${link.status === 'missing' ? 'missing' : 'inadequate'} at the time of the accident, but no finding explains why. Add a finding and link it to ${link.code}.`,
      });
    }
  }

  // CAST: a flaw is a safety constraint that was not enforced. Which one?
  if (project.constraints.length > 0) {
    for (const finding of project.findings) {
      if (!NEEDS_FIX.has(finding.category) || finding.constraintIds.length > 0) continue;
      add({
        rule: 'finding-without-violated-constraint',
        step: 3,
        severity: 'check',
        itemId: finding.id,
        message: `${itemLabel(finding)} does not say which safety constraint was not enforced.`,
      });
    }
  }

  // ---- Step 4 ----
  for (const factor of project.systemicFactors) {
    if (factor.findingIds.length === 0) {
      add({
        rule: 'systemic-without-findings',
        step: 4,
        severity: 'check',
        itemId: factor.id,
        message: `${itemLabel(factor)} is not linked to any finding.`,
      });
    }
  }

  // ---- Step 5 ----
  const addressed = new Set(project.recommendations.flatMap((r) => r.addressesIds));
  for (const finding of project.findings) {
    if (!NEEDS_FIX.has(finding.category)) continue;
    const viaSystemic = project.systemicFactors.some(
      (s) => addressed.has(s.id) && s.findingIds.includes(finding.id),
    );
    if (!addressed.has(finding.id) && !viaSystemic) {
      add({
        rule: 'finding-without-recommendation',
        step: 5,
        severity: 'check',
        itemId: finding.id,
        message: `${itemLabel(finding)} has no recommendation that addresses it.`,
      });
    }
  }
  for (const recommendation of project.recommendations) {
    if (recommendation.addressesIds.length === 0) {
      add({
        rule: 'recommendation-without-target',
        step: 5,
        severity: 'missing',
        itemId: recommendation.id,
        message: `${itemLabel(recommendation)} does not say which finding it addresses.`,
      });
    }
  }

  // Hierarchy of controls: if every rated fix relies on people, ask for a stronger one.
  const rated = project.recommendations.filter((r) => r.controlLevel);
  if (
    rated.length > 0 &&
    rated.every((r) => r.controlLevel && !CONTROL_LEVEL[r.controlLevel].strong)
  ) {
    add({
      rule: 'only-weak-fixes',
      step: 5,
      severity: 'check',
      message:
        'Only weak recommendations: every recommendation is a procedure or training. Can the design change (eliminate the hazard or add an engineering control)?',
    });
  }

  // "Do operators really cause accidents?": a fix only at the sharp end leaves the
  // management, company or regulator that shaped the situation unchanged.
  const higherLevel = (id: string) => {
    if (project.systemicFactors.some((s) => s.id === id)) return true;
    const finding = project.findings.find((f) => f.id === id);
    return finding !== undefined && kindOf(finding.componentId) === 'organization';
  };
  if (
    project.recommendations.length > 0 &&
    !project.recommendations.some((r) => r.addressesIds.some(higherLevel))
  ) {
    add({
      rule: 'fixes-only-at-sharp-end',
      step: 5,
      severity: 'check',
      message:
        'Every recommendation addresses an operator or a piece of equipment. Add one for a higher level (management, company, regulator) or for a systemic factor.',
    });
  }

  // CAST is blame-free: wording that blames people or judges with hindsight stops the
  // analysis at a person instead of asking why their actions made sense at the time.
  const texts: [CastStep, { id: string; code: string }, string][] = [
    ...project.events.map((e): [CastStep, typeof e, string] => [1, e, e.description]),
    ...project.findings.map((f): [CastStep, typeof f, string] => [
      3,
      f,
      [f.text, f.believed, f.actually].join(' '),
    ]),
    ...project.systemicFactors.map((s): [CastStep, typeof s, string] => [4, s, s.text]),
    ...project.recommendations.map((r): [CastStep, typeof r, string] => [5, r, r.text]),
  ];
  for (const [step, item, text] of texts) {
    const [first] = lintBlame(text);
    if (!first) continue;
    add({
      rule: 'blame-language',
      step,
      severity: 'check',
      itemId: item.id,
      message: `${item.code} says “${first.phrase}”: ${first.reason.split(':')[0]!.toLowerCase()} wording. Try: ${first.suggestion}.`,
    });
  }

  // An item with no words yet is still being written: no warnings about it until it has some.
  const blank = new Set(
    allItems(project)
      .filter((i) => i.key !== 'links' && i.key !== 'components' && !i.label.trim())
      .map((i) => i.id),
  );
  return gaps.filter((g) => !g.itemId || !blank.has(g.itemId));
}
