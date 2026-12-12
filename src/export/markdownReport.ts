/**
 * The whole CAST analysis as one Markdown document, to hand in or share.
 * GitLab and GitHub draw the control structure from the Mermaid block.
 * Pure function, unit-tested.
 */
import { linkedPassages } from '../model/evidence';
import { beliefGaps } from '../model/beliefGaps';
import { beliefText } from '../model/findingText';
import {
  COMPONENT_KIND_LABEL,
  CONTROL_LEVEL,
  FINDING_CATEGORY,
  LINK_KIND_LABEL,
  LINK_STATUS,
  PRIORITY_LABEL,
  STATUS_LABEL,
  SYSTEMIC_CATEGORY,
  UCA_LABEL,
} from '../model/labels';
import { findItem } from '../model/items';
import type { ControlLink, FindingCategory, LinkKind, Project } from '../model/schema';
import { checkProject } from '../rules/completeness';
import { STEP_NAMES } from '../model/labels';
import { APP_NAME_VERSION } from '../appVersion';
import { draftNote, draftSummary } from '../model/draftMarks';

const CATEGORIES = Object.keys(FINDING_CATEGORY) as FindingCategory[];

/** Table cells can't contain line breaks or pipes. */
const cell = (s: string) => s.replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|') || '–';
/** " (→ SC-2)" when the recommendation became a safety constraint that still exists. */
const madeConstraint = (project: Project, id: string | undefined) => {
  const sc = id ? project.constraints.find((c) => c.id === id) : undefined;
  return sc ? ` (→ ${sc.code})` : '';
};
const codes = (project: Project, ids: string[]) =>
  ids.map((id) => findItem(project, id)?.code ?? '?').join(', ');

/** " (report 2.3, 2.5)" when the item is backed by report sentences. */
function sources(project: Project, itemId: string): string {
  const passages = linkedPassages(project, itemId);
  const draft = draftNote(findItem(project, itemId) ?? {});
  return (
    (passages.length > 0 ? ` _(report ${passages.join(', ')})_` : '') +
    (draft ? ` _${draft.trim()}_` : '')
  );
}

/** Mermaid arrow per kind: solid control, dotted feedback, two-way coordination, thick disturbance. */
const MERMAID_ARROW: Record<LinkKind, string> = {
  control: '-->',
  feedback: '-.->',
  coordination: '<-.->',
  disturbance: '==>',
};

/** "Inadequate: reading came late" */
export const linkStatusText = (l: Pick<ControlLink, 'status' | 'statusNote'>) =>
  `${LINK_STATUS[l.status].short}${l.statusNote ? `: ${l.statusNote}` : ''}`;

