import { describe, expect, it } from 'vitest';
import {
  addMarks,
  eraseHighlights,
  highlightMap,
  markMap,
  setHighlights,
  sharedHighlight,
} from './highlights';
import { createEmptyProject } from './operations';
import { ProjectSchema } from './schema';

describe('highlighter pen', () => {
  it('highlights several sentences at once', () => {
    const p = setHighlights(createEmptyProject('T'), 'r1', ['1.1', '1.2'], 'high');
    expect([...highlightMap(p, 'r1')]).toEqual([
      ['1.1', 'high'],
      ['1.2', 'high'],
    ]);
  });

  it('changes the level instead of adding a second highlight', () => {
    let p = setHighlights(createEmptyProject('T'), 'r1', ['1.1'], 'high');
    p = setHighlights(p, 'r1', ['1.1'], 'low');
    expect(p.highlights).toEqual([{ reportId: 'r1', passageId: '1.1', level: 'low' }]);
  });

  it('erases with null, only in the given report', () => {
    let p = setHighlights(createEmptyProject('T'), 'r1', ['1.1', '1.2'], 'medium');
    p = setHighlights(p, 'r2', ['1.1'], 'high');
    p = setHighlights(p, 'r1', ['1.1'], null);
    expect(highlightMap(p, 'r1').has('1.1')).toBe(false);
    expect(highlightMap(p, 'r1').get('1.2')).toBe('medium');
    expect(highlightMap(p, 'r2').get('1.1')).toBe('high');
  });

  it('tells the level the sentences share', () => {
    let p = setHighlights(createEmptyProject('T'), 'r1', ['1.1', '1.2'], 'medium');
    expect(sharedHighlight(p, 'r1', ['1.1', '1.2'])).toBe('medium');
    p = setHighlights(p, 'r1', ['1.2'], 'high');
    expect(sharedHighlight(p, 'r1', ['1.1', '1.2'])).toBeUndefined();
  });

  it('opens files saved before highlights existed', () => {
    const { highlights, ...old } = createEmptyProject('T');
    void highlights;
    const parsed = ProjectSchema.parse(JSON.parse(JSON.stringify(old)));
    expect(parsed.highlights).toEqual([]);
  });
});

describe('marker', () => {
  const piece = (passageId: string, start: number, end: number) => ({ passageId, start, end });

  it('colours only the marked letters and keeps the sentence colour', () => {
    let p = setHighlights(createEmptyProject('T'), 'r1', ['1.1'], 'low');
    p = addMarks(p, 'r1', [{ ...piece('1.1', 3, 9), quote: 'the car' }], 'high');
    expect(highlightMap(p, 'r1').get('1.1')).toBe('low');
    expect(markMap(p, 'r1').get('1.1')).toEqual([{ start: 3, end: 9, level: 'high' }]);
    expect(p.highlights.find((h) => h.start === 3)?.quote).toBe('the car');
  });

  it('replaces marks it overlaps, keeps the others', () => {
    let p = addMarks(
      createEmptyProject('T'),
      'r1',
      [piece('1.1', 0, 5), piece('1.1', 20, 30)],
      'low',
    );
    p = addMarks(p, 'r1', [piece('1.1', 3, 8)], 'high');
    expect(markMap(p, 'r1').get('1.1')).toEqual([
      { start: 20, end: 30, level: 'low' },
      { start: 3, end: 8, level: 'high' },
    ]);
  });

  it('ignores empty pieces', () => {
    const p = addMarks(createEmptyProject('T'), 'r1', [piece('1.1', 4, 4)], 'high');
    expect(p.highlights).toEqual([]);
  });

  it('erases the marks a drag touches, or everything on a clicked sentence', () => {
    let p = setHighlights(createEmptyProject('T'), 'r1', ['1.1'], 'medium');
    p = addMarks(p, 'r1', [piece('1.1', 0, 5), piece('1.1', 10, 15), piece('1.2', 0, 5)], 'high');
    const dragged = eraseHighlights(p, 'r1', ['1.1'], [piece('1.1', 12, 13)]);
    expect(markMap(dragged, 'r1').get('1.1')).toEqual([{ start: 0, end: 5, level: 'high' }]);
    expect(highlightMap(dragged, 'r1').get('1.1')).toBe('medium');
    const clicked = eraseHighlights(p, 'r1', ['1.1']);
    expect(markMap(clicked, 'r1').has('1.1')).toBe(false);
    expect(highlightMap(clicked, 'r1').has('1.1')).toBe(false);
    expect(markMap(clicked, 'r1').get('1.2')).toHaveLength(1);
  });

  it('opens saved marks', () => {
    const p = addMarks(createEmptyProject('T'), 'r1', [piece('1.1', 1, 4)], 'low');
    expect(ProjectSchema.parse(JSON.parse(JSON.stringify(p))).highlights).toEqual(p.highlights);
  });
});
