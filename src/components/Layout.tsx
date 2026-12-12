/**
 * The frame around every screen: the CAST steps on the left, the screen on the right.
 * The sidebar can be closed to a slim rail (button at the top, remembered in the browser).
 */
import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import {
  ClipboardCheck,
  FileText,
  FolderOpen,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRight,
  Save,
  ScanSearch,
  Waypoints,
} from 'lucide-react';
import { supportsFileAccess } from '../export/fileAccess';
import { parseProject } from '../export/jsonIO';
import { hasUnsavedChanges } from '../export/recentFiles';
import { startPage } from '../model/navigation';
import { checkProject } from '../rules/completeness';
import type { CastStep } from '../rules/completeness';
import { readiness } from '../rules/readiness';
import { useFileStore } from '../store/fileStore';
import type { OpenOutcome } from '../store/fileStore';
import { ReportSidePanel } from '../features/report-view/ReportSidePanel';
import { useLayoutStore } from '../store/layoutStore';
import { useProjectStore } from '../store/projectStore';
import { useUiStore } from '../store/uiStore';
import { Logo } from './Logo';
import { PlanSwitch } from './PlanSwitch';
import { ThemeSwitch } from './ThemeSwitch';
import { JumpBanner } from './JumpBanner';
import { UndoRedo } from './UndoRedo';
import { plural, STEP_NAMES } from '../model/labels';
import { APP_VERSION } from '../appVersion';

/** Pages that show the report themselves: no second report in the side panel there. */
const OWN_REPORT_PAGES = ['/report', '/check', '/print'];

const STEPS: { step: CastStep; title: string }[] = ([1, 2, 3, 4, 5] as CastStep[]).map((step) => ({
  step,
  title: STEP_NAMES[step].short,
}));

