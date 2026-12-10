import { describe, expect, it } from 'vitest';
import { FOOTNOTES_LABEL, pageParts, reportText } from './pdfText';
import type { PdfTextItem } from './pdfText';

/** A text item at height `y` (pdf.js counts up from the bottom of the page). */
const item = (str: string, y: number, size = 12, hasEOL = true): PdfTextItem => ({
  str,
  hasEOL,
  height: size,
  transform: [size, 0, 0, size, 72, y],
});

/** A page with body text and, at the bottom, a footnote in smaller print. */
const page1 = [
  item('NTSB Highway Accident Report', 750),
  item('The road was dry and was illuminated by street', 700),
  item('lighting.', 686, 12, false),
  item('1', 690, 7, false), // footnote marker, raised
  item('The SUV was completing a loop on a test route that included part of', 672),
  item('northbound N. Mill Avenue, where the lights did not fully', 658, 12, false),
  item('1', 120, 7, false),
  item('The lights were', 116, 10),
  item('replaced in 2017.', 104, 10, false),
  item('2', 92, 7, false),
  item('Another note.', 88, 10, false),
];
const page2 = [
  item('NTSB Highway Accident Report', 750),
  item('illuminate curves. The vehicle had a third row of seats and other features that', 700),
  item('made it a popular choice for testing automated driving at that time in Tempe.', 686),
];

describe('pageParts', () => {
  it('keeps the footnotes at the bottom of a page apart from its text', () => {
    const { body, footnotes } = pageParts(page1);
    expect(body).toContain('lighting.1The SUV');
    expect(body).not.toContain('replaced');
    expect(footnotes).toBe('1The lights were\nreplaced in 2017.\n\n2Another note.');
  });

  it('keeps small print that has no footnote number (a cover page) in the text', () => {
    const cover = [item('Highway Accident Report', 500, 24), item('490 Plaza', 100, 9)];
    expect(pageParts(cover)).toEqual({
      body: 'Highway Accident Report\n\n490 Plaza\n',
      footnotes: '',
    });
  });
});

describe('reportText', () => {
  it('puts all footnotes at the end, so a sentence goes on across the page break', () => {
    const { text, pages } = reportText([page1, page2, page1, page2]);
    expect(text).toContain('did not fully\n\n\nilluminate curves.');
    expect(text.indexOf(FOOTNOTES_LABEL)).toBeGreaterThan(text.lastIndexOf('Tempe'));
    expect(text).not.toContain('NTSB Highway Accident Report');
    // Each page still holds its own footnotes, to find the page of a footnote.
    expect(pages[0]).toContain('replaced in 2017.');
    expect(pages[1]).not.toContain('replaced');
  });
});
