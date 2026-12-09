import { describe, expect, it } from 'vitest';
import { cleanPages } from './cleanPages';

const page = (n: number, body: string) => `Agency Accident Report\n\n${n}\n${body}`;

describe('cleanPages', () => {
  it('removes running headers and page numbers', () => {
    const pages = ['one', 'two', 'three', 'four'].map((w, i) => page(i + 1, `Text of page ${w}.`));
    expect(cleanPages(pages).map((p) => p.trim())).toEqual([
      'Text of page one.',
      'Text of page two.',
      'Text of page three.',
      'Text of page four.',
    ]);
  });

  it('removes table-of-contents entries, also ones over two lines', () => {
    const [clean] = cleanPages([
      'Summary\n\nFigure 1. Aerial view of the crash\nlocation ........ 2\n\nThe text starts here.',
    ]);
    expect(clean).toBe('Summary\n\nThe text starts here.');
  });

  it('empties a whole contents page', () => {
    const toc = ['Contents', ...[1, 2, 3, 4, 5].map((n) => `${n} Part ${n} ........ ${n}`)];
    expect(cleanPages([toc.join('\n\n')])).toEqual(['']);
  });

  it('keeps numbers that are part of the text', () => {
    const [clean] = cleanPages(['The SUV hit the pedestrian at\n39\nmph.']);
    expect(clean).toBe('The SUV hit the pedestrian at\n39\nmph.');
  });
});
