import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { parseProject, projectFileName, serializeProject } from './jsonIO';

describe('project files', () => {
  it('opens exactly what was saved', () => {
    const project = createWaterTankExample();
    const result = parseProject(serializeProject(project));
    expect(result).toEqual({ ok: true, project });
  });

  it('says which version saved the file', () => {
    const text = serializeProject(createWaterTankExample());
    expect(JSON.parse(text).savedWith).toMatch(/^CAST Studio \d+\.\d+\.\d+$/);
  });

  it('explains when the file is not JSON', () => {
    const result = parseProject('not json {');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not valid JSON/);
  });

  it('rejects JSON that is not a CAST Studio project', () => {
    const result = parseProject(JSON.stringify({ hello: 'world' }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not a CAST Studio project/);
  });

  it('builds a safe file name from the project name', () => {
    const project = { ...createWaterTankExample(), name: 'Water tank: overflow (v2)!' };
    expect(projectFileName(project)).toBe('water-tank-overflow-v2.cast.json');
  });

  it('opens a file saved before comments, control levels and UCA tags existed', () => {
    const old = JSON.parse(serializeProject(createWaterTankExample())) as Record<string, unknown>;
    delete old.comments;
    const result = parseProject(JSON.stringify(old));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.project.comments).toEqual([]);
      expect(result.project.recommendations[0]?.sideEffects).toBe('');
      expect(result.project.recommendations[0]?.controlLevel).toBeUndefined();
    }
  });
});
