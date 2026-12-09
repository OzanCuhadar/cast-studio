/**
 * Undo / redo history for the project. Pure functions, unit-tested.
 * Changes to the same field in quick succession (typing, dragging a box) count as one step.
 */
import type { Project } from '../model/schema';

export const MAX_HISTORY = 50;
/** Changes with the same group key closer together than this become one undo step. */
export const GROUP_MS = 600;

export interface History {
  past: Project[];
  future: Project[];
  lastKey?: string;
  lastAt: number;
}

export const emptyHistory = (): History => ({ past: [], future: [], lastAt: 0 });

/** Remembers `before` as an undo step, unless this change continues the previous one. */
export function record(h: History, before: Project, key: string | undefined, now: number): History {
  const continues = key !== undefined && key === h.lastKey && now - h.lastAt < GROUP_MS;
  return {
    past: continues ? h.past : [...h.past, before].slice(-MAX_HISTORY),
    future: [],
    lastKey: key,
    lastAt: now,
  };
}

export function undo(h: History, current: Project): { history: History; project: Project } | null {
  const previous = h.past.at(-1);
  if (!previous) return null;
  return {
    project: previous,
    history: { past: h.past.slice(0, -1), future: [current, ...h.future], lastAt: 0 },
  };
}

export function redo(h: History, current: Project): { history: History; project: Project } | null {
  const next = h.future[0];
  if (!next) return null;
  return {
    project: next,
    history: { past: [...h.past, current], future: h.future.slice(1), lastAt: 0 },
  };
}
