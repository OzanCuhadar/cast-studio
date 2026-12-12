/**
 * The one place that holds the open CAST project.
 * Screens read from it with `useProjectStore(selector)` and change it with its actions.
 * The project is saved in the browser (localStorage) automatically; every change can be
 * undone (the history is not saved).
 */
import { create } from 'zustand';
import { addTemplate } from '../examples/templates';
import type { Template } from '../examples/templates';
import { persist } from 'zustand/middleware';
import { storeEmbeddedPdfs } from '../import/pdfStore';
import {
  createItemFromPassage,
  createItemFromPassages,
  linkPassages,
  markImportant,
  markNotRelevant,
  unlinkPassage,
} from '../model/engineerDecisions';
import type { NewFromSentence } from '../model/engineerDecisions';
import { addMarks, eraseHighlights, setHighlights } from '../model/highlights';
import type { MarkPiece } from '../model/highlights';
import { addComment, deleteComment, setCommentResolved } from '../model/comments';
import {
  applySuggestion,
  cannotApply,
  dismissSuggestion,
  recheck,
  relinkSentence,
  reopenSuggestion,
  unlinkSentence,
} from '../model/evidence';
import type { RecheckResult } from '../model/evidence';
import { layoutByHierarchy } from '../model/layout';
import {
  addItem,
  createEmptyProject,
  describeRemoval,
  fixLinkCodes,
  removeItem,
  removeItems,
  setLinkKind,
  updateItem,
  updateSystem,
} from '../model/operations';
import { ProjectSchema } from '../model/schema';
import type {
  CollectionKey,
  HighlightLevel,
  LinkKind,
  NewItem,
  Project,
  Report,
  Suggestion,
  SystemInfo,
} from '../model/schema';
import { emptyHistory, record, redo, undo } from './history';
import type { History } from './history';
import { focusItemSoon } from '../components/focusItem';

interface ProjectState {
  project: Project | null;
  history: History;
  newProject: (name: string) => void;
  openProject: (project: Project) => void;
  /** Drafting again: the drafted analysis replaces the open one, as one undo step. */
  redraft: (drafted: Project) => void;
  closeProject: () => void;
  renameProject: (name: string) => void;
  updateSystem: (patch: Partial<SystemInfo>) => void;
  /** Adds an item and returns its new id. */
  add: <K extends CollectionKey>(key: K, fields: NewItem<K>) => string;
  update: <K extends CollectionKey>(key: K, id: string, patch: Partial<NewItem<K>>) => void;
  remove: (key: CollectionKey, id: string) => void;
  /** Delete buttons: asks "Are you sure?" first when something would be lost. */
  removeWithConfirm: (key: CollectionKey, id: string) => void;
  /** Step 2 "Arrange": controllers above what they control. */
  arrange: () => void;
  /** Step 2: adds a starter control structure to the open analysis (one undo step). */
  applyTemplate: (template: Template) => void;
  undo: () => void;
  redo: () => void;
  /** Report check: "Add to CAST" / "Add to diagram". Returns why it could not, or null. */
  applySuggestion: (id: string) => string | null;
  /** Report check: "Not related" / "Dismiss", and "Reopen" to undo it. */
  dismissSuggestion: (id: string) => void;
  reopenSuggestion: (id: string) => void;
  /** Report check: "Not related" on a sentence the analysis uses, and its undo. */
  unlinkSentence: (reportId: string, passageId: string) => void;
  relinkSentence: (reportId: string, passageId: string) => void;
  /** Report check: "Run check again". */
  recheck: (newCritique: Suggestion[]) => Omit<RecheckResult, 'project'> | null;
  /** Show in report: the engineer's decisions about one sentence for one item. */
  markImportant: (ref: PassageRef) => void;
  markNotRelevant: (ref: PassageRef) => void;
  unlinkPassage: (ref: PassageRef) => void;
  /** "+ New item from this sentence". Returns the new item's id, or '' if not possible. */
  createFromPassage: (
    kind: NewFromSentence,
    passage: { reportId: string; passageId: string; text: string },
    componentId?: string,
  ) => string;
  /** "Link to…": links the selected sentences of one report to any item. */
  linkPassages: (itemId: string, reportId: string, passageIds: string[], quote?: string) => void;
  /** "+ New item…" for a selection of sentences. Returns the new item's id, or ''. */
  createFromPassages: (
    kind: NewFromSentence,
    selection: { reportId: string; passageIds: string[]; text: string; quote?: string },
    componentId?: string,
  ) => string;
  /** The highlighter pen on report sentences (null = eraser). One undo step. */
  highlight: (reportId: string, passageIds: string[], level: HighlightLevel | null) => void;
  /** The marker: colours exactly these words. One undo step. */
  mark: (reportId: string, pieces: MarkPiece[], level: HighlightLevel) => void;
  /** The eraser: every colour on these sentences, or only the markers under these pieces. */
  erase: (reportId: string, passageIds: string[], pieces?: MarkPiece[]) => void;
  /** Adds imported reports to the open analysis. */
  addReports: (reports: Report[]) => void;
  addComment: (itemId: string, author: string, text: string) => void;
  /** Changes the type of several arrows in one undo step. */
  setLinkKind: (ids: string[], kind: LinkKind) => void;
  /** Removes several items in one undo step. */
  removeMany: (key: CollectionKey, ids: string[]) => void;
  resolveComment: (id: string, resolved: boolean) => void;
  deleteComment: (id: string) => void;
}

export interface PassageRef {
  itemId: string;
  reportId: string;
  passageId: string;
}

