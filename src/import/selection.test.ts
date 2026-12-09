import { describe, expect, it } from 'vitest';
import { selectionQuote, uniqueInOrder, QUOTE_MAX } from './selection';

describe('uniqueInOrder', () => {
  it('keeps the first appearance of each id', () => {
    expect(uniqueInOrder(['2.1', '2.1', '2.2', '2.1', '2.3'])).toEqual(['2.1', '2.2', '2.3']);
  });
});

describe('selectionQuote', () => {
  const sentence = 'The vehicle operator was looking down at a phone before the crash.';

  it('keeps the selected words when they are part of the sentence', () => {
    expect(selectionQuote('vehicle  operator', [sentence])).toBe('vehicle operator');
  });

  it('keeps no quote when the whole sentence is selected', () => {
    expect(selectionQuote(sentence, [sentence])).toBeUndefined();
    expect(selectionQuote(` ${sentence.slice(1)} `, [sentence])).toBeUndefined();
  });

  it('keeps no quote for a single character', () => {
    expect(selectionQuote('a', [sentence])).toBeUndefined();
  });

  it('shortens very long selections', () => {
    const long = 'word '.repeat(200);
    const quote = selectionQuote(long, [long + long]);
    expect(quote!.length).toBeLessThanOrEqual(QUOTE_MAX);
  });
});
