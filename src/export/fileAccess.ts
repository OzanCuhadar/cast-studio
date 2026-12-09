/**
 * Saving to and opening from real files on the user's computer.
 *
 * Chrome and Edge support the File System Access API: the app asks "Save as…" once,
 * keeps a handle to that file, and can write to it again or reopen it later (Recent files).
 * Other browsers (Firefox, Safari) fall back to downloading the file and a file picker.
 */
import { downloadText } from './download';
import { parseProject, projectFileName, serializeProject } from './jsonIO';
import type { ParseResult } from './jsonIO';
import type { Project } from '../model/schema';
import { withEmbeddedPdfs } from '../import/pdfStore';

/** The parts of the API TypeScript doesn't describe yet. */
type Permission = 'granted' | 'denied' | 'prompt';
interface PermissionHandle extends FileSystemFileHandle {
  queryPermission?: (options: { mode: 'read' | 'readwrite' }) => Promise<Permission>;
  requestPermission?: (options: { mode: 'read' | 'readwrite' }) => Promise<Permission>;
}
type PickerType = { description: string; accept: Record<string, string[]> };
interface PickerWindow {
  showSaveFilePicker?: (options: {
    suggestedName?: string;
    types?: PickerType[];
  }) => Promise<FileSystemFileHandle>;
  showOpenFilePicker?: (options: {
    types?: PickerType[];
    multiple?: boolean;
  }) => Promise<FileSystemFileHandle[]>;
}

const TYPES: PickerType[] = [
  { description: 'CAST Studio project', accept: { 'application/json': ['.json'] } },
];

const picker = () => window as unknown as PickerWindow;

export function supportsFileAccess(): boolean {
  return typeof window !== 'undefined' && typeof picker().showSaveFilePicker === 'function';
}

export type SaveResult =
  | { kind: 'saved'; handle: FileSystemFileHandle; fileName: string }
  | { kind: 'downloaded'; fileName: string }
  | { kind: 'cancelled' };

const isCancel = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

/** Asks the browser for permission again if needed (one "Allow" click after a reload). */
async function ensurePermission(
  handle: FileSystemFileHandle,
  mode: 'read' | 'readwrite',
): Promise<boolean> {
  const h = handle as PermissionHandle;
  if (!h.queryPermission || !h.requestPermission) return true;
  if ((await h.queryPermission({ mode })) === 'granted') return true;
  return (await h.requestPermission({ mode })) === 'granted';
}

async function writeTo(handle: FileSystemFileHandle, project: Project): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(serializeProject(await withEmbeddedPdfs(project)));
  await writable.close();
}

/** "Save as…": always asks where to save (or downloads in other browsers). */
export async function saveProjectAs(project: Project): Promise<SaveResult> {
  const show = picker().showSaveFilePicker;
  if (!show) {
    const fileName = projectFileName(project);
    downloadText(fileName, serializeProject(await withEmbeddedPdfs(project)));
    return { kind: 'downloaded', fileName };
  }
  try {
    const handle = await show({ suggestedName: projectFileName(project), types: TYPES });
    await writeTo(handle, project);
    return { kind: 'saved', handle, fileName: handle.name };
  } catch (e) {
    if (isCancel(e)) return { kind: 'cancelled' };
    throw e;
  }
}

/** "Save": writes to the same file again, or asks where the first time. */
export async function saveProject(
  project: Project,
  handle: FileSystemFileHandle | null,
): Promise<SaveResult> {
  if (!handle) return saveProjectAs(project);
  if (!(await ensurePermission(handle, 'readwrite'))) return saveProjectAs(project);
  await writeTo(handle, project);
  return { kind: 'saved', handle, fileName: handle.name };
}

export type OpenResult = { result: ParseResult; handle: FileSystemFileHandle } | null;

/** Opens a project with the browser's file picker. Returns null if cancelled. */
export async function openWithPicker(): Promise<OpenResult> {
  const show = picker().showOpenFilePicker;
  if (!show) throw new Error('This browser has no file picker API; use a file input instead.');
  try {
    const [handle] = await show({ types: TYPES, multiple: false });
    if (!handle) return null;
    return { result: await readFrom(handle), handle };
  } catch (e) {
    if (isCancel(e)) return null;
    throw e;
  }
}

/** Opens a file remembered in Recent files. */
export async function reopen(handle: FileSystemFileHandle): Promise<ParseResult> {
  if (!(await ensurePermission(handle, 'read'))) {
    return { ok: false, error: 'The browser did not allow opening this file.' };
  }
  try {
    return await readFrom(handle);
  } catch {
    return {
      ok: false,
      error: 'The file could not be read. It may have been moved, renamed or deleted.',
    };
  }
}

async function readFrom(handle: FileSystemFileHandle): Promise<ParseResult> {
  const file = await handle.getFile();
  return parseProject(await file.text());
}
