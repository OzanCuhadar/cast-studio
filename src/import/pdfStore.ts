/**
 * Keeps the original PDF of each imported report in the browser (IndexedDB), so the report
 * can be shown as the real document. The project itself (in localStorage) only notes that a
 * PDF exists; saved .cast.json files carry the PDF inside as base64 so it travels with them.
 */
import type { Project } from '../model/schema';

const DB = 'cast-studio-files';
const STORE = 'pdfs';

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest,
): Promise<T | undefined> {
  const db = await open();
  if (!db) return undefined;
  return new Promise((resolve) => {
    const request = action(db.transaction(STORE, mode).objectStore(STORE));
    request.onsuccess = () => resolve(request.result as T);
    request.onerror = () => resolve(undefined);
  });
}

/** PDFs of this session, so a view opened right after an import doesn't wait for IndexedDB. */
const memory = new Map<string, Uint8Array>();

export function savePdf(reportId: string, bytes: Uint8Array) {
  memory.set(reportId, bytes);
  return run<IDBValidKey>('readwrite', (s) => s.put(bytes, reportId));
}

export async function loadPdf(reportId: string): Promise<Uint8Array | undefined> {
  const kept = memory.get(reportId);
  if (kept) return kept;
  const bytes = await run<Uint8Array>('readonly', (s) => s.get(reportId));
  if (bytes) memory.set(reportId, bytes);
  return bytes;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Before saving to a file: put each stored PDF into the project as base64. */
export async function withEmbeddedPdfs(project: Project): Promise<Project> {
  const reports = await Promise.all(
    project.reports.map(async (report) => {
      if (!report.pdf || report.pdf.base64) return report;
      const bytes = await loadPdf(report.id);
      return bytes ? { ...report, pdf: { ...report.pdf, base64: toBase64(bytes) } } : report;
    }),
  );
  return { ...project, reports };
}

/** After opening a file: move embedded PDFs into the browser store, out of the project. */
export function storeEmbeddedPdfs(project: Project): Project {
  if (!project.reports.some((r) => r.pdf?.base64)) return project;
  return {
    ...project,
    reports: project.reports.map((report) => {
      const base64 = report.pdf?.base64;
      if (!report.pdf || !base64) return report;
      void savePdf(report.id, fromBase64(base64));
      return { ...report, pdf: { pages: report.pdf.pages } };
    }),
  };
}
