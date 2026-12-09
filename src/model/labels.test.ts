import { describe, expect, it } from 'vitest';
import { categoriesFor } from './labels';

describe('categoriesFor', () => {
  it('gives equipment physical failures instead of process model flaws', () => {
    expect(categoriesFor('process')).toContain('physicalFailure');
    expect(categoriesFor('process')).not.toContain('processModelFlaw');
  });
  it('gives controllers and people process model flaws', () => {
    expect(categoriesFor('human')).toContain('processModelFlaw');
    expect(categoriesFor('controller')).not.toContain('physicalFailure');
  });
  it('still shows a category an older file already uses', () => {
    expect(categoriesFor('process', ['processModelFlaw'])).toContain('processModelFlaw');
  });
});
