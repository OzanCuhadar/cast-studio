/**
 * Turns the text items pdf.js finds on one PDF page into plain text with line and paragraph
 * breaks. Pure, so the same code runs in the browser and in tests.
 */

/** The parts of a pdf.js TextItem we use. */
export interface PdfTextItem {
  str: string;
  hasEOL: boolean;
  height: number;
  transform: number[];
}

export function pageTextFromItems(items: PdfTextItem[]): string {
  let text = '';
  let lastY: number | undefined;
  for (const item of items) {
    const y = Number(item.transform[5]);
    // A bigger jump down the page than one line means a new paragraph.
    if (lastY !== undefined && lastY - y > item.height * 1.8 && !text.endsWith('\n\n')) {
      text += text.endsWith('\n') ? '\n' : '\n\n';
    }
    text += item.str + (item.hasEOL ? '\n' : '');
    lastY = y;
  }
  return text;
}

/** Only real text items (pdf.js also returns marked-content markers). */
export function textItems(items: readonly unknown[]): PdfTextItem[] {
  return items.filter(
    (item): item is PdfTextItem => typeof item === 'object' && item !== null && 'str' in item,
  );
}
