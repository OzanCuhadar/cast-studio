import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { constraintFromRecommendation } from './applyToDesign';

describe('constraintFromRecommendation', () => {
  it('takes the hazards of the findings behind the systemic factor it fixes', () => {
    const project = createWaterTankExample();
    const r1 = project.recommendations[0]!;
    const h1 = project.hazards.find((h) => h.code === 'H-1')!;
    expect(constraintFromRecommendation(project, r1.id)).toEqual({
      text: 'The system must ensure: show a warning when new level data stops arriving.',
      hazardIds: [h1.id],
    });
  });

  it('joins the hazards of findings fixed directly, without repeats', () => {
    const project = createWaterTankExample();
    const r1 = project.recommendations[0]!;
    const h2 = project.hazards.find((h) => h.code === 'H-2')!;
    const f4 = project.findings.find((f) => f.code === 'F-4')!;
    f4.hazardIds = [h2.id];
    r1.addressesIds = [...r1.addressesIds, f4.id];
    expect(constraintFromRecommendation(project, r1.id)!.hazardIds).toHaveLength(2);
  });

  it('keeps text that already reads as a rule', () => {
    const project = createWaterTankExample();
    const r1 = project.recommendations[0]!;
    r1.text = 'The controller must warn when data stops.';
    expect(constraintFromRecommendation(project, r1.id)!.text).toBe(r1.text);
  });

  it('returns null for an unknown recommendation', () => {
    expect(constraintFromRecommendation(createWaterTankExample(), 'nope')).toBeNull();
  });
});