const touch = (project: Project): Project => ({ ...project, updatedAt: new Date().toISOString() });

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => {
      /**
       * Applies a change to the open project and remembers the state before it for undo.
       * `group`: changes with the same group in quick succession are one undo step.
       */
      const commit = (next: Project, group?: string) =>
        set((state) =>
          state.project
            ? {
                project: touch(next),
                history: record(state.history, state.project, group, Date.now()),
              }
            : state,
        );
      const change = (fn: (project: Project) => Project, group?: string) => {
        const project = get().project;
        if (project) commit(fn(project), group);
      };
      /** A different project is opened: the old history no longer applies. */
      const replace = (project: Project | null) => set({ project, history: emptyHistory() });

      return {
        project: null,
        history: emptyHistory(),
        newProject: (name) => replace(createEmptyProject(name)),
        openProject: (project) => replace(fixLinkCodes(storeEmbeddedPdfs(project))),
        closeProject: () => replace(null),
        redraft: (drafted) => change(() => drafted),
        renameProject: (name) => change((p) => ({ ...p, name }), 'rename'),
        updateSystem: (patch) =>
          change((p) => updateSystem(p, patch), `system:${Object.keys(patch).join(',')}`),
        add: (key, fields) => {
          const project = get().project;
          if (!project) return '';
          const result = addItem(project, key, fields);
          commit(result.project);
          focusItemSoon(result.item.id);
          return result.item.id;
        },
        update: (key, id, patch) =>
          change((p) => updateItem(p, key, id, patch), `${id}:${Object.keys(patch).join(',')}`),
        remove: (key, id) => change((p) => removeItem(p, key, id)),
        removeWithConfirm: (key, id) => {
          const project = get().project;
          if (!project) return;
          const message = describeRemoval(project, key, id);
          if (message && !window.confirm(`${message}\n\nYou can undo this with Ctrl+Z.`)) return;
          change((p) => removeItem(p, key, id));
        },
        applyTemplate: (template) => change((p) => addTemplate(p, template)),
        arrange: () =>
          change((p) => {
            const positions = layoutByHierarchy(p.components, p.links);
            return {
              ...p,
              components: p.components.map((c) => ({
                ...c,
                position: positions[c.id] ?? c.position,
              })),
            };
          }),
        undo: () => {
          const { project, history } = get();
          const result = project && undo(history, project);
          if (result) set({ project: result.project, history: result.history });
        },
        redo: () => {
          const { project, history } = get();
          const result = project && redo(history, project);
          if (result) set({ project: result.project, history: result.history });
        },
        applySuggestion: (id) => {
          const project = get().project;
          const problem = project ? cannotApply(project, id) : 'No analysis is open.';
          if (!problem) change((p) => applySuggestion(p, id));
          return problem;
        },
        dismissSuggestion: (id) => change((p) => dismissSuggestion(p, id)),
        reopenSuggestion: (id) => change((p) => reopenSuggestion(p, id)),
        unlinkSentence: (reportId, passageId) =>
          change((p) => unlinkSentence(p, reportId, passageId)),
        relinkSentence: (reportId, passageId) =>
          change((p) => relinkSentence(p, reportId, passageId)),
        recheck: (newCritique) => {
          const project = get().project;
          if (!project) return null;
          const { project: next, ...summary } = recheck(project, newCritique);
          if (
            summary.reopened > 0 ||
            summary.added > 0 ||
            next.evidence.length !== project.evidence.length
          ) {
            commit(next);
          }
          return summary;
        },
        markImportant: (ref) => change((p) => markImportant(p, ref)),
        markNotRelevant: (ref) => change((p) => markNotRelevant(p, ref)),
        unlinkPassage: (ref) => change((p) => unlinkPassage(p, ref)),
        createFromPassage: (kind, passage, componentId) => {
          const project = get().project;
          if (!project) return '';
          const result = createItemFromPassage(project, kind, passage, componentId);
          if (!result) return '';
          commit(result.project);
          return result.itemId;
        },
        linkPassages: (itemId, reportId, passageIds, quote) =>
          change((p) => linkPassages(p, itemId, reportId, passageIds, quote)),
        createFromPassages: (kind, selection, componentId) => {
          const project = get().project;
          if (!project) return '';
          const result = createItemFromPassages(project, kind, selection, componentId);
          if (!result) return '';
          commit(result.project);
          return result.itemId;
        },
        mark: (reportId, pieces, level) => change((p) => addMarks(p, reportId, pieces, level)),
        erase: (reportId, passageIds, pieces) =>
          change((p) => eraseHighlights(p, reportId, passageIds, pieces)),
        highlight: (reportId, passageIds, level) =>
          change((p) => setHighlights(p, reportId, passageIds, level)),
        addReports: (reports) => change((p) => ({ ...p, reports: [...p.reports, ...reports] })),
        addComment: (itemId, author, text) => change((p) => addComment(p, itemId, author, text)),
        resolveComment: (id, resolved) => change((p) => setCommentResolved(p, id, resolved)),
        deleteComment: (id) => change((p) => deleteComment(p, id)),
        setLinkKind: (ids, kind) => change((p) => setLinkKind(p, ids, kind)),
        removeMany: (key, ids) => change((p) => removeItems(p, key, ids)),
      };
    },
    {
      name: 'cast-studio:project',
      version: 1,
      partialize: (state) => ({ project: state.project }),
      // Only accept a saved project that still matches the schema.
      merge: (persisted, current) => {
        const saved = (persisted as { project?: unknown } | undefined)?.project;
        const parsed = ProjectSchema.safeParse(saved);
        return { ...current, project: parsed.success ? fixLinkCodes(parsed.data) : null };
      },
    },
  ),
);

/** The open project. Only use inside screens that are shown when a project is open. */
export function useProject(): Project {
  const project = useProjectStore((s) => s.project);
  if (!project) throw new Error('No project is open.');
  return project;
}
