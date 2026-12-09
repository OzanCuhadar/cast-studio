import { describe, expect, it } from 'vitest';
import { createImportedReportDemo } from '../examples/sampleReport';
import { parseProject, serializeProject } from '../export/jsonIO';
import { relatedTo } from '../features/report-check/highlight';
import {
  applySuggestion,
  comparePassageIds,
  dismissSuggestion,
  itemMark,
  linkedItems,
  linkedPassages,
  passageMark,
} from './evidence';

const demo = () => createImportedReportDemo();
const idOf = (project: ReturnType<typeof demo>, code: string) =>
  [...project.components, ...project.findings, ...project.links, ...project.recommendations].find(
    (i) => i.code === code,
  )?.id ?? '';
const suggestionAt = (project: ReturnType<typeof demo>, passageId: string) =>
  project.suggestions.find((s) => s.passageId === passageId)!;

describe('passage marks', () => {
  it('marks covered, check, missing and unmarked passages', () => {
    const project = demo();
    expect(passageMark(project, '2.3')).toBe('covered');
    expect(passageMark(project, '2.4')).toBe('check');
    expect(passageMark(project, '2.6')).toBe('missing');
    expect(passageMark(project, '4.2')).toBe('none');
  });
});

describe('links between report and CAST', () => {
  it('works in both directions', () => {
    const project = demo();
    const F1 = idOf(project, 'F-1');
    expect(linkedItems(project, '2.3')).toContain(F1);
    expect(linkedPassages(project, F1)).toEqual(['2.3']);
  });

  it('marks CAST items without a passage as beyond the report', () => {
    const project = demo();
    expect(itemMark(project, idOf(project, 'F-1'))).toBe('covered');
    expect(itemMark(project, idOf(project, 'R-1'))).toBe('beyond');
  });

  it('makes a proposed box and its passage glow together', () => {
    const project = demo();
    const related = relatedTo(project, { type: 'passage', id: '2.6' });
    const ghost = [...(related?.items ?? [])].find((id) => id.startsWith('ghost:'));
    expect(ghost).toBeDefined();
    expect(relatedTo(project, { type: 'item', id: ghost! })?.passages).toEqual(new Set(['2.6']));
  });
});

describe('applySuggestion', () => {
  it('adds the proposed box with its arrow, and the passage turns covered', () => {
    const before = demo();
    const after = applySuggestion(before, suggestionAt(before, '2.6').id);

    const box = after.components.find((c) => c.name === 'Shift supervisor');
    expect(box?.code).toBe('C-4');
    expect(after.links.some((l) => l.sourceId === box?.id && l.kind === 'control')).toBe(true);
    expect(passageMark(after, '2.6')).toBe('covered');
    expect(itemMark(after, box!.id)).toBe('covered');
    expect(suggestionAt(after, '2.6').status).toBe('added');
  });

  it('does nothing the second time', () => {
    const project = demo();
    const id = suggestionAt(project, '2.2').id;
    const once = applySuggestion(project, id);
    expect(once.events).toHaveLength(project.events.length + 1);
    expect(applySuggestion(once, id)).toBe(once);
  });
});

describe('dismissSuggestion', () => {
  it('turns the passage grey and adds nothing', () => {
    const before = demo();
    const after = dismissSuggestion(before, suggestionAt(before, '3.3').id);
    expect(passageMark(after, '3.3')).toBe('dismissed');
    expect(after.systemicFactors).toHaveLength(before.systemicFactors.length);
  });
});

describe('demo project file', () => {
  it('can be saved and opened again with its report and marks', () => {
    const project = demo();
    const result = parseProject(serializeProject(project));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.project.reports[0]?.passages).toHaveLength(13);
      expect(result.project.suggestions).toHaveLength(7);
    }
  });

  it('still opens files saved before reports existed', () => {
    const { suggestions: _ignored, ...old } = demo();
    void _ignored;
    const result = parseProject(JSON.stringify({ ...old, reports: [] }));
    expect(result.ok).toBe(true);
  });
});

describe('comparePassageIds', () => {
  it('sorts numbers, not text', () => {
    expect(['2.10', '2.9', '1.1'].sort(comparePassageIds)).toEqual(['1.1', '2.9', '2.10']);
  });
});
