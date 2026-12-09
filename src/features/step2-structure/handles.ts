import { MarkerType } from '@xyflow/react';
import type { EdgeMarker } from '@xyflow/react';
import type { LinkKind } from '../../model/schema';

/**
 * Connection points on a diagram box, named by side and position along it:
 * t35 = top edge at 35 %, r50 = right edge in the middle, and so on.
 * An arrow leaves from the side of its box that faces the other box. Control actions use
 * the 35 % points and feedback the 65 % points, so a control action and its feedback
 * between the same boxes never overlap; coordination and disturbances use the middle.
 * When more arrows share the same sides of two boxes, the diagram spreads them over the
 * 20/35/50/65/80 % points (see `spreadSlots`), so two-way arrows run side by side.
 */
export const SIDES = ['t', 'b', 'l', 'r'] as const;
export const SLOTS = ['20', '35', '50', '65', '80'] as const;
export type Side = (typeof SIDES)[number];
export type Slot = (typeof SLOTS)[number];

/** The points that are shown as dots to drag from; the others are only arrow anchors. */
export const VISIBLE_HANDLES = new Set(['t35', 't65', 'b35', 'b65', 'l50', 'r50']);

/** How each kind of arrow looks. */
export const LINK_STYLE: Record<
  LinkKind,
  { color: string; dash?: string; name: string; twoWay?: boolean; hint: string }
> = {
  control: {
    color: 'var(--color-arrow-control)',
    name: 'Control action',
    hint: 'usually goes down',
  },
  feedback: {
    color: 'var(--color-arrow-feedback)',
    dash: '6 4',
    name: 'Feedback',
    hint: 'usually goes up',
  },
  coordination: {
    color: 'var(--color-arrow-coordination)',
    dash: '2 5',
    name: 'Coordination',
    twoWay: true,
    hint: 'between peers, both ways',
  },
  disturbance: {
    color: 'var(--color-arrow-disturbance)',
    dash: '10 4 2 4',
    name: 'Disturbance',
    hint: 'from the environment into a process',
  },
};

/** A box on the canvas. Width and height are filled in when React Flow has measured it. */
export interface BoxRect {
  x: number;
  y: number;
  width?: number;
  height?: number;
}

/** Before React Flow has measured a box. */
export const DEFAULT_SIZE = { width: 176, height: 72 };

const size = (r: BoxRect) => ({
  w: r.width ?? DEFAULT_SIZE.width,
  h: r.height ?? DEFAULT_SIZE.height,
});

const SLOT_OF: Record<LinkKind, Slot> = {
  control: '35',
  feedback: '65',
  coordination: '50',
  disturbance: '50',
};

const OPPOSITE: Record<Side, Side> = { t: 'b', b: 't', l: 'r', r: 'l' };

/**
 * The side of the source box that faces the target box. Mostly vertical neighbours
 * connect bottom to top (in either direction), mostly horizontal ones side to side.
 */
export function facingSide(source?: BoxRect, target?: BoxRect): Side {
  if (!source || !target) return 'b';
  const a = size(source);
  const b = size(target);
  const dx = target.x + b.w / 2 - (source.x + a.w / 2);
  const dy = target.y + b.h / 2 - (source.y + a.h / 2);
  // Boxes are wider than tall, so a little vertical distance already counts as "below".
  if (Math.abs(dy) * 2.2 >= Math.abs(dx)) return dy >= 0 ? 'b' : 't';
  return dx >= 0 ? 'r' : 'l';
}

/** Which connection points an arrow uses: the facing sides, at its kind's point or `slot`. */
export function edgeHandles(
  kind: LinkKind,
  source?: BoxRect,
  target?: BoxRect,
  slot: Slot = SLOT_OF[kind],
): { sourceHandle: string; targetHandle: string } {
  const side = facingSide(source, target);
  return { sourceHandle: `${side}${slot}`, targetHandle: `${OPPOSITE[side]}${slot}` };
}

/** Points for n arrows that share the same two sides, spread evenly along them. */
export function spreadSlots(n: number): Slot[] {
  if (n === 2) return ['35', '65'];
  if (n === 3) return ['20', '50', '80'];
  if (n === 4) return ['20', '35', '65', '80'];
  return [...SLOTS];
}

/** Where a connection point is on the canvas. */
export function handlePoint(box: BoxRect, handle: string): { x: number; y: number } {
  const { w, h } = size(box);
  const side = handle[0] as Side;
  const at = Number(handle.slice(1)) / 100;
  switch (side) {
    case 't':
      return { x: box.x + at * w, y: box.y };
    case 'b':
      return { x: box.x + at * w, y: box.y + h };
    case 'l':
      return { x: box.x, y: box.y + at * h };
    default:
      return { x: box.x + w, y: box.y + at * h };
  }
}

/** Handles and arrow heads of one arrow; coordination gets a head at both ends. */
export function edgeEnds(
  kind: LinkKind,
  source?: BoxRect,
  target?: BoxRect,
  color = LINK_STYLE[kind].color,
  slot?: Slot,
): {
  sourceHandle: string;
  targetHandle: string;
  markerEnd: EdgeMarker;
  markerStart?: EdgeMarker;
} {
  const head: EdgeMarker = { type: MarkerType.ArrowClosed, color };
  return {
    ...edgeHandles(kind, source, target, slot),
    markerEnd: head,
    ...(LINK_STYLE[kind].twoWay ? { markerStart: head } : {}),
  };
}

/** Arrows proposed by the report check that are not in the analysis yet. */
export const MISSING_COLOR = 'var(--color-missing)';

/** The glow around focused arrows (matches --color-focus). */
export const GLOW_COLOR = 'var(--color-focus)';

/** Arrows that were inadequate or missing at the time of the accident. */
export const BROKEN_COLOR = 'var(--color-broken)';
/** Amber glow of the accident path, so it differs from the violet focus glow. */
export const ACCIDENT_COLOR = 'var(--color-amber)';