export function Layout() {
  const project = useProjectStore((s) => s.project);
  const openProject = useProjectStore((s) => s.openProject);
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  // A new page starts at the top, unless a link asked to show one item (?item=).
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('item')) mainRef.current?.scrollTo(0, 0);
  }, [location.pathname, location.search]);
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);

  const open = useLayoutStore((s) => s.sidebarOpen);
  const toggleSidebar = useLayoutStore((s) => s.toggleSidebar);
  const current = useFileStore((s) => s.current);
  const save = useFileStore((s) => s.save);
  const saveAs = useFileStore((s) => s.saveAs);
  const openPicked = useFileStore((s) => s.openPicked);
  const initFiles = useFileStore((s) => s.init);
  const reportOpen = useUiStore((s) => s.reportOpen);
  const toggleReport = useUiStore((s) => s.toggleReport);
  const ownReport = OWN_REPORT_PAGES.includes(location.pathname);
  const ownReportRef = useRef(ownReport);
  useEffect(() => {
    ownReportRef.current = ownReport;
  }, [ownReport]);

  // Load Recent files and the current file's handle once.
  useEffect(() => {
    void initFiles();
  }, [initFiles]);

  // Ctrl+Z / Ctrl+Y (Cmd on Mac) undo and redo, except while typing in a field,
  // where the field's own undo applies.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const target = e.target;
      const typing =
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]');
      if (typing) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        useProjectStore.getState().undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        useProjectStore.getState().redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // R opens and closes the report panel, except while typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'r' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      )
        return;
      if (!useProjectStore.getState().project || ownReportRef.current) return;
      e.preventDefault();
      useUiStore.getState().toggleReport();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const gaps = useMemo(() => (project ? checkProject(project) : []), [project]);
  const ready = useMemo(() => (project ? readiness(project).percent : 0), [project]);
  const openSuggestions = project?.suggestions.filter((s) => s.status === 'open').length ?? 0;
  const unsaved = project ? hasUnsavedChanges(project, current) : false;
  const fileLabel =
    project && current?.projectId === project.id ? current.fileName : 'Not saved to a file yet';

  // Every screen except Home needs an open project.
  if (!project && location.pathname !== '/') return <Navigate to="/" replace />;

  const confirmReplace = () =>
    !unsaved || window.confirm('The open analysis has unsaved changes. Open another file anyway?');

  const runSave = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (e) {
      window.alert(`Could not save the file. ${e instanceof Error ? e.message : ''}`);
    }
  };

  const runOpen = async (action: () => Promise<OpenOutcome>) => {
    try {
      const outcome = await action();
      if (outcome === 'opened') navigate(startPage(useProjectStore.getState().project));
      else if (outcome !== 'cancelled') window.alert(outcome.error);
    } catch (e) {
      window.alert(`Could not open the file. ${e instanceof Error ? e.message : ''}`);
    }
  };

  /** Fallback for browsers without the file picker API. */
  const onOpenFile = async (file: File | undefined) => {
    if (!file) return;
    const result = parseProject(await file.text());
    if (result.ok) {
      openProject(result.project);
      navigate(startPage(result.project));
    } else {
      window.alert(result.error);
    }
  };

  const openFile = () => {
    if (!confirmReplace()) return;
    if (supportsFileAccess()) void runOpen(openPicked);
    else fileInput.current?.click();
  };

  return (
    <div className="flex h-full print:block print:h-auto">
      <aside
        className={`flex shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r border-line/80 bg-surface/85 backdrop-blur-xl transition-[width] duration-200 print:hidden ${
          open ? 'w-64' : 'w-16'
        }`}
        aria-label="Navigation"
      >
        <div
          className={`flex items-center pt-4 pb-1 ${open ? 'justify-between pr-2 pl-5' : 'flex-col gap-2 px-2'}`}
        >
          <NavLink to="/" title="Home">
            <Logo compact={!open} />
          </NavLink>
          <button
            type="button"
            onClick={toggleSidebar}
            className="rounded-lg p-1.5 text-ink-soft transition hover:bg-ink/5 hover:text-ink"
            title={open ? 'Close the sidebar' : 'Open the sidebar'}
            aria-label={open ? 'Close the sidebar' : 'Open the sidebar'}
            aria-expanded={open}
          >
            {open ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
          </button>
        </div>
        {open && (
          <p className="truncate px-5 pb-4 text-xs text-ink-soft">
            {project ? project.name : 'No analysis open'}
          </p>
        )}

        {project && (
          <nav
            className={`flex-1 space-y-0.5 ${open ? 'px-3' : 'px-2 pt-2'}`}
            aria-label="CAST steps"
          >
            {STEPS.map(({ step, title }) => {
              const count = gaps.filter((g) => g.step === step).length;
              return (
                <NavItem
                  key={step}
                  to={`/step/${step}`}
                  open={open}
                  title={title}
                  icon={(active) => <StepNumber step={step} active={active} />}
                  count={count}
                  countTitle={`${plural(count, 'gap')} to check`}
                />
              );
            })}
            <div className="mx-2 my-3 border-t border-line" />
            {!ownReport && project.reports.length > 0 && (
              <button
                type="button"
                onClick={toggleReport}
                disabled={ownReport}
                aria-pressed={reportOpen && !ownReport}
                title={
                  ownReport
                    ? 'The report is open on this page'
                    : open
                      ? 'Show the report on the right (R)'
                      : 'Report panel (R)'
                }
                aria-label={open ? undefined : 'Report panel'}
                className={`flex w-full items-center gap-2.5 rounded-xl text-sm transition ${
                  open ? 'px-2.5 py-2' : 'justify-center p-2'
                } ${
                  ownReport
                    ? 'cursor-default text-ink-soft/50'
                    : reportOpen
                      ? 'bg-surface font-semibold text-ink ring-1 ring-line'
                      : 'text-ink-soft hover:bg-surface/70 hover:text-ink'
                }`}
              >
                <span className="flex size-6 shrink-0 items-center justify-center">
                  <PanelRight size={18} />
                </span>
                {open && (
                  <span className="min-w-0 flex-1 truncate text-left">
                    Report panel
                    <kbd className="ml-1.5 rounded border border-line px-1 font-mono text-[10px] text-ink-soft">
                      R
                    </kbd>
                  </span>
                )}
              </button>
            )}
            <NavItem
              to="/report"
              open={open}
              title={project.reports.length > 0 ? 'Report' : 'Report · + Add'}
              icon={() => <FileText size={18} />}
              badge={project.reports.length > 0 ? project.reports.length : undefined}
            />
            {project.reports.length > 0 && (
              <NavItem
                to="/check"
                open={open}
                title="Check against report"
                icon={() => <ScanSearch size={18} />}
                count={openSuggestions}
                countTitle={`${plural(openSuggestions, 'suggestion')} from the report check`}
              />
            )}
            <NavItem
              to="/trace"
              open={open}
              title="Traceability"
              icon={() => <Waypoints size={18} />}
            />
            <NavItem
              to="/review"
              open={open}
              title={`Review & export · ${ready}%`}
              icon={() => <ClipboardCheck size={18} />}
              badge={gaps.length}
            />
          </nav>
        )}

        <div className={`mt-auto space-y-2 ${open ? 'p-4' : 'px-2 py-4'}`}>
          {project && open && (
            <>
              <p className="truncate text-xs text-ink-soft" title={fileLabel}>
                {unsaved && (
                  <span className="mr-1 text-pink" aria-label="Unsaved changes">
                    ●
                  </span>
                )}
                {fileLabel}
              </p>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-paper shadow-sm transition hover:bg-ink/85"
                  onClick={() => void runSave(save)}
                  title={
                    current?.projectId === project.id
                      ? `Save to ${current.fileName}`
                      : 'Choose where to save'
                  }
                >
                  <Save size={15} /> Save
                </button>
                <button
                  type="button"
                  className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold transition hover:border-ink/25"
                  onClick={() => void runSave(saveAs)}
                >
                  Save as…
                </button>
              </div>
            </>
          )}
          {project && !open && (
            <RailButton
              label={unsaved ? 'Save (unsaved changes)' : 'Save'}
              onClick={() => void runSave(save)}
              dark
            >
              <Save size={17} />
              {unsaved && (
                <span className="absolute top-1 right-1 size-2 rounded-full bg-pink ring-2 ring-surface" />
              )}
            </RailButton>
          )}
          {open ? (
            <button
              type="button"
              className="flex w-full items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold transition hover:border-ink/25"
              onClick={openFile}
            >
              <FolderOpen size={15} /> Open file…
            </button>
          ) : (
            <RailButton label="Open file…" onClick={openFile}>
              <FolderOpen size={17} />
            </RailButton>
          )}
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              void onOpenFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {project && <UndoRedo compact={!open} />}
          <ThemeSwitch compact={!open} />
          {open && <PlanSwitch />}
          {open && <p className="pt-1 text-xs text-ink-soft">v{APP_VERSION}</p>}
        </div>
      </aside>

      <main ref={mainRef} className="min-w-0 flex-1 overflow-auto print:overflow-visible">
        <JumpBanner />
        <Outlet />
      </main>
      {!ownReport && <ReportSidePanel />}
    </div>
  );
}

