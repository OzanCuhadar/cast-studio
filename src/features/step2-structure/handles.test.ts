import { describe, expect, it } from 'vitest';
import { edgeHandles, handlePoint } from './handles';

const box = (x: number, y: number) => ({ x, y, width: 180, height: 80 });

describe('edgeHandles', () => {
  it('goes from the bottom to the top when the target is below', () => {
    expect(edgeHandles('control', box(0, 0), box(0, 300))).toEqual({
      sourceHandle: 'b35',
      targetHandle: 't35',
    });
  });

  it('goes from the top to the bottom when the target is above (no arrow through a box)', () => {
    expect(edgeHandles('feedback', box(0, 300), box(0, 0))).toEqual({
      sourceHandle: 't65',
      targetHandle: 'b65',
    });
  });

  it('goes side to side when the boxes are next to each other', () => {
    expect(edgeHandles('control', box(0, 0), box(400, 40))).toEqual({
      sourceHandle: 'r35',
      targetHandle: 'l35',
    });
    expect(edgeHandles('disturbance', box(400, 0), box(0, 0))).toEqual({
      sourceHandle: 'l50',
      targetHandle: 'r50',
    });
  });

  it('treats a box well below but a bit to the side as below', () => {
    // Picture 4 → 5: C-6 almost straight under C-3 must not use the sides.
    expect(edgeHandles('disturbance', box(0, 0), box(-5, 280)).sourceHandle).toBe('b50');
  });

  it('keeps a control action and its feedback on different points', () => {
    const down = edgeHandles('control', box(0, 0), box(0, 300));
    const up = edgeHandles('feedback', box(0, 300), box(0, 0));
    expect(down.sourceHandle).not.toBe(up.targetHandle);
  });
});

describe('handlePoint', () => {
  it('finds the point on the box edge', () => {
    expect(handlePoint(box(0, 0), 'b50')).toEqual({ x: 90, y: 80 });
    expect(handlePoint(box(0, 0), 'r50')).toEqual({ x: 180, y: 40 });
  });
});
