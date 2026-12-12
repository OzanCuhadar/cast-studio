import { describe, expect, it } from 'vitest';
import { categoriesFor } from '../model/labels';
import type { ComponentKind } from '../model/schema';
import { handbookQuestions, questionAbout } from './handbookQuestions';

describe('handbookQuestions', () => {
  const kinds: ComponentKind[] = ['human', 'controller', 'organization', 'process'];

  it.each(kinds)('%s gets questions whose category the box can have', (kind) => {
    const qs = handbookQuestions(kind);
    expect(qs.length).toBeGreaterThanOrEqual(3);
    const allowed = new Set(categoriesFor(kind));
    expect(qs.every((q) => allowed.has(q.category))).toBe(true);
  });

  it('asks equipment about failures, not beliefs, and leaves the environment out', () => {
    expect(handbookQuestions('process').some((q) => q.category === 'processModelFlaw')).toBe(false);
    expect(handbookQuestions('environment')).toEqual([]);
  });

  it('names the box in the stored question', () => {
    const q = handbookQuestions('human')[0]!;
    expect(questionAbout('Operator', q)).toBe(`Operator: ${q.text}`);
  });
});
