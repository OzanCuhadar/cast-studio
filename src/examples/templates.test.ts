import { describe, expect, it } from 'vitest';
import { ProjectSchema } from '../model/schema';
import { checkProject } from '../rules/completeness';
import { createWaterTankExample } from './waterTank';
import { addTemplate, createFromTemplate, TEMPLATES } from './templates';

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

describe('addTemplate', () => {
  it('adds the boxes and arrows and keeps what is there', () => {
    const start = createWaterTankExample();
    const av = TEMPLATES.find((t) => t.id === 'automated-vehicle')!;
    const p = addTemplate(start, av);
    expect(p.components).toHaveLength(start.components.length + av.boxes.length);
    expect(p.links).toHaveLength(start.links.length + av.arrows.length);
    expect(p.losses).toEqual(start.losses);
    for (const c of start.components) {
      expect(p.components.find((x) => x.id === c.id)?.position).toEqual(c.position);
    }
    const ids = new Set(p.components.map((c) => c.id));
    expect(p.links.every((l) => ids.has(l.sourceId) && ids.has(l.targetId))).toBe(true);
  });
});
