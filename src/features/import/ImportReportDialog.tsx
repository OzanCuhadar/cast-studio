/**
 * "Import accident report".
 * - Your own files: read in the browser (nothing is uploaded) and split into numbered
 *   sentences. Then, by mode (Home's "Start CAST" choices):
 *   - "manual" (free): the engineer highlights and links the sentences themselves (Step 1
 *     with the report panel open), or our offline rules draft the CAST.
 *   - "ai" (Pro): Claude drafts the CAST (own API key, or copy & paste in a claude.ai chat).
 *   - none: every way to draft, offline rules included.
 *   A draft opens the check page.
 * - The sample report: the AI analysis demo (scripted, see examples/sampleReport.ts).
 * - The Tempe crash: a real NTSB report with a recorded Claude draft (examples/tempeExample.ts).
 * Both examples are offered only when drafting with AI is the point (not in "manual").
 * With target "current" the reports are added to the open analysis instead (free), and the
 * report panel opens so the engineer can highlight and link sentences themselves.
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/ui';
import { createImportedReportDemo } from '../../examples/sampleReport';
import { createTempeClaudeExample } from '../../examples/tempeExample';
import { readReports } from '../../import/importFiles';
import { ACCEPTED_FILES } from '../../import/readFile';
import { createEmptyProject } from '../../model/operations';
import type { Project } from '../../model/schema';
import { draftOffline } from '../../engine/applyDraft';
import { DraftChooser } from './DraftChooser';
import { useProjectStore } from '../../store/projectStore';
import { useUiStore } from '../../store/uiStore';

/** The AI demo's fake progress. */
const DEMO_STEPS = [
  'Reading the report',
  'Numbering the sentences (1.1, 1.2 …)',
  'Finding losses, hazards and events',
  'Drawing the control structure',
  'Checking the analysis against the report',
];
const DEMO_STEP_MS = 650;

/** The real import's steps. */
const FILE_STEPS = ['Reading the files', 'Numbering the sentences (1.1, 1.2 …)'];
const TEMPE_STEPS = [
  'Reading the NTSB report and numbering its sentences',
  'Opening Claude’s draft',
];

export function DemoBadge() {
  return (
    <span className="rounded-full bg-check-bg px-2 py-0.5 text-[10px] font-bold tracking-wider text-check uppercase">
      Demo
    </span>
  );
}

type Run = { kind: 'files' | 'demo' | 'tempe'; names: string[]; step: number; error?: string };