/** One sidebar entry. In the slim rail only the icon shows; the title becomes a tooltip. */
function NavItem({
  to,
  open,
  title,
  icon,
  count = 0,
  countTitle,
  badge,
  pro = false,
}: {
  to: string;
  open: boolean;
  title: string;
  icon: (active: boolean) => ReactNode;
  /** Something to do (gaps, suggestions): shown in amber. */
  count?: number;
  countTitle?: string;
  /** A neutral number, e.g. how many reports. */
  badge?: number;
  pro?: boolean;
}) {
  return (
    <NavLink
      to={to}
      title={open ? undefined : title}
      aria-label={open ? undefined : title}
      className={({ isActive }) =>
        `relative flex items-center gap-2.5 rounded-xl text-sm transition ${
          open ? 'px-2.5 py-2' : 'justify-center p-2'
        } ${
          isActive
            ? 'bg-surface font-semibold text-ink shadow-[0_1px_2px_rgb(23_24_28/0.06),0_4px_14px_-6px_rgb(182_109_242/0.35)] ring-1 ring-line'
            : 'text-ink-soft hover:bg-surface/70 hover:text-ink'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className="flex size-6 shrink-0 items-center justify-center">{icon(isActive)}</span>
          {open && (
            <span className="min-w-0 flex-1 truncate">
              {title}
              {pro && (
                <span className="ml-1.5 rounded-full bg-brand px-1.5 py-px text-[10px] font-bold text-on-brand">
                  PRO
                </span>
              )}
            </span>
          )}
          {count > 0 &&
            (open ? (
              <span
                className="min-w-5 rounded-full bg-badge px-1.5 text-center text-xs font-bold text-white shadow-xs"
                title={countTitle}
              >
                {count}
              </span>
            ) : (
              <span className="absolute top-1 right-1 size-2 rounded-full bg-badge ring-2 ring-surface" />
            ))}
          {open && count === 0 && badge !== undefined && (
            <span className="min-w-5 rounded-full bg-badge-soft px-1.5 text-center text-xs font-bold text-badge-text">
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

/** The step number in a circle; the current step's circle is filled with the brand gradient. */
function StepNumber({ step, active }: { step: number; active: boolean }) {
  return (
    <span
      className={`flex size-6 items-center justify-center rounded-full font-mono text-xs font-bold ${
        active ? 'bg-brand text-on-brand shadow-sm' : 'bg-ink/5 text-ink-soft'
      }`}
    >
      {step}
    </span>
  );
}

function RailButton({
  label,
  onClick,
  dark = false,
  children,
}: {
  label: string;
  onClick: () => void;
  dark?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`relative flex w-full items-center justify-center rounded-xl p-2 transition ${
        dark ? 'bg-ink text-paper hover:bg-ink/85' : 'text-ink-soft hover:bg-surface hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}
