/** Opens the stored PDF of a report with pdf.js (once per report) for the PDF view. */
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import { loadPdf } from './pdfStore';
import { loadPdfJs } from './readFile';

export type PdfTextContent = Awaited<ReturnType<PDFPageProxy['getTextContent']>>;

export interface LoadedPdf {
  pdf: PDFDocumentProxy;
  pages: { page: PDFPageProxy; width: number; height: number; text: PdfTextContent }[];
  /** The `str` of every text item, per page (the same items the text layer shows). */
  items: string[][];
}

const cache = new Map<string, Promise<LoadedPdf | null>>();

async function open(reportId: string): Promise<LoadedPdf | null> {
  const bytes = await loadPdf(reportId);
  if (!bytes) return null;
  const pdfjs = await loadPdfJs();
  const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const pages: LoadedPdf['pages'] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const { width, height } = page.getViewport({ scale: 1 });
    pages.push({ page, width, height, text: await page.getTextContent() });
  }
  const items = pages.map((p) => p.text.items.flatMap((item) => ('str' in item ? [item.str] : [])));
  return { pdf, pages, items };
}

export function loadReportPdf(reportId: string): Promise<LoadedPdf | null> {
  let loading = cache.get(reportId);
  if (!loading) {
    loading = open(reportId).catch(() => null);
    cache.set(reportId, loading);
  }
  return loading;
}
