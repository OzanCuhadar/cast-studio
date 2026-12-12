import { describe, expect, it } from 'vitest';
import type { Gap } from './completeness';
import { groupGaps } from './groupGaps';

const gap = (rule: string, n: number): Gap => ({
  key: `${rule}:${n}`,
  rule,
  step: 3,
  severity: 'check',
  message: `${rule} ${n}`,
});

describe('groupGaps', () => {
  const gaps = [gap('a', 1), gap('b', 1), gap('b', 2), gap('b', 3), gap('b', 4), gap('a', 2)];

  it('folds a rule with more than 3 gaps behind its first gap', () => {
    expect(groupGaps(gaps, new Set()).map((r) => [r.gap.key, r.more])).toEqual([
      ['a:1', 0],
      ['b:1', 3],
      ['a:2', 0],
    ]);
  });

  it('shows all of them once expanded', () => {
    expect(groupGaps(gaps, new Set(['b']))).toHaveLength(6);
  });
});
