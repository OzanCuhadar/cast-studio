import { describe, expect, it } from 'vitest';
import { plural, STEP_NAMES } from './labels';
import { buildMarkdownReport } from '../export/markdownReport';
import { createWaterTankExample } from '../examples/waterTank';

describe('step names and plurals', () => {
  it('uses the CAST Handbook names in the exports', () => {
    const md = buildMarkdownReport(createWaterTankExample());
    for (const step of [1, 2, 3, 4, 5] as const)
      expect(md).toContain(`## ${step} ${STEP_NAMES[step].full}`);
  });

  it('writes real plurals', () => {
    expect(plural(1, 'gap')).toBe('1 gap');
    expect(plural(3, 'gap')).toBe('3 gaps');
    expect(plural(0, 'finding')).toBe('0 findings');
    expect(plural(2, 'analysis', 'analyses')).toBe('2 analyses');
  });
});
