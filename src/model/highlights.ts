/**
 * The highlighter: a sentence can carry one colour (important, medium, not important), and
 * the marker can colour exactly some of its words (letter ranges). Pure functions, unit-tested.
 */
import type { Highlight, HighlightLevel, Project } from './schema';

export const HIGHLIGHT_LABEL: Record<HighlightLevel, string> = {
  high: 'Important',
  medium: 'Medium',
  low: 'Not important',
};

export const HIGHLIGHT_LEVELS: HighlightLevel[] = ['high', 'medium', 'low'];

/** Marked words in one sentence: letters start..end (end not included). */
export interface MarkPiece {
  passageId: string;
  start: number;
  end: number;
  quote?: string;
}

export type Mark = Pick<Highlight, 'start' | 'end' | 'level'> & { start: number; end: number };

const isMark = (h: Highlight) => h.start !== undefined && h.end !== undefined;
const overlaps = (h: Highlight, piece: MarkPiece) =>
  h.passageId === piece.passageId && h.start! < piece.end && piece.start < h.end!;

/** Sets the colour of whole sentences (null removes it). Marked words are kept. */
export function setHighlights(
  project: Project,
  reportId: string,
  passageIds: string[],
  level: HighlightLevel | null,
): Project {
  const ids = new Set(passageIds);
  const kept = project.highlights.filter(
    (h) => h.reportId !== reportId || !ids.has(h.passageId) || isMark(h),
  );
  const added = level ? [...ids].map((passageId) => ({ reportId, passageId, level })) : [];
  return { ...project, highlights: [...kept, ...added] };
}

/** The marker: colours these words. Older marks they overlap are replaced. */
export function addMarks(
  project: Project,
  reportId: string,
  pieces: MarkPiece[],
  level: HighlightLevel,
): Project {
  const valid = pieces.filter((p) => p.end > p.start);
  if (valid.length === 0) return project;
  const kept = project.highlights.filter(
    (h) => h.reportId !== reportId || !isMark(h) || !valid.some((p) => overlaps(h, p)),
  );
  const added = valid.map((p) => ({
    reportId,
    passageId: p.passageId,
    level,
    start: p.start,
    end: p.end,
    ...(p.quote ? { quote: p.quote } : {}),
  }));
  return { ...project, highlights: [...kept, ...added] };
}

/**
 * The eraser. With pieces: removes the marks they touch. Without: removes every colour
 * (sentence and marks) on these sentences.
 */
export function eraseHighlights(
  project: Project,
  reportId: string,
  passageIds: string[],
  pieces?: MarkPiece[],
): Project {
  const ids = new Set(passageIds);
  const highlights = project.highlights.filter((h) => {
    if (h.reportId !== reportId) return true;
    if (pieces && pieces.length > 0) return !isMark(h) || !pieces.some((p) => overlaps(h, p));
    return !ids.has(h.passageId);
  });
  return { ...project, highlights };
}

/** passage id → sentence colour, for one report (marks not included). */
export function highlightMap(project: Project, reportId: string): Map<string, HighlightLevel> {
  return new Map(
    project.highlights
      .filter((h) => h.reportId === reportId && !isMark(h))
      .map((h) => [h.passageId, h.level]),
  );
}

/** passage id → its marked words, for one report. */
export function markMap(project: Project, reportId: string): Map<string, Mark[]> {
  const map = new Map<string, Mark[]>();
  for (const h of project.highlights) {
    if (h.reportId !== reportId || !isMark(h)) continue;
    const list = map.get(h.passageId) ?? [];
    list.push({ start: h.start!, end: h.end!, level: h.level });
    map.set(h.passageId, list);
  }
  return map;
}

/** The sentence colour all these sentences share, or undefined when they differ or have none. */
export function sharedHighlight(
  project: Project,
  reportId: string,
  passageIds: string[],
): HighlightLevel | undefined {
  const map = highlightMap(project, reportId);
  const levels = new Set(passageIds.map((id) => map.get(id)));
  return levels.size === 1 ? [...levels][0] : undefined;
}
