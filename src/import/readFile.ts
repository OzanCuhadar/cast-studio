/**
 * Reads the text of an imported report in the browser. Nothing is uploaded.
 * PDF and Word readers are loaded only when needed, so they don't slow down the app.
 */
import { reportText, textItems } from './pdfText';
import type { PdfTextItem } from './pdfText';

export class UnsupportedFileError extends Error {}

export const ACCEPTED_FILES = '.txt,.md,.pdf,.docx,text/plain,application/pdf';

export interface ReadResult {
  text: string;
  /** PDF only: the cleaned text of each page, and the file itself for the PDF view. */
  pages?: string[];
  pdf?: Uint8Array;
}

export async function readReportFile(file: File): Promise<ReadResult> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.txt') || name.endsWith('.md') || file.type === 'text/plain') {
    return { text: await file.text() };
  }
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return readPdf(file);
  if (name.endsWith('.docx')) return { text: await readDocx(file) };
  throw new UnsupportedFileError(
    `“${file.name}” is not supported. Use a PDF, a Word file (.docx) or a text file (.txt).`,
  );
}

/** pdf.js, with its worker set up (loaded on first use). */
export async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

async function readPdf(file: File): Promise<ReadResult> {
  const pdfjs = await loadPdfJs();
  const bytes = new Uint8Array(await file.arrayBuffer());
  // pdf.js takes over the buffer it is given, so it gets a copy.
  const task = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await task.promise;
  const items: PdfTextItem[][] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    items.push(textItems(content.items));
  }
  await task.destroy();
  // Cleaned pages (no running headers, page numbers or contents), footnotes at the end.
  const { text, pages } = reportText(items);
  return { text, pages, pdf: bytes };
}

async function readDocx(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return result.value;
}
