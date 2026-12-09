import { describe, expect, it } from 'vitest';
import { ProjectSchema } from '../model/schema';
import { checkProject } from '../rules/completeness';
import { createFromTemplate, TEMPLATES } from './templates';

describe('templates', () => {
  it.each(TEMPLATES)('$title is a valid analysis with a layered structure', (template) => {
    const project = createFromTemplate(template);
    expect(() => ProjectSchema.parse(project)).not.toThrow();
    expect(project.components).toHaveLength(template.boxes.length);
    expect(project.links).toHaveLength(template.arrows.length);
    const rows = new Set(project.components.map((c) => c.position.y));
    expect(rows.size).toBeGreaterThanOrEqual(2);
    // A template starts clean: nothing missing or to check in the structure itself.
    expect(checkProject(project).filter((g) => g.step === 2)).toEqual([]);
  });
});
