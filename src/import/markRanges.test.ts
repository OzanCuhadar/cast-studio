import { describe, expect, it } from 'vitest';
import {
  charAfterLetter,
  charOfLetter,
  letterCount,
  pieceFromParts,
  splitByMarks,
} from './markRanges';

describe('marker positions in letters', () => {
  it('counts only letters and digits', () => {
    expect(letterCount('At 9:58 p.m., the car')).toBe(13);
  });

  it('finds where a letter starts and where n letters end', () => {
    const text = 'The SUV, a Volvo';
    expect(charOfLetter(text, 3)).toBe(4); // S
    expect(charAfterLetter(text, 6)).toBe(7); // after "SUV"
    expect(charOfLetter(text, 99)).toBe(text.length);
    expect(charAfterLetter(text, 0)).toBe(0);
  });

  it('turns a selection over several pieces of a sentence into letters', () => {
    // A PDF sentence split over two lines, with a hyphen and extra spaces.
    const texts = ['The vehicle ope-', 'rator was  looking down.'];
    const piece = pieceFromParts('1.1', texts, [
      { index: 0, from: 4, to: 16 },
      { index: 1, from: 0, to: 5 },
    ]);
    // "vehicle" starts after 3 letters; "operator" ends after 3 + 7 + 8 letters.
    expect(piece).toEqual({ passageId: '1.1', start: 3, end: 18, quote: 'vehicle ope- rator' });
  });

  it('finds the same words in the stored sentence text', () => {
    const stored = 'The vehicle operator was looking down.';
    const parts = splitByMarks(stored, [{ start: 3, end: 18, level: 'high' }]);
    expect(parts).toEqual([
      { text: 'The ' },
      { text: 'vehicle operator', level: 'high' },
      { text: ' was looking down.' },
    ]);
  });

  it('returns nothing when no letter is selected', () => {
    expect(pieceFromParts('1.1', ['a, b'], [{ index: 0, from: 1, to: 3 }])).toBeNull();
  });
});
