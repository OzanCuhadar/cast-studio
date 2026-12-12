import { describe, expect, it } from 'vitest';
import type { Report } from '../../model/schema';
import { shownReport } from './shownReport';

const report = (id: string) =>
  ({ id, name: id, passages: [], sectionTitles: {} }) as unknown as Report;

describe('shownReport', () => {
  const reports = [report('a'), report('b')];

  it('shows the chosen report', () => {
    expect(shownReport(reports, 'b')?.id).toBe('b');
  });

  it('falls back to the first report without a choice or when the choice was removed', () => {
    expect(shownReport(reports, null)?.id).toBe('a');
    expect(shownReport(reports, 'gone')?.id).toBe('a');
  });

  it('shows nothing without reports', () => {
    expect(shownReport([], 'a')).toBeUndefined();
  });
});
