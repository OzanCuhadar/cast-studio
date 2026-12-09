import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { updateItem } from '../model/operations';
import { CSV_COLUMNS, csvCell, recommendationsCsv } from './csvExport';

describe('csvCell', () => {
  it('leaves plain text alone', () => expect(csvCell('Open valve')).toBe('Open valve'));
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('a, b')).toBe('"a, b"');
    expect(csvCell('say "stop"')).toBe('"say ""stop"""');
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"');
  });
});

describe('recommendationsCsv', () => {
  it('has a header row and one row per recommendation', () => {
    let project = createWaterTankExample();
    const rec = project.recommendations[0]!;
    project = updateItem(project, 'recommendations', rec.id, {
      controlLevel: 'engineering',
      sideEffects: 'Pump may stop, too early',
    });
    const lines = recommendationsCsv(project)
      .replace(/^\uFEFF/, '')
      .trim()
      .split('\r\n');
    expect(lines[0]).toBe(CSV_COLUMNS.join(','));
    expect(lines).toHaveLength(project.recommendations.length + 1);
    expect(lines[1]).toContain(rec.code);
    expect(lines[1]).toContain('Engineering control');
    expect(lines[1]).toContain('"Pump may stop, too early"');
  });
});
