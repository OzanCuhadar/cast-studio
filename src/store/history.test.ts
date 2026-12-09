import { describe, expect, it } from 'vitest';
import { createEmptyProject } from '../model/operations';
import { GROUP_MS, MAX_HISTORY, emptyHistory, record, redo, undo } from './history';

const p = (name: string) => ({ ...createEmptyProject(name), id: 'same' });

describe('undo / redo history', () => {
  it('undoes and redoes a change', () => {
    const a = p('A');
    const b = p('B');
    const h = record(emptyHistory(), a, undefined, 1000);
    const back = undo(h, b)!;
    expect(back.project.name).toBe('A');
    const forward = redo(back.history, back.project)!;
    expect(forward.project.name).toBe('B');
  });

  it('counts quick changes to the same field as one step', () => {
    let h = emptyHistory();
    h = record(h, p('A'), 'name', 1000);
    h = record(h, p('AB'), 'name', 1000 + GROUP_MS / 2);
    expect(h.past).toHaveLength(1);
    h = record(h, p('ABC'), 'name', 1000 + GROUP_MS * 3);
    expect(h.past).toHaveLength(2);
  });

  it('a new change clears redo', () => {
    let h = record(emptyHistory(), p('A'), undefined, 0);
    const back = undo(h, p('B'))!;
    h = record(back.history, back.project, undefined, 5000);
    expect(h.future).toHaveLength(0);
  });

  it(`keeps at most ${MAX_HISTORY} steps and does nothing when empty`, () => {
    let h = emptyHistory();
    for (let i = 0; i < MAX_HISTORY + 10; i++) h = record(h, p(String(i)), undefined, i * 10000);
    expect(h.past).toHaveLength(MAX_HISTORY);
    expect(undo(emptyHistory(), p('x'))).toBeNull();
    expect(redo(emptyHistory(), p('x'))).toBeNull();
  });
});
