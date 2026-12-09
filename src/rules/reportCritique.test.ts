import { describe, expect, it } from 'vitest';
import { createImportedReportDemo } from '../examples/sampleReport';
import { critiqueCounts, critiqueReport } from './reportCritique';

describe('critiqueReport', () => {
  const report = createImportedReportDemo().reports[0]!;
  const sentences = critiqueReport(report);
  const kindsOf = (id: string) =>
    sentences.find((s) => s.passageId === id)?.matches.map((m) => m.kind);

  it('finds the single cause and the blame in the official conclusion', () => {
    expect(kindsOf('4.1')).toEqual(['rootCause', 'blame']);
  });

  it('finds the weak fix in the official recommendation', () => {
    expect(kindsOf('4.2')).toEqual(['weakFix']);
  });

  it('leaves factual sentences alone', () => {
    expect(kindsOf('2.1')).toBeUndefined();
  });

  it('counts the flagged phrases by kind', () => {
    expect(critiqueCounts(sentences)).toMatchObject({ rootCause: 1, weakFix: 1 });
    expect(critiqueCounts(sentences).blame).toBeGreaterThanOrEqual(1);
  });
});

describe('critique of an official report: what is not flagged', () => {
  const report = (texts: string[]) => ({
    passages: texts.map((text, i) => ({ id: `4.${i + 1}`, text })),
  });

  it('skips headings, the agency’s own mandate and the reference list', () => {
    const rows = critiqueReport(
      report([
        'Probable Cause',
        'The agency is mandated by Congress to determine the probable causes of accidents.',
        'The NTSB does not assign fault or blame for an accident.',
        'The probable cause of the crash was the operator’s inattention.',
        'References',
        '“Complacency and Bias in Human Use of Automation.”',
      ]),
    );
    expect(rows.map((r) => r.passageId)).toEqual(['4.4']);
  });
});
