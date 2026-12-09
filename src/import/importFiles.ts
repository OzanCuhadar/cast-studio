/** Picked files → reports with numbered sentences. Runs in the browser; nothing is uploaded. */
import type { Report } from '../model/schema';
import { savePdf } from './pdfStore';
import { readReportFile } from './readFile';
import { buildReports } from './splitPassages';

export async function readReports(files: File[]): Promise<Report[]> {
  const read = await Promise.all(
    files.map(async (file) => ({ name: file.name, ...(await readReportFile(file)) })),
  );
  const empty = read.filter((t) => !t.text.trim()).map((t) => t.name);
  if (empty.length > 0) {
    throw new Error(
      `No text found in ${empty.join(', ')}. Scanned PDFs (pictures of pages) can’t be read yet.`,
    );
  }
  const reports = buildReports(read);
  // Keep each PDF in the browser so the report can be shown as the real document.
  await Promise.all(
    reports.map(async (report, i) => {
      const source = read[i];
      if (!source?.pdf || !source.pages) return;
      await savePdf(report.id, source.pdf);
      report.pdf = { pages: source.pages.length };
    }),
  );
  return reports;
}
