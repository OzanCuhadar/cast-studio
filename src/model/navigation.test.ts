import { describe, expect, it } from 'vitest';
import { hasItems, startPage } from './navigation';
import { addItem, createEmptyProject } from './operations';
import type { Project, Report } from './schema';

const report = { id: 'r1', name: 'r.pdf', passages: [], sectionTitles: {} } as unknown as Report;

describe('startPage', () => {
  it('opens step 1 for an empty analysis', () => {
    expect(startPage(createEmptyProject('T'))).toBe('/step/1');
  });

  it('opens the report when it has one and nothing is analysed yet', () => {
    expect(startPage({ ...createEmptyProject('T'), reports: [report] })).toBe('/report');
  });

  it('opens step 1, not the report, once the analysis has items (e.g. a draft without critique)', () => {
    const base: Project = { ...createEmptyProject('T'), reports: [report] };
    const withLoss = addItem(base, 'losses', { text: 'Pedestrian killed' }).project;
    expect(hasItems(withLoss)).toBe(true);
    expect(startPage(withLoss)).toBe('/step/1');
  });
});
