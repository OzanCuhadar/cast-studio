/**
 * The highlighter pen: each report sentence can carry one level (important, medium, not
 * important). Pure functions, unit-tested.
 */
import type { HighlightLevel, Project } from './schema';

export const HIGHLIGHT_LABEL: Record<HighlightLevel, string> = {
  high: 'Important',
  medium: 'Medium',
  low: 'Not important',
};

export const HIGHLIGHT_LEVELS: HighlightLevel[] = ['high', 'medium', 'low'];

/** Sets the level of these sentences (null = eraser). One highlight per sentence. */
export function setHighlights(
  project: Project,
  reportId: string,
  passageIds: string[],
  level: HighlightLevel | null,
): Project {
  const ids = new Set(passageIds);
  const kept = project.highlights.filter((h) => h.reportId !== reportId || !ids.has(h.passageId));
  const added = level ? [...ids].map((passageId) => ({ reportId, passageId, level })) : [];
  return { ...project, highlights: [...kept, ...added] };
}

/** passage id → level, for one report. */
export function highlightMap(project: Project, reportId: string): Map<string, HighlightLevel> {
  return new Map(
    project.highlights.filter((h) => h.reportId === reportId).map((h) => [h.passageId, h.level]),
  );
}

/** The level all these sentences share, or undefined when they differ or have none. */
export function sharedHighlight(
  project: Project,
  reportId: string,
  passageIds: string[],
): HighlightLevel | undefined {
  const map = highlightMap(project, reportId);
  const levels = new Set(passageIds.map((id) => map.get(id)));
  return levels.size === 1 ? [...levels][0] : undefined;
}
