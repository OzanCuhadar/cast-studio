/**
 * Which file on the computer the open project belongs to, and the Recent files list.
 * Kept apart from projectStore because file handles can't be saved in localStorage.
 */
import { create } from 'zustand';
import { openWithPicker, reopen, saveProject, saveProjectAs } from '../export/fileAccess';
import type { SaveResult } from '../export/fileAccess';
import {
  addRecent,
  loadCurrentFile,
  loadRecent,
  removeRecent,
  storeCurrentFile,
  storeRecent,
} from '../export/recentFiles';
import type { CurrentFile, RecentFile } from '../export/recentFiles';
import type { Project } from '../model/schema';
import { useProjectStore } from './projectStore';

/** "opened", "cancelled", or an error message to show. */
export type OpenOutcome = 'opened' | 'cancelled' | { error: string };

interface FileState {
  current: CurrentFile | null;
  recent: RecentFile[];
  /** Loads Recent files and the current file from the browser. Call once at start. */
  init: () => Promise<void>;
  save: () => Promise<SaveResult | null>;
  saveAs: () => Promise<SaveResult | null>;
  openPicked: () => Promise<OpenOutcome>;
  openRecent: (entry: RecentFile) => Promise<OpenOutcome>;
  forgetRecent: (entry: RecentFile) => Promise<void>;
}

export const useFileStore = create<FileState>()((set, get) => {
  /** Remembers that `project` is now in `handle` (after a save or an open). */
  const remember = async (project: Project, handle: FileSystemFileHandle) => {
    const current: CurrentFile = {
      projectId: project.id,
      fileName: handle.name,
      handle,
      savedVersion: project.updatedAt,
    };
    const recent = addRecent(get().recent, {
      fileName: handle.name,
      projectId: project.id,
      projectName: project.name,
      at: new Date().toISOString(),
      handle,
    });
    set({ current, recent });
    await Promise.all([storeCurrentFile(current), storeRecent(recent)]);
  };

  const afterSave = async (project: Project, result: SaveResult) => {
    if (result.kind === 'saved') await remember(project, result.handle);
    return result;
  };

  const openParsed = async (
    result: Awaited<ReturnType<typeof reopen>>,
    handle: FileSystemFileHandle,
  ): Promise<OpenOutcome> => {
    if (!result.ok) return { error: result.error };
    useProjectStore.getState().openProject(result.project);
    await remember(result.project, handle);
    return 'opened';
  };

  return {
    current: null,
    recent: [],
    init: async () => {
      const [recent, current] = await Promise.all([loadRecent(), loadCurrentFile()]);
      set({ recent, current: current ?? null });
    },
    save: async () => {
      const project = useProjectStore.getState().project;
      if (!project) return null;
      const current = get().current;
      const handle = current?.projectId === project.id ? current.handle : null;
      return afterSave(project, await saveProject(project, handle));
    },
    saveAs: async () => {
      const project = useProjectStore.getState().project;
      if (!project) return null;
      return afterSave(project, await saveProjectAs(project));
    },
    openPicked: async () => {
      const picked = await openWithPicker();
      if (!picked) return 'cancelled';
      return openParsed(picked.result, picked.handle);
    },
    openRecent: async (entry) => openParsed(await reopen(entry.handle), entry.handle),
    forgetRecent: async (entry) => {
      const recent = removeRecent(get().recent, entry);
      set({ recent });
      await storeRecent(recent);
    },
  };
});
