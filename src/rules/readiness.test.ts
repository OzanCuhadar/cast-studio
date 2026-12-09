import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { createEmptyProject } from '../model/operations';
import { readiness } from './readiness';

describe('readiness', () => {
  it('is 0 % for an empty analysis', () => {
    expect(readiness(createEmptyProject('Empty')).percent).toBe(0);
  });

  it('is high but not complete for the water tank example', () => {
    const r = readiness(createWaterTankExample());
    expect(r.percent).toBeGreaterThan(50);
    expect(r.percent).toBeLessThan(100);
    // H-2 has no constraint yet.
    expect(r.checks.find((c) => c.label === 'Every hazard has a safety constraint')?.ok).toBe(
      false,
    );
  });

  it('drops when the recommendations are removed', () => {
    const project = createWaterTankExample();
    const without = { ...project, recommendations: [] };
    expect(readiness(without).percent).toBeLessThan(readiness(project).percent);
  });

  it('counts the checklist per step', () => {
    const { byStep } = readiness(createWaterTankExample());
    expect(byStep.map((s) => s.step)).toEqual([1, 2, 3, 4, 5]);
    expect(byStep.every((s) => s.done <= s.total)).toBe(true);
  });
});
