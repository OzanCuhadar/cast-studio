/** What is linked to what on the check page, so both sides can glow together. Pure functions. */
import { comparePassageIds, itemMark, linkedItems, passageMark } from '../../model/evidence';
import type { Project, Suggestion } from '../../model/schema';

/** Something the user points at: a report passage, or a CAST item / diagram box. */
export type Target = { type: 'passage' | 'item'; id: string };

/** Hover makes linked parts glow, click pins the glow, "Why?" opens the reasoning. */
export interface PointerHandlers {
  onHover: (target: Target | null) => void;
  onPin: (target: Target) => void;
  onWhy: (target: Target) => void;
  /** Leave focus mode (click on empty space). */
  onClear: () => void;
}

/** Proposed boxes that are not in the CAST yet are drawn as dashed "ghost" boxes. */
export const ghostId = (suggestion: Suggestion) => `ghost:${suggestion.id}`;

export function ghostSuggestions(project: Project): Suggestion[] {
  return project.suggestions.filter((s) => s.status === 'open' && s.proposal.key === 'components');
}

export interface Related {
  passages: Set<string>;
  items: Set<string>;
}

/**
 * Hover gives a soft outline; a click "focuses": strong glow, and everything that is
 * not part of the focus (or of the hover) fades.
 */
export interface Highlight {
  soft: Related | null;
  strong: Related | null;
}

export type GlowLevel = 'soft' | 'strong' | undefined;

export function glowLevel(h: Highlight, side: keyof Related, id: string): GlowLevel {
  if (h.strong?.[side].has(id)) return 'strong';
  if (h.soft?.[side].has(id)) return 'soft';
  return undefined;
}

export function isDimmed(h: Highlight, side: keyof Related, id: string): boolean {
  return !!h.strong && glowLevel(h, side, id) === undefined;
}

/** Same report, or any report when `reportId` is not given (ids like "2.3" repeat across reports). */
const inReport = (x: { reportId: string }, reportId?: string) =>
  reportId === undefined || x.reportId === reportId;

/** Passage ids of one report (or of all reports) that a CAST item is based on, in order. */
export function passagesIn(project: Project, itemId: string, reportId?: string): string[] {
  const ids = project.evidence
    .filter((e) => e.status === 'accepted' && e.itemId === itemId && inReport(e, reportId))
    .map((e) => e.passageId);
  return [...new Set(ids)].sort(comparePassageIds);
}

/**
 * Everything that should glow when the user points at `target`. Passages are those of the
 * shown report (`reportId`), so a sentence of another report with the same number stays dark.
 */
export function relatedTo(
  project: Project,
  target: Target | null,
  reportId?: string,
): Related | null {
  if (!target) return null;
  if (target.type === 'passage') {
    const ghosts = ghostSuggestions(project)
      .filter((s) => s.passageId === target.id && inReport(s, reportId))
      .map(ghostId);
    return {
      passages: new Set([target.id]),
      items: new Set([...linkedItems(project, target.id, reportId), ...ghosts]),
    };
  }
  const ghost = ghostSuggestions(project).find((s) => ghostId(s) === target.id);
  if (ghost)
    return {
      passages: new Set(inReport(ghost, reportId) ? [ghost.passageId] : []),
      items: new Set([target.id]),
    };
  return {
    passages: new Set(passagesIn(project, target.id, reportId)),
    items: new Set([target.id]),
  };
}

export interface CheckCounts {
  covered: number;
  check: number;
  missing: number;
  dismissed: number;
  beyond: number;
}

/** The marks of one report's passages (all reports without `reportId`), and the CAST items no
 * report backs. */
export function checkCounts(project: Project, reportId?: string): CheckCounts {
  const counts: CheckCounts = { covered: 0, check: 0, missing: 0, dismissed: 0, beyond: 0 };
  for (const report of project.reports.filter((r) => inReport({ reportId: r.id }, reportId))) {
    for (const passage of report.passages) {
      const mark = passageMark(project, passage.id, report.id);
      if (mark !== 'none') counts[mark] += 1;
    }
  }
  const items = [
    ...project.losses,
    ...project.hazards,
    ...project.constraints,
    ...project.events,
    ...project.components,
    ...project.links,
    ...project.findings,
    ...project.systemicFactors,
    ...project.recommendations,
    ...project.questions,
  ];
  counts.beyond = items.filter((i) => itemMark(project, i.id) === 'beyond').length;
  return counts;
}
