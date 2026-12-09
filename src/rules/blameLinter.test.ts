import { describe, expect, it } from 'vitest';
import { lintBlame } from './blameLinter';

describe('lintBlame', () => {
  it('flags "failed to" and suggests neutral wording', () => {
    const [match] = lintBlame('The crew failed to check all IFF modes.');
    expect(match?.phrase).toBe('failed to');
    expect(match?.suggestion).toBe('did not');
    expect(match?.start).toBe(9);
  });

  it('flags hindsight and human error, in text order', () => {
    const phrases = lintBlame('This was human error; the operator should have stopped.').map(
      (m) => m.phrase,
    );
    expect(phrases).toEqual(['human error', 'should have']);
  });

  it('is not case sensitive', () => {
    expect(lintBlame('Pilot Error caused it')).toHaveLength(1);
  });

  it('accepts neutral, factual text', () => {
    expect(lintBlame('The display showed the last reading but did not mark it as old.')).toEqual(
      [],
    );
  });

  it('does not flag words that only contain a blame word', () => {
    expect(lintBlame('The mistaken-identity check')).toEqual([]);
  });
});

describe('lintBlame: more blame words', () => {
  it.each([
    'The crew was complacent.',
    'He did not follow the procedure.',
    'A clear violation of the rules.',
    'Lack of situational awareness.',
    'Poor judgement by the driver.',
    'A reckless decision.',
  ])('flags "%s"', (text) => {
    expect(lintBlame(text)).toHaveLength(1);
  });
});

describe('lintBlame: root cause, hindsight and weak fixes', () => {
  const kinds = (text: string, weakFixes = false) =>
    lintBlame(text, { weakFixes }).map((m) => [m.phrase.toLowerCase(), m.kind]);

  it('flags single-cause wording as root-cause seduction', () => {
    expect(kinds('The root cause was the sensor.')).toEqual([['the root cause', 'rootCause']]);
    expect(kinds('Probable cause: pilot workload.')).toEqual([['probable cause', 'rootCause']]);
    expect(kinds('The direct cause was operator inattention.')).toEqual([
      ['the direct cause', 'rootCause'],
      ['inattention', 'blame'],
    ]);
    expect(kinds('The accident was caused by the operator.')).toEqual([
      ['was caused by the operator', 'rootCause'],
    ]);
  });

  it('flags hindsight words, but not every use of "clearly"', () => {
    expect(kinds('It was clear that the level was too high.')).toEqual([
      ['it was clear that', 'hindsight'],
    ]);
    expect(kinds('The alarm was obviously wrong.')).toEqual([['obviously', 'hindsight']]);
    expect(kinds('The display was clearly visible.')).toEqual([]);
  });

  it('checks weak fixes only when asked', () => {
    const text = 'The report recommends retraining the operator.';
    expect(kinds(text)).toEqual([]);
    expect(kinds(text, true)).toEqual([['retraining', 'weakFix']]);
    expect(kinds('Remind operators to be more careful.', true)).toEqual([
      ['remind operators', 'weakFix'],
      ['be more careful', 'weakFix'],
    ]);
  });
});

describe('wording that is a fact, not blame or hindsight', () => {
  const kinds = (text: string) => lintBlame(text).map((m) => [m.phrase.toLowerCase(), m.kind]);

  it('does not flag records, tests or neutral "could have"', () => {
    expect(kinds('Her record shows two traffic violations.')).toEqual([]);
    expect(kinds('Random, probable cause, and postcrash drug testing.')).toEqual([]);
    expect(kinds('No defect that could have affected the vehicle was found.')).toEqual([]);
  });

  it('still flags the single cause and hindsight', () => {
    expect(kinds('The board determines that the probable cause of the crash was X.')).toEqual([
      ['the probable cause', 'rootCause'],
    ]);
    expect(kinds('The operator could have braked.')).toEqual([['could have braked', 'hindsight']]);
    expect(kinds('She violated the policy.')).toEqual([['violated', 'blame']]);
  });
});
