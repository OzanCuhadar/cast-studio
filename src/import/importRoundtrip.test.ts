import { describe, expect, it } from 'vitest';
import { parseProject, serializeProject } from '../export/jsonIO';
import { markImportant } from '../model/engineerDecisions';
import { addItem, createEmptyProject } from '../model/operations';
import { buildReports } from './splitPassages';

describe('a project with an imported report', () => {
  it('keeps the report, its numbering and the engineer’s links after save and reopen', () => {
    const reports = buildReports([
      { name: 'report.txt', text: '1 Summary\nThe tank overflowed. The sensor failed.' },
    ]);
    const report = reports[0]!;
    const withBox = addItem({ ...createEmptyProject('Imported'), reports }, 'components', {
      name: 'Level sensor',
      kind: 'process',
      position: { x: 0, y: 0 },
    });
    const project = markImportant(withBox.project, {
      itemId: withBox.item.id,
      reportId: report.id,
      passageId: '1.2',
    });

    const reopened = parseProject(serializeProject(project));
    expect(reopened.ok).toBe(true);
    if (!reopened.ok) return;
    expect(reopened.project.reports[0]?.passages.map((p) => p.id)).toEqual(['1.1', '1.2']);
    expect(reopened.project.reports[0]?.sectionTitles).toEqual({ '1': 'Summary' });
    expect(reopened.project.evidence).toHaveLength(1);
  });
});
