import { describe, expect, it } from 'vitest';
import { highlightMap, setHighlights, sharedHighlight } from './highlights';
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
