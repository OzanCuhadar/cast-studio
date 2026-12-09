import { describe, expect, it } from 'vitest';
import { beliefText, nextFindingText } from './findingText';

describe('beliefText', () => {
  it('joins what was believed and what was actually true', () => {
    expect(beliefText('the level was 62 %', 'the tank was almost full.')).toBe(
      'Believed the level was 62 %, but actually the tank was almost full.',
    );
    expect(beliefText('the value was live', '')).toBe('Believed the value was live.');
    expect(beliefText('', '')).toBe('');
  });
});

describe('nextFindingText', () => {
  it('fills in the text while the engineer has not written their own', () => {
    const empty = { text: '', believed: '', actually: '' };
    const first = nextFindingText(empty, { believed: 'A', actually: '' });
    expect(first).toBe('Believed A.');
    expect(
      nextFindingText(
        { text: first, believed: 'A', actually: '' },
        { believed: 'A', actually: 'B' },
      ),
    ).toBe('Believed A, but actually B.');
  });

  it('keeps text the engineer wrote themselves', () => {
    const own = { text: 'The operator trusted the display.', believed: '', actually: '' };
    expect(nextFindingText(own, { believed: 'A', actually: 'B' })).toBe(own.text);
  });
});
