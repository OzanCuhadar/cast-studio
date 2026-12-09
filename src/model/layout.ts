/**
 * "Arrange": places the boxes of the control structure in levels, controllers above what
 * they control. Pure, unit-tested. The steps follow the usual layered-graph layout:
 *
 * 1. Levels: a box sits one level below every box that sends it a control action
 *    (feedback, coordination and disturbances don't set levels; the environment is never
 *    controlled, so arrows into it are ignored too).
 * 2. Order within a level: each box moves towards the average position of the boxes it is
 *    connected to (barycenter method, a few passes). This removes most crossing arrows.
 * 3. An environment box sits right beside the process it disturbs.
 * 4. Boxes without any arrow go in their own row at the bottom, so they don't make the
 *    diagram wide.
 * Boxes are spread wider when arrow labels are long, so labels don't cover each other.
 */
import { labelWidth } from './labelPlacement';
import type { CastComponent, ControlLink } from './schema';

export const LEVEL_GAP = 200;
export const BOX_GAP = 280;
const MAX_BOX_GAP = 520;
const PASSES = 6;
/** Room in a row for a long arrow that passes through it. */
const LANE_WIDTH = 150;

type Point = { x: number; y: number };

/** Horizontal distance between boxes: wide enough for the longest arrow label. */
export function boxGap(links: ControlLink[]): number {
  const widest = Math.max(0, ...links.map((l) => labelWidth(`${l.code} · ${l.label}`)));
  return Math.min(MAX_BOX_GAP, Math.max(BOX_GAP, widest + 110));
}

/** Arrows whose both ends exist and that don't point back at their own box. */
function validLinks(byId: Map<string, CastComponent>, links: ControlLink[]): ControlLink[] {
  return links.filter(
    (l) => byId.has(l.sourceId) && byId.has(l.targetId) && l.sourceId !== l.targetId,
  );
}

/**
 * Level of each box: 0 at the top, one below every box that sends it a control action
 * (longest path over control actions, loops broken first). Environment boxes stay at 0.
 */
