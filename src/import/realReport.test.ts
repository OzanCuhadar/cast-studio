/**
 * Checks the import on a real accident report: NTSB HAR-19/03 (Tempe, Arizona, 2018).
 * The PDF ships with the app (the built-in Tempe example); NTSB reports are public domain.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { DraftSchema } from '../ai/draftSchema';
import recorded from '../examples/tempe/aiDraft.json';
import { applyDraft } from '../engine/applyDraft';
import { offlineDraft } from '../engine/offlineDraft';
import { orderedAccidentPath } from '../model/linkGroups';
import { createEmptyProject } from '../model/operations';
import { checkProject } from '../rules/completeness';
import { readiness } from '../rules/readiness';
import type { Report } from '../model/schema';
import { anchorPassages } from './pdfAnchors';
import { FOOTNOTES_LABEL, reportText, textItems } from './pdfText';
import type { PdfTextItem } from './pdfText';
import { buildReports } from './splitPassages';

const FILE = 'src/examples/tempe/har1903.pdf';

/** The text items of each page, read with pdf.js as in the browser. */
async function readPdfItems(path: string): Promise<PdfTextItem[][]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(readFileSync(path));
  const pdf = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
  const pages: PdfTextItem[][] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    pages.push(textItems((await (await pdf.getPage(n)).getTextContent()).items));
  }
  return pages;
}

describe('import of a real NTSB report', () => {
  let items: PdfTextItem[][] = [];
  let pages: string[] = [];
  let report: Report;
  beforeAll(async () => {
    items = await readPdfItems(FILE);
    const read = reportText(items);
    pages = read.pages;
    report = buildReports([{ name: 'har1903.pdf', text: read.text, pages }])[0]!;
  }, 60_000);

  it('drops running headers, page numbers and the contents pages', () => {
    const texts = report.passages.map((p) => p.text);
    expect(texts.some((t) => t.includes('NTSB Highway Accident Report'))).toBe(false);
    expect(texts.some((t) => /\.{5,}/.test(t))).toBe(false);
    expect(pages[3]).toBe('');
  });

  it('keeps the report text and gives each sentence its page', () => {
    const crash = report.passages.find((p) => p.text.startsWith('On Sunday, March 18, 2018'));
    expect(crash?.page).toBe(13);
    const cause = report.passages.find((p) =>
      p.text.startsWith('The National Transportation Safety Board determines that the probable'),
    );
    expect(cause?.page).toBe(8); // first in the executive summary
    expect(report.sectionTitles['3.2']).toBe('Probable Cause');
  });

  it('makes each passage one sentence', () => {
    const texts = report.passages.map((p) => p.text);
    expect(texts.filter((t) => t.length > 800)).toEqual([]);
    // A footnote number after the full stop ("lighting.1 The SUV") or a bullet hid a break.
    expect(texts.filter((t) => /\p{L}[.!?]\d{1,3}\s+[A-Z]/u.test(t))).toEqual([]);
    expect(texts.filter((t) => /[.!?]\s+•/.test(t))).toEqual([]);
  });

  it('moves footnotes to the end, so sentences go on across page breaks', () => {
    const texts = report.passages.map((p) => p.text);
    const label = texts.indexOf(FOOTNOTES_LABEL);
    expect(label).toBeGreaterThan(1000);
    const note = texts.findIndex((t) => t.startsWith('6 Figure 1 depicts'));
    expect(note).toBeGreaterThan(label);
    expect(report.passages[note]?.page).toBe(15);
    expect(texts).toContain('The road was dry and was illuminated by street lighting.1');
  });

  it('finds almost every sentence in the PDF for highlighting', () => {
    const anchors = anchorPassages(
      items.map((page) => page.map((i) => i.str)),
      report.passages,
    );
    const found = new Set<string>();
    for (const byItem of anchors.values()) {
      for (const ranges of byItem.values()) for (const r of ranges) found.add(r.passageId);
    }
    expect(found.size / report.passages.length).toBeGreaterThan(0.95);
  });

  it('drafts the control structure, findings and recommendations offline', () => {
    const draft = offlineDraft(report);
    const names = draft.components.map((c) => c.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'Uber Advanced Technologies Group (ATG)',
        'National Highway Traffic Safety Administration (NHTSA)',
        'Arizona Department of Transportation (ADOT)',
        'Vehicle operator',
        'Automated driving system (ADS)',
        'Pedestrian',
      ]),
    );
    expect(draft.findings.length).toBeGreaterThanOrEqual(10);
    expect(draft.systemicFactors.map((s) => s.category)).toContain('safetyCulture');
    expect(draft.recommendations).toHaveLength(6);
    expect(draft.critique[0]?.title).toBe('Single-cause wording: “the probable cause”');
  });

  it('marks the controls that did not work, each explained, without "failed to"', () => {
    const draft = offlineDraft(report);
    const project = applyDraft(createEmptyProject('Tempe'), [report], draft, 'rules');
    const broken = project.links.filter((l) => l.status !== 'worked');
    expect(broken.length).toBeGreaterThanOrEqual(4);
    const gaps = checkProject({ ...project, reports: [report] });
    expect(gaps.filter((g) => g.rule === 'broken-arrow-unexplained')).toEqual([]);
    expect(draft.findings.some((f) => /\bfailed to\b/i.test(f.text))).toBe(false);
    expect(orderedAccidentPath(project).steps.length).toBeGreaterThan(5);
  });

  it('opens the recorded Claude draft (Tempe example) without losing anything', () => {
    const draft = DraftSchema.parse(recorded);
    const ids = new Set(report.passages.map((p) => p.id));
    const cited = [
      ...draft.losses,
      ...draft.hazards,
      ...draft.constraints,
      ...draft.events,
      ...draft.components,
      ...draft.links,
      ...draft.findings,
      ...draft.systemicFactors,
      ...draft.recommendations,
    ]
      .flatMap((item) => item.passageIds)
      .concat(draft.critique.map((c) => c.passageId));
    // A change to the sentence splitter must not silently break the example's evidence.
    expect(cited.filter((id) => !ids.has(id))).toEqual([]);
    // Every link of the example says why that sentence supports the item.
    const items = [
      ...draft.losses,
      ...draft.hazards,
      ...draft.constraints,
      ...draft.events,
      ...draft.components,
      ...draft.links,
      ...draft.findings,
      ...draft.systemicFactors,
      ...draft.recommendations,
    ];
    expect(
      items.filter(
        (item) =>
          item.reasons.length !== item.passageIds.length || item.reasons.some((r) => !r.trim()),
      ),
    ).toEqual([]);

    const project = {
      ...applyDraft(createEmptyProject('Tempe'), [report], draft, 'ai'),
      reports: [report],
    };
    expect(project.components).toHaveLength(draft.components.length);
    const gaps = checkProject(project);
    expect(gaps.filter((g) => g.rule === 'broken-arrow-unexplained')).toEqual([]);
    // Below 100 on purpose: some findings have several candidate constraints, and which one
    // was violated is the engineer's call (the "violated constraint" check stays open).
    expect(readiness(project).percent).toBeGreaterThanOrEqual(85);
    expect(project.findings.some((f) => f.constraintIds.length > 0)).toBe(true);
    expect(orderedAccidentPath(project).steps.length).toBeGreaterThan(5);
  });
});