/** The control structure as a Mermaid flowchart. */
export function mermaidDiagram(project: Project): string {
  const node = new Map(project.components.map((c, i) => [c.id, `n${i + 1}`]));
  const label = (s: string) => s.replace(/"/g, "'").replace(/\s+/g, ' ').trim();
  const lines = ['graph TD'];
  for (const c of project.components) {
    lines.push(`  ${node.get(c.id)}["${label(`${c.code} ${c.name || 'Unnamed'}`)}"]`);
  }
  for (const l of project.links) {
    const from = node.get(l.sourceId);
    const to = node.get(l.targetId);
    if (!from || !to) continue;
    const mark = l.status === 'missing' ? '✕ ' : l.status === 'inadequate' ? '⚠ ' : '';
    const text = label(`${mark}${l.code}${l.label ? ` ${l.label}` : ''}`);
    // A missing arrow ends in a cross instead of an arrow head.
    const arrow = l.status === 'missing' ? '--x' : MERMAID_ARROW[l.kind];
    lines.push(`  ${from} ${arrow}|"${text}"| ${to}`);
  }
  return lines.join('\n');
}

export function buildMarkdownReport(project: Project, now = new Date()): string {
  const out: string[] = [];
  const push = (...lines: string[]) => out.push(...lines);
  const { system } = project;

  push(
    `# ${project.name}`,
    '',
    `_CAST analysis (Causal Analysis based on System Theory), exported from ${APP_NAME_VERSION} on ${now.toISOString().slice(0, 10)}._`,
    '',
  );
  if (draftSummary(project)) push(`_${draftSummary(project)}_`, '');

  // ---- Step 1 ----
  push(`## 1 ${STEP_NAMES[1].full}`, '');
  if (system.name) push(`**System:** ${system.name}  `);
  if (system.boundary) push(`**Boundary:** ${system.boundary}  `);
  if (system.description) push(`**What happened:** ${system.description}`);
  push('', '### Losses', '');
  for (const l of project.losses) push(`- **${l.code}** ${l.text}${sources(project, l.id)}`);
  if (project.losses.length === 0) push('_None yet._');
  push('', '### Hazards', '');
  for (const h of project.hazards) {
    const to = h.lossIds.length > 0 ? ` → leads to ${codes(project, h.lossIds)}` : '';
    push(`- **${h.code}** ${h.text}${to}${sources(project, h.id)}`);
  }
  if (project.hazards.length === 0) push('_None yet._');
  push('', '### Safety constraints', '');
  for (const c of project.constraints) {
    const to = c.hazardIds.length > 0 ? ` → prevents ${codes(project, c.hazardIds)}` : '';
    push(`- **${c.code}** ${c.text}${to}${sources(project, c.id)}`);
  }
  if (project.constraints.length === 0) push('_None yet._');
  push('', '### Timeline of events', '');
  if (project.events.length > 0) {
    push('| Code | Time | Who or what | What happened |', '|---|---|---|---|');
    for (const e of project.events) {
      push(
        `| ${e.code} | ${cell(e.time)} | ${cell(e.actor)} | ${cell(e.description)}${sources(project, e.id)} |`,
      );
    }
  } else push('_None yet._');
  if (project.questions.length > 0) {
    push('', '### Questions the analysis must answer', '');
    for (const q of project.questions) {
      const from = q.eventIds.length > 0 ? ` (raised by ${codes(project, q.eventIds)})` : '';
      const answer =
        q.answeredByIds.length > 0
          ? ` — answered by ${codes(project, q.answeredByIds)}`
          : ' — **open**';
      push(`- **${q.code}** ${q.text}${from}${answer}`);
    }
  }

  // ---- Step 2 ----
  push('', `## 2 ${STEP_NAMES[2].full}`, '');
  if (project.components.length > 0) {
    push('```mermaid', mermaidDiagram(project), '```', '');
    push(
      'Solid arrows are control actions, dotted arrows are feedback, two-headed dotted arrows are coordination, thick arrows are outside disturbances. ⚠ marks arrows that were inadequate at the time of the accident, ✕ arrows that were missing.',
      '',
    );
  }
  if (project.links.length > 0) {
    push(
      '| Code | Type | From | To | What is sent | At the time of the accident |',
      '|---|---|---|---|---|---|',
    );
    for (const l of project.links) {
      const name = (id: string) => project.components.find((c) => c.id === id)?.name ?? '?';
      push(
        `| ${l.code} | ${LINK_KIND_LABEL[l.kind]} | ${cell(name(l.sourceId))} | ${cell(name(l.targetId))} | ${cell(l.label)} | ${cell(linkStatusText(l))} |`,
      );
    }
  } else if (project.components.length === 0) push('_No control structure yet._');

  // ---- Step 3 ----
  push('', `## 3 ${STEP_NAMES[3].full}`);
  for (const c of project.components) {
    push('', `### ${c.code} ${c.name || 'Unnamed'} (${COMPONENT_KIND_LABEL[c.kind]})`);
    const findings = project.findings.filter((f) => f.componentId === c.id);
    if (findings.length === 0) push('', '_No findings yet._');
    for (const category of CATEGORIES) {
      const items = findings.filter((f) => f.category === category);
      if (items.length === 0) continue;
      push('', `**${FINDING_CATEGORY[category].title}**`, '');
      for (const f of items) {
        // The believed/actually note, unless the text already says it.
        const belief =
          (f.believed || f.actually) && f.text !== beliefText(f.believed, f.actually)
            ? ` (believed: ${f.believed || '–'}; actually: ${f.actually || '–'})`
            : '';
        const about = [...f.linkIds, ...f.eventIds];
        const aboutText = about.length > 0 ? ` — about ${codes(project, about)}` : '';
        const uca = f.ucaType
          ? ` [unsafe control action: ${UCA_LABEL[f.ucaType].toLowerCase()}]`
          : '';
        push(`- **${f.code}** ${f.text}${uca}${belief}${aboutText}${sources(project, f.id)}`);
      }
    }
  }
  if (project.components.length === 0) push('', '_No components yet._');
  const gapsInBelief = beliefGaps(project);
  if (gapsInBelief.length > 0) {
    push(
      '',
      '### Process model flaws: overview',
      '',
      '| Component | Finding | It believed | But actually | Feedback that should have told it |',
      '|---|---|---|---|---|',
    );
    for (const g of gapsInBelief) {
      push(
        `| ${g.boxCode} ${cell(g.boxName)} | ${g.code} | ${cell(g.believed)} | ${cell(g.actually)} | ${g.feedback.join(', ') || '–'} |`,
      );
    }
  }

  // ---- Step 4 ----
  push('', `## 4 ${STEP_NAMES[4].full}`, '');
  for (const s of project.systemicFactors) {
    const shown = s.findingIds.length > 0 ? ` — shown by ${codes(project, s.findingIds)}` : '';
    const involves = s.involvedIds.length > 0 ? ` — involves ${codes(project, s.involvedIds)}` : '';
    push(
      `- **${s.code}** (${SYSTEMIC_CATEGORY[s.category].title}) ${s.text}${shown}${involves}${sources(project, s.id)}`,
    );
  }
  if (project.systemicFactors.length === 0) push('_None yet._');
  if (project.assumptions.length > 0) {
    push(
      '',
      '### Assumptions that turned out false',
      '',
      '| Code | What was assumed | What showed it was false | What to watch | Held by |',
      '|---|---|---|---|---|',
    );
    for (const a of project.assumptions) {
      push(
        `| ${a.code} | ${cell(a.text)} | ${cell(a.evidence)} | ${cell(a.indicator)} | ${codes(project, [...a.componentIds, ...a.systemicFactorIds]) || '–'} |`,
      );
    }
  }

  // ---- Step 5 ----
  push('', `## 5 ${STEP_NAMES[5].full}`, '');
  if (project.recommendations.length > 0) {
    push(
      '| Code | Recommendation | Addresses | Strength | Priority | Owner | Status | Due | Could create new hazards | Leading indicator |',
      '|---|---|---|---|---|---|---|---|---|---|',
    );
    for (const r of project.recommendations) {
      push(
        `| ${r.code} | ${cell(r.text)}${madeConstraint(project, r.constraintId)} | ${codes(project, r.addressesIds) || '–'} | ${r.controlLevel ? CONTROL_LEVEL[r.controlLevel].label : '–'} | ${PRIORITY_LABEL[r.priority]} | ${cell(r.owner)} | ${STATUS_LABEL[r.status]} | ${cell(r.dueDate)} | ${cell(r.sideEffects)} | ${cell(r.leadingIndicator)} |`,
      );
    }
  } else push('_None yet._');

  // ---- Gaps and sources ----
  const gaps = checkProject(project);
  push('', '## Open gaps', '');
  for (const g of gaps) {
    push(`- ${g.severity === 'missing' ? '! Missing' : '? Check'} (step ${g.step}): ${g.message}`);
  }
  if (gaps.length === 0) push('No gaps found.');

  if (project.reports.length > 0) {
    push('', '## Sources', '');
    for (const r of project.reports) push(`- ${r.name} (${r.passages.length} numbered sentences)`);
  }
  return `${out.join('\n')}\n`;
}