export function hierarchyLevels(
  components: CastComponent[],
  links: ControlLink[],
): Map<string, number> {
  const byId = new Map(components.map((c) => [c.id, c]));
  const isEnv = (id: string) => byId.get(id)?.kind === 'environment';
  const control = withoutLoops(
    validLinks(byId, links).filter(
      (l) => l.kind === 'control' && !isEnv(l.sourceId) && !isEnv(l.targetId),
    ),
    byId,
  );
  const level = new Map(components.map((c) => [c.id, 0]));
  // Without loops, n rounds are always enough.
  for (let round = 0; round < components.length; round++) {
    let changed = false;
    for (const l of control) {
      const below = (level.get(l.sourceId) ?? 0) + 1;
      if (below > (level.get(l.targetId) ?? 0)) {
        level.set(l.targetId, below);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return level;
}

export function layoutByHierarchy(
  components: CastComponent[],
  links: ControlLink[],
): Record<string, Point> {
  const byId = new Map(components.map((c) => [c.id, c]));
  const valid = validLinks(byId, links);
  const isEnv = (id: string) => byId.get(id)?.kind === 'environment';

  // ---- 1. Levels ----
  const level = hierarchyLevels(components, links);

  // ---- Who goes where ----
  const connected = new Set(valid.flatMap((l) => [l.sourceId, l.targetId]));
  /** Environment box → the box it disturbs (the first one). */
  const besideOf = new Map<string, string>();
  for (const l of valid) {
    if (isEnv(l.sourceId) && !isEnv(l.targetId) && !besideOf.has(l.sourceId)) {
      besideOf.set(l.sourceId, l.targetId);
    }
  }
  const loose = components.filter(
    (c) => !connected.has(c.id) || (isEnv(c.id) && !besideOf.has(c.id)),
  );
  const main = components.filter((c) => !loose.includes(c) && !besideOf.has(c.id));

  // Rows of the main boxes, first in their current left-to-right order.
  const rows = new Map<number, string[]>();
  for (const c of [...main].sort((a, b) => a.position.x - b.position.x)) {
    const l = level.get(c.id) ?? 0;
    rows.set(l, [...(rows.get(l) ?? []), c.id]);
  }

  // ---- 2. Fewer crossings: barycenter passes ----
  // An arrow that skips levels gets a narrow "lane" in every row it passes (a dummy box,
  // as in the Sugiyama method), so boxes move aside and the arrow can run straight.
  const neighbours = new Map<string, string[]>();
  const connect = (a: string, b: string) => {
    neighbours.set(a, [...(neighbours.get(a) ?? []), b]);
    neighbours.set(b, [...(neighbours.get(b) ?? []), a]);
  };
  const inMain = new Set(main.map((c) => c.id));
  const lanes = new Set<string>();
  for (const l of valid) {
    let [a, b] = [l.sourceId, l.targetId];
    if (!inMain.has(a) || !inMain.has(b)) {
      connect(a, b);
      continue;
    }
    if (level.get(a)! > level.get(b)!) [a, b] = [b, a];
    const [top, bottom] = [level.get(a)!, level.get(b)!];
    if (bottom - top < 2) {
      connect(a, b);
      continue;
    }
    // One lane per pair of boxes, whichever way and however many arrows.
    let previous = a;
    for (let lv = top + 1; lv < bottom; lv++) {
      const lane = `~lane:${a}:${b}:${lv}`;
      if (!lanes.has(lane)) {
        lanes.add(lane);
        rows.set(lv, [...(rows.get(lv) ?? []), lane]);
      }
      connect(previous, lane);
      previous = lane;
    }
    connect(previous, b);
  }
  const x = new Map<string, number>();
  const place = () => {
    for (const row of rows.values()) row.forEach((id, i) => x.set(id, i - (row.length - 1) / 2));
  };
  place();
  const levels = [...rows.keys()].sort((a, b) => a - b);
  for (let pass = 0; pass < PASSES; pass++) {
    // Alternate top-down and bottom-up, as in the Sugiyama method.
    const order = pass % 2 === 0 ? levels : [...levels].reverse();
    for (const lv of order) {
      const row = rows.get(lv)!;
      const centre = (id: string) => {
        const ns = (neighbours.get(id) ?? []).filter((n) => x.has(n) && n !== id);
        return ns.length === 0 ? x.get(id)! : ns.reduce((s, n) => s + x.get(n)!, 0) / ns.length;
      };
      const wanted = new Map(row.map((id) => [id, centre(id)]));
      row.sort((a, b) => wanted.get(a)! - wanted.get(b)! || x.get(a)! - x.get(b)!);
      row.forEach((id, i) => x.set(id, i - (row.length - 1) / 2));
    }
  }

  // ---- 3. Environment boxes beside what they disturb ----
  for (const [env, target] of besideOf) {
    const lv = [...rows.entries()].find(([, row]) => row.includes(target))?.[0];
    if (lv === undefined) {
      loose.push(byId.get(env)!);
      continue;
    }
    const row = rows.get(lv)!;
    // On the outer side of the target, so the arrow doesn't cross the rest of the row.
    const i = row.indexOf(target);
    row.splice(i >= row.length / 2 ? i + 1 : i, 0, env);
  }

  // ---- 4. Loose boxes in their own row ----
  if (loose.length > 0) {
    const bottom = levels.length > 0 ? Math.max(...levels) + 1 : 0;
    rows.set(
      bottom,
      [...loose].sort((a, b) => a.position.x - b.position.x).map((c) => c.id),
    );
  }

  // ---- Positions, each row centred; lanes take less room than boxes ----
  const gap = boxGap(valid);
  const width = (id: string) => (lanes.has(id) ? LANE_WIDTH : gap);
  const positions: Record<string, Point> = {};
  const rowLevels = [...rows.keys()].sort((a, b) => a - b);
  rowLevels.forEach((lv, r) => {
    const row = rows.get(lv)!;
    const total = row.reduce((s, id) => s + width(id), 0);
    let left = -total / 2;
    for (const id of row) {
      // A box's x is its slot's centre minus half a slot, as before (rows stay centred).
      const centre = left + width(id) / 2;
      left += width(id);
      if (!lanes.has(id)) positions[id] = { x: centre - gap / 2, y: r * LEVEL_GAP };
    }
  });
  return positions;
}

/**
 * Control actions that go in a circle (A controls B and B controls A) have no "top".
 * A depth-first walk from the top-most boxes drops every arrow that leads back to a box
 * still on the walk (a "back edge"), so the box that is higher on screen stays on top.
 */
function withoutLoops(links: ControlLink[], byId: Map<string, CastComponent>): ControlLink[] {
  const pos = (id: string) => byId.get(id)?.position ?? { x: 0, y: 0 };
  const byPosition = (a: string, b: string) => pos(a).y - pos(b).y || pos(a).x - pos(b).x;
  const out = new Map<string, ControlLink[]>();
  const incoming = new Set<string>();
  for (const l of links) {
    out.set(l.sourceId, [...(out.get(l.sourceId) ?? []), l]);
    incoming.add(l.targetId);
  }
  const ids = [...new Set(links.flatMap((l) => [l.sourceId, l.targetId]))];
  // Roots first (nothing controls them), then the rest, both top to bottom.
  const starts = [
    ...ids.filter((id) => !incoming.has(id)).sort(byPosition),
    ...ids.filter((id) => incoming.has(id)).sort(byPosition),
  ];
  const state = new Map<string, 'open' | 'done'>();
  const back = new Set<ControlLink>();
  const visit = (id: string) => {
    state.set(id, 'open');
    const next = [...(out.get(id) ?? [])].sort((a, b) => byPosition(a.targetId, b.targetId));
    for (const l of next) {
      const s = state.get(l.targetId);
      if (s === 'open') back.add(l);
      else if (s === undefined) visit(l.targetId);
    }
    state.set(id, 'done');
  };
  for (const id of starts) if (!state.has(id)) visit(id);
  return links.filter((l) => !back.has(l));
}

/** How many pairs of arrows cross, drawn as straight lines between box centres. For tests. */
export function countCrossings(positions: Record<string, Point>, links: ControlLink[]): number {
  const segs = links
    .filter((l) => positions[l.sourceId] && positions[l.targetId])
    .map((l) => [positions[l.sourceId]!, positions[l.targetId]!] as const);
  const cross = (p: Point, q: Point, r: Point) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  let n = 0;
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const [a, b] = segs[i]!;
      const [c, d] = segs[j]!;
      const shared = [a, b].some((p) => [c, d].some((q) => q.x === p.x && q.y === p.y));
      if (shared) continue;
      const d1 = cross(c, d, a);
      const d2 = cross(c, d, b);
      const d3 = cross(a, b, c);
      const d4 = cross(a, b, d);
      if (d1 * d2 < 0 && d3 * d4 < 0) n++;
    }
  }
  return n;
}
