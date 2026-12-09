/**
 * Lays out the arrows of a control structure: groups arrows between the same boxes,
 * picks the sides they connect to, and places their labels clear of boxes, other arrows
 * and other labels. Shared by Step 2, the read-only diagram and the report check.
 */
import { labelHeight, labelWidth, lineHitsRect, placeLabels } from '../../model/labelPlacement';
import type { Rect, Segment } from '../../model/labelPlacement';
import { groupLinks, labelLinesFor } from '../../model/linkGroups';
import type { LabelMode, LinkGroup } from '../../model/linkGroups';
import type { CastComponent, ControlLink } from '../../model/schema';
import { DEFAULT_SIZE, edgeEnds, facingSide, handlePoint, spreadSlots } from './handles';
import type { BoxRect, Slot } from './handles';

type Size = { width: number; height: number };

/** Each box's place and (measured) size on the canvas. */
export function boxRects(
  components: Pick<CastComponent, 'id' | 'position'>[],
  measured: Record<string, Size | undefined> = {},
): Map<string, BoxRect> {
  return new Map(
    components.map((c) => [
      c.id,
      { ...c.position, ...(measured[c.id] ?? DEFAULT_SIZE) } satisfies BoxRect,
    ]),
  );
}

export interface ArrowLayout extends ReturnType<typeof edgeEnds> {
  group: LinkGroup;
  /** One line per action on the arrow's label. */
  lines: string[];
  /** Where the label sits along the arrow (0 = start, 1 = end). */
  labelAt: number;
  /** Control point when the arrow curves around a box in its way. */
  bend?: Point;
}

type Point = { x: number; y: number };

const KIND_ORDER = { control: 0, feedback: 1, coordination: 2, disturbance: 3 } as const;

const toRect = (r: BoxRect, margin = 0): Rect => ({
  left: r.x - margin,
  top: r.y - margin,
  right: r.x + (r.width ?? DEFAULT_SIZE.width) + margin,
  bottom: r.y + (r.height ?? DEFAULT_SIZE.height) + margin,
});

/**
 * Arrows between the same two boxes on the same sides get different connection points,
 * so they run side by side instead of on top of each other.
 */
function slotsFor(groups: LinkGroup[], rects: Map<string, BoxRect>): Map<string, Slot> {
  const shared = new Map<string, LinkGroup[]>();
  for (const g of groups) {
    const side = facingSide(rects.get(g.sourceId), rects.get(g.targetId));
    // The same pair of sides, seen from either box.
    const [a, b] = [g.sourceId, g.targetId].sort();
    const axis = side === 't' || side === 'b' ? 'v' : 'h';
    const key = `${a}|${b}|${axis}`;
    shared.set(key, [...(shared.get(key) ?? []), g]);
  }
  const slots = new Map<string, Slot>();
  for (const list of shared.values()) {
    if (list.length < 2) continue;
    // Control before feedback, then the arrow leaving the upper/left box first.
    const first = (g: LinkGroup) => {
      const s = rects.get(g.sourceId)!;
      const t = rects.get(g.targetId)!;
      return s.y + s.x < t.y + t.x ? 0 : 1;
    };
    const sorted = [...list].sort(
      (p, q) => KIND_ORDER[p.kind] - KIND_ORDER[q.kind] || first(p) - first(q),
    );
    const spread = spreadSlots(sorted.length);
    sorted.forEach((g, i) => slots.set(g.id, spread[i % spread.length]!));
  }
  return slots;
}

/**
 * If the straight line from p to q crosses a box, a curve that bends around it:
 * the control point moves sideways in growing steps, alternating sides, until clear.
 */
export function bendAround(p: Point, q: Point, obstacles: Rect[]): Point | undefined {
  const line = { x1: p.x, y1: p.y, x2: q.x, y2: q.y };
  if (!obstacles.some((r) => lineHitsRect(line, r))) return undefined;
  const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  const n = { x: -(q.y - p.y) / len, y: (q.x - p.x) / len };
  const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  let best: Point | undefined;
  let bestHits = Infinity;
  for (const step of [60, 120, 180, 240, 320]) {
    for (const sign of [1, -1]) {
      // A quadratic curve reaches half way to its control point.
      const bend = { x: mid.x + n.x * step * 2 * sign, y: mid.y + n.y * step * 2 * sign };
      const hits = obstacles.filter((r) => lineHitsRect({ ...line, bend }, r)).length;
      if (hits === 0) return bend;
      if (hits < bestHits) {
        bestHits = hits;
        best = bend;
      }
    }
  }
  return best;
}

export function layoutArrows(
  components: CastComponent[],
  links: ControlLink[],
  measured: Record<string, Size | undefined> = {},
  labels: LabelMode = 'full',
): ArrowLayout[] {
  const rects = boxRects(components, measured);
  const groups = groupLinks(links).filter((g) => rects.has(g.sourceId) && rects.has(g.targetId));
  const slots = slotsFor(groups, rects);
  const ends = groups.map((g) =>
    edgeEnds(g.kind, rects.get(g.sourceId), rects.get(g.targetId), undefined, slots.get(g.id)),
  );
  const lines = groups.map((g) => labelLinesFor(g, labels));

  const segments: Segment[] = groups.map((g, i) => {
    const p = handlePoint(rects.get(g.sourceId)!, ends[i]!.sourceHandle);
    const q = handlePoint(rects.get(g.targetId)!, ends[i]!.targetHandle);
    const obstacles = [...rects.entries()]
      .filter(([id]) => id !== g.sourceId && id !== g.targetId)
      .map(([, r]) => toRect(r, 10));
    return {
      id: g.id,
      x1: p.x,
      y1: p.y,
      x2: q.x,
      y2: q.y,
      bend: bendAround(p, q, obstacles),
      // No label (labels switched off): nothing to place, so it takes no room.
      labelWidth: Math.max(0, ...lines[i]!.map(labelWidth)),
      labelHeight: lines[i]!.length > 0 ? labelHeight(lines[i]!.length) : 0,
    };
  });
  const spots = placeLabels(
    segments,
    [...rects.values()].map((r) => toRect(r)),
  );

  return groups.map((group, i) => ({
    ...ends[i]!,
    group,
    lines: lines[i]!,
    labelAt: spots[group.id] ?? 0.3,
    ...(segments[i]!.bend ? { bend: segments[i]!.bend } : {}),
  }));
}
