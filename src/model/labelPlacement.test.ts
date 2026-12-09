import { describe, expect, it } from 'vitest';
import { placeLabels, segmentHitsRect } from './labelPlacement';

describe('segmentHitsRect', () => {
  const rect = { left: 0, top: 0, right: 10, bottom: 10 };
  it('finds a segment crossing the box', () => {
    expect(segmentHitsRect({ x1: -5, y1: 5, x2: 15, y2: 5 }, rect)).toBe(true);
  });
  it('ignores a segment beside the box', () => {
    expect(segmentHitsRect({ x1: 20, y1: -5, x2: 20, y2: 15 }, rect)).toBe(false);
  });
});

describe('placeLabels', () => {
  it('keeps the default spot when nothing is in the way', () => {
    const spots = placeLabels([{ id: 'a', x1: 0, y1: 0, x2: 0, y2: 200, labelWidth: 80 }]);
    expect(spots.a).toBe(0.3);
  });

  it('moves a label off a vertical arrow that runs right next to it', () => {
    // A horizontal arrow whose default label spot (x = 60) sits on a vertical arrow at x = 60.
    const spots = placeLabels([
      { id: 'v', x1: 60, y1: -100, x2: 60, y2: 100, labelWidth: 40 },
      { id: 'h', x1: 0, y1: 0, x2: 200, y2: 0, labelWidth: 60 },
    ]);
    expect(spots.h).not.toBe(0.3);
  });

  it('does not stack two labels on top of each other', () => {
    const same = { x1: 0, y1: 0, x2: 0, y2: 200, labelWidth: 80 };
    const spots = placeLabels([
      { id: 'a', ...same },
      { id: 'b', ...same },
    ]);
    expect(spots.a).not.toBe(spots.b);
  });

  it('keeps a label off a box the arrow passes next to', () => {
    // The default spot (y = 60) would sit on a box spanning y 40..80.
    const spots = placeLabels(
      [{ id: 'a', x1: 0, y1: 0, x2: 0, y2: 200, labelWidth: 60 }],
      [{ left: -100, right: 100, top: 40, bottom: 80 }],
    );
    expect(spots.a).not.toBe(0.3);
  });
});