export function ImportReportDialog({
  onClose,
  target = 'new',
  mode,
}: {
  onClose: () => void;
  /** "new": a new analysis from the report (Home). "current": add it to the open analysis. */
  target?: 'new' | 'current';
  /** With target "new": what happens after the files are read (see above). */
  mode?: 'manual' | 'ai';
}) {
  const openProject = useProjectStore((s) => s.openProject);
  const addReports = useProjectStore((s) => s.addReports);
  const browseReport = useUiStore((s) => s.browseReport);
  /** "current": the names of the reports just added. */
  const [added, setAdded] = useState<string[] | null>(null);
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);
  const [run, setRun] = useState<Run | null>(null);
  /** The new analysis with the imported reports, waiting for "draft" or "just import". */
  const [imported, setImported] = useState<Project | null>(null);

  // Stop the demo's fake progress if the dialog is closed early.
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);

  const importFiles = async (files: File[]) => {
    const names = files.map((f) => f.name);
    setRun({ kind: 'files', names, step: 0 });
    try {
      const reports = await readReports(files);
      setRun({ kind: 'files', names, step: 1 });
      if (target === 'current') {
        addReports(reports);
        setAdded(reports.map((r) => r.name));
        return;
      }
      const name = (names[0] ?? 'Imported report').replace(/\.[^.]+$/, '');
      setRun({ kind: 'files', names, step: 2 });
      setImported({ ...createEmptyProject(name), reports });
    } catch (e) {
      setRun({
        kind: 'files',
        names,
        step: 0,
        error: e instanceof Error ? e.message : 'The files could not be read.',
      });
    }
  };

  const runDemo = () => {
    setRun({ kind: 'demo', names: [], step: 0 });
    DEMO_STEPS.forEach((_, i) => {
      timers.current.push(
        window.setTimeout(
          () => setRun({ kind: 'demo', names: [], step: i + 1 }),
          (i + 1) * DEMO_STEP_MS,
        ),
      );
    });
    timers.current.push(
      window.setTimeout(
        () => {
          openProject(createImportedReportDemo());
          navigate('/check');
        },
        DEMO_STEPS.length * DEMO_STEP_MS + 500,
      ),
    );
  };

  const openTempe = async () => {
    const names = ['har1903.pdf (NTSB, Tempe 2018)'];
    setRun({ kind: 'tempe', names, step: 0 });
    try {
      const project = await createTempeClaudeExample();
      setRun({ kind: 'tempe', names, step: 1 });
      openProject(project);
      navigate('/check');
    } catch (e) {
      setRun({
        kind: 'tempe',
        names,
        step: 0,
        error: e instanceof Error ? e.message : 'The example could not be opened.',
      });
    }
  };

  const steps =
    run?.kind === 'demo' ? DEMO_STEPS : run?.kind === 'tempe' ? TEMPE_STEPS : FILE_STEPS;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-surface p-6 shadow-2xl">
        <h2 id="import-title" className="text-lg font-bold">
          {mode === 'manual'
            ? 'Import document and start CAST'
            : mode === 'ai'
              ? 'Import document and analyze with AI'
              : 'Import accident report'}
        </h2>

        {added ? (
          <div className="mt-3 space-y-3">
            <p className="text-sm font-semibold">✓ Added: {added.join(', ')}</p>
            <p className="text-sm text-ink-soft">
              The report opens on the right. Click a sentence or select text, then use “Link to…” to
              connect it to a box, arrow, hazard or any other item, or “+ New item…” to create one
              from it.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  browseReport();
                  onClose();
                }}
              >
                Highlight it myself →
              </Button>
            </div>
          </div>
        ) : imported && mode === 'manual' ? (
          <div className="mt-3 space-y-3">
            <p className="text-sm font-semibold">
              ✓ {imported.reports.map((r) => r.name).join(', ')}
              {imported.reports[0]?.pdf && ` · ${imported.reports[0].pdf.pages} pages`}
            </p>
            <p className="text-sm text-ink-soft">
              The report opens on the right of Step 1. Click a sentence or select text, then use
              “Link to…” to connect it to a box, arrow, hazard or any other item, or “+ New item…”
              to create one from it. Or let our rules for official reports (NTSB, BFU …) draft the
              CAST for you to check; nothing leaves your computer.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" className="mr-auto" onClick={onClose}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  openProject(draftOffline(imported));
                  navigate('/check');
                }}
              >
                Draft with rules (free)
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  openProject(imported);
                  browseReport();
                  navigate('/step/1');
                }}
              >
                Start highlighting →
              </Button>
            </div>
          </div>
        ) : imported ? (
          <div className="mt-3">
            <p className="mb-3 text-sm font-semibold">
              ✓ {imported.reports.map((r) => r.name).join(', ')}
              {imported.reports[0]?.pdf && ` · ${imported.reports[0].pdf.pages} pages`}
            </p>
            <DraftChooser
              project={imported}
              offline={mode !== 'ai'}
              onDone={(drafted) => {
                openProject(drafted);
                navigate('/check');
              }}
              onSkip={() => {
                openProject(imported);
                navigate('/report');
              }}
            />
          </div>
        ) : !run || run.error ? (
          <>
            <p className="mt-2 text-sm text-ink-soft">
              Choose one or more report files (PDF, Word .docx or text). They are read in your
              browser, split into numbered sentences, and nothing is uploaded. Free for everyone.
              {mode === 'ai' &&
                ' Then Claude drafts the CAST from them, with your own Anthropic API key or in a claude.ai chat.'}
            </p>
            {run?.error && (
              <p
                className="mt-3 rounded-md bg-missing-bg px-3 py-2 text-sm text-missing"
                role="alert"
              >
                ! {run.error}
              </p>
            )}
            {target === 'current' && (
              <p className="mt-2 text-sm text-ink-soft">
                The report is added to this analysis; nothing in it changes.
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => fileInput.current?.click()}>
                Choose files…
              </Button>
              <Button variant="ghost" className="ml-auto" onClick={onClose}>
                Cancel
              </Button>
            </div>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={ACCEPTED_FILES}
              className="hidden"
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = '';
                if (files.length > 0) void importFiles(files);
              }}
            />

            {target === 'new' && mode !== 'manual' && (
              <>
                <div className="mt-6 rounded-xl border border-line bg-mist/50 p-3">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">Try the AI analysis (Pro)</p>
                    <DemoBadge />
                  </div>
                  <p className="mt-1 text-xs text-ink-soft">
                    See how Pro drafts the CAST and checks it against a report, using a built-in
                    sample report about a water tank overflow.
                  </p>
                  <Button className="mt-2" onClick={runDemo}>
                    Use the sample report
                  </Button>
                </div>

                <div className="mt-3 rounded-xl border border-line bg-mist/50 p-3">
                  <p className="text-sm font-semibold">
                    Real report: Tempe crash (drafted by Claude)
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">
                    The NTSB report on the 2018 Uber self-driving test crash, with the CAST draft
                    Claude made from it. Recorded, so it opens without internet or Claude usage.
                  </p>
                  <Button className="mt-2" onClick={() => void openTempe()}>
                    Open the Tempe example
                  </Button>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-ink-soft">
              {run.names.length > 0 ? run.names.join(', ') : 'Sample report'}
            </p>
            <ol className="mt-4 space-y-2" aria-live="polite">
              {steps.map((label, i) => {
                const done = run.step > i;
                const active = run.step === i;
                return (
                  <li key={label} className="flex items-center gap-3 text-sm">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        done
                          ? 'bg-ok text-paper'
                          : active
                            ? 'animate-pulse bg-brand text-white'
                            : 'bg-ink/5 text-ink-soft'
                      }`}
                    >
                      {done ? '✓' : i + 1}
                    </span>
                    <span className={done || active ? 'text-ink' : 'text-ink-soft'}>
                      {label}
                      {active && '…'}
                    </span>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
