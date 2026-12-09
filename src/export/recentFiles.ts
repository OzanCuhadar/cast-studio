/**
 * "Recent files": the last saved or opened project files, so they can be reopened with
 * one click. File handles can't go in localStorage, so the list lives in IndexedDB,
 * in this browser on this computer.
 */

export interface RecentFile {
  fileName: string;
  projectId: string;
  projectName: string;
  /** ISO time of the last save or open. */
  at: string;
  handle: FileSystemFileHandle;
}

export const MAX_RECENT = 8;

const sameFile = (a: RecentFile, b: RecentFile) =>
  a.fileName === b.fileName && a.projectId === b.projectId;

/** Puts the entry first, removes an older copy of it, keeps at most MAX_RECENT. Pure. */
export function addRecent(list: RecentFile[], entry: RecentFile): RecentFile[] {
  return [entry, ...list.filter((r) => !sameFile(r, entry))].slice(0, MAX_RECENT);
}

/** Removes one entry from the list (the file itself is not touched). Pure. */
export function removeRecent(list: RecentFile[], entry: RecentFile): RecentFile[] {
  return list.filter((r) => !sameFile(r, entry));
}

// ---- Storage (IndexedDB) ----------------------------------------------------

const DB_NAME = 'cast-studio';
const STORE = 'kv';
const RECENT_KEY = 'recent-files';
const CURRENT_KEY = 'current-file';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function get<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error);
  });
}

async function set(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadRecent(): Promise<RecentFile[]> {
  try {
    return (await get<RecentFile[]>(RECENT_KEY)) ?? [];
  } catch {
    return [];
  }
}

export async function storeRecent(list: RecentFile[]): Promise<void> {
  try {
    await set(RECENT_KEY, list);
  } catch {
    // Storage blocked (e.g. private window): Recent files simply stay empty.
  }
}

/** The file the open project was last saved to or opened from, kept across reloads. */
export interface CurrentFile {
  projectId: string;
  fileName: string;
  handle: FileSystemFileHandle;
  /** The project's `updatedAt` when it was saved; a newer one means unsaved changes. */
  savedVersion: string;
}

/** True when the open project has changes that are not in its file yet. Pure. */
export function hasUnsavedChanges(
  project: { id: string; updatedAt: string },
  current: CurrentFile | null,
): boolean {
  return !current || current.projectId !== project.id || current.savedVersion !== project.updatedAt;
}

export async function loadCurrentFile(): Promise<CurrentFile | undefined> {
  try {
    return await get<CurrentFile>(CURRENT_KEY);
  } catch {
    return undefined;
  }
}

export async function storeCurrentFile(current: CurrentFile | null): Promise<void> {
  try {
    await set(CURRENT_KEY, current);
  } catch {
    // Ignore: only means "Save" asks for a location again after a reload.
  }
}
