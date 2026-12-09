/**
 * Places arrow labels so they stay clear of boxes, other arrows and each other.
 * Each label may sit at one of a few spots along its arrow; for every arrow we pick the
 * spot whose label box overlaps the fewest boxes, placed labels and other arrows.
 * Pure geometry, unit-tested; the diagram passes the result to CastEdge as `labelAt`.
 */

export interface Segment {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Width of the label pill in pixels. */
  labelWidth: number;
  /** Height of the label pill (taller when it lists several actions). */
  labelHeight?: number;
  /** Control point when the arrow is a curve around a box (quadratic Bézier). */
  bend?: { x: number; y: number };
}

type Line = Pick<Segment, 'x1' | 'y1' | 'x2' | 'y2'>;

/** The point at t (0…1) along the arrow, straight or curved. */
export function pointAt(s: Line & { bend?: { x: number; y: number } }, t: number) {
  if (!s.bend) return { x: s.x1 + (s.x2 - s.x1) * t, y: s.y1 + (s.y2 - s.y1) * t };
  const u = 1 - t;
  return {
    x: u * u * s.x1 + 2 * u * t * s.bend.x + t * t * s.x2,
    y: u * u * s.y1 + 2 * u * t * s.bend.y + t * t * s.y2,
  };
}

/** The arrow as straight pieces: itself, or 10 short pieces along a curve. */
export function pieces(s: Line & { bend?: { x: number; y: number } }): Line[] {
  if (!s.bend) return [s];
  const steps = 10;
  return Array.from({ length: steps }, (_, i) => {
    const a = pointAt(s, i / steps);
    const b = pointAt(s, (i + 1) / steps);
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  });
}

/** Does the arrow (straight or curved) cross the rectangle? */
export const lineHitsRect = (s: Line & { bend?: { x: number; y: number } }, r: Rect) =>
  pieces(s).some((p) => segmentHitsRect(p, r));

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Spots along the arrow, in order of preference (0.3 keeps control/feedback pairs apart). */
const SPOTS = [0.3, 0.5, 0.7, 0.2, 0.4, 0.6, 0.8];
export const LABEL_HEIGHT = 22;

/** Rough pill width for 11px semibold text. */
export const labelWidth = (text: string) => Math.round(text.length * 6.3 + 18);

/** Pill height for a label with this many lines. */
export const labelHeight = (lines: number) => LABEL_HEIGHT + Math.max(0, lines - 1) * 15;

function labelRect(s: Segment, t: number): Rect {
  const { x, y } = pointAt(s, t);
  return {
    left: x - s.labelWidth / 2,
    right: x + s.labelWidth / 2,
    top: y - (s.labelHeight ?? LABEL_HEIGHT) / 2,
    bottom: y + (s.labelHeight ?? LABEL_HEIGHT) / 2,
  };
}

const overlaps = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Does the segment cross the rectangle? (Liang–Barsky clipping) */
export function segmentHitsRect(s: Pick<Segment, 'x1' | 'y1' | 'x2' | 'y2'>, r: Rect): boolean {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  let t0 = 0;
  let t1 = 1;
  const checks: [number, number][] = [
    [-dx, s.x1 - r.left],
    [dx, r.right - s.x1],
    [-dy, s.y1 - r.top],
    [dy, r.bottom - s.y1],
  ];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

/** Arrow id → position of its label along the arrow (0 = start, 1 = end). */
export function placeLabels(segments: Segment[], boxes: Rect[] = []): Record<string, number> {
  const placed: Rect[] = [];
  const result: Record<string, number> = {};
  for (const s of segments) {
    let best = 0.3;
    let bestScore = Infinity;
    SPOTS.forEach((t, rank) => {
      const rect = labelRect(s, t);
      const crossings = segments.filter((o) => o.id !== s.id && lineHitsRect(o, rect)).length;
      const clashes = placed.filter((p) => overlaps(p, rect)).length;
      const covered = boxes.filter((b) => overlaps(b, rect)).length;
      // Covering a box or another label is worst; crossing an arrow is bad; later spots cost a little.
      const score = (clashes + covered) * 100 + crossings * 10 + rank;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    });
    result[s.id] = best;
    placed.push(labelRect(s, best));
  }
  return result;
}
