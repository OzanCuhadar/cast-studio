import { Download, FileText, Image, Printer, Sheet } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { GapList } from '../../components/GapList';
import { Button, Card, PageHeader } from '../../components/ui';
import { ReadOnlyDiagram } from '../../components/ReadOnlyDiagram';
import { recommendationsCsv } from '../../export/csvExport';
import { diagramPicture } from '../../export/diagramImage';
import { downloadBlob, downloadText } from '../../export/download';
import { openComments } from '../../model/comments';
import { findItem } from '../../model/items';
import { projectFileName } from '../../export/jsonIO';
import { buildMarkdownReport } from '../../export/markdownReport';
import { checkProject } from '../../rules/completeness';
import type { CastStep } from '../../rules/completeness';
import { readiness } from '../../rules/readiness';
import { useProject, useProjectStore } from '../../store/projectStore';
import { plural, STEP_NAMES } from '../../model/labels';
import { draftCounts } from '../../model/draftMarks';

const STEP_TITLES = Object.fromEntries(
  Object.entries(STEP_NAMES).map(([step, name]) => [step, name.full]),
) as Record<CastStep, string>;

export function ReviewPage() {
  const project = useProject();
  const navigate = useNavigate();
  const gaps = useMemo(() => checkProject(project), [project]);
  const missing = gaps.filter((g) => g.severity === 'missing').length;
  const fileBase = projectFileName(project).replace(/\.cast\.json$/, '');
  // A hidden copy of the diagram, drawn off screen, for the picture in the Word file.
  const diagramBox = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const exportWord = async () => {
    setBusy(true);
    try {
      const picture =
        diagramBox.current && project.components.length > 0
          ? await diagramPicture(diagramBox.current).catch(() => undefined)
          : undefined;
      // The Word library is large, so it loads only when needed.
      const { buildWordReport } = await import('../../export/wordReport');
      downloadBlob(`${fileBase}-report.docx`, await buildWordReport(project, picture));
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Could not create the Word file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-8">
      <PageHeader
        step="Review & export"
        title="Check the analysis, then export the report"
        description={`${plural(gaps.length, 'gap')} found: ${missing} missing, ${gaps.length - missing} to check. “Missing” means CAST clearly needs something here; “Check” means it is probably incomplete.`}
      />
      <Card
        title="Export the CAST report"
        description="All five steps, the control structure, the report sentences each item is based on, and the open gaps."
      >
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            onClick={() =>
              downloadText(
                projectFileName(project).replace(/\.cast\.json$/, '-report.md'),
                buildMarkdownReport(project),
                'text/markdown',
              )
            }
          >
            <Download /> Markdown (.md)
          </Button>
          <Button onClick={() => void exportWord()} disabled={busy}>
            <FileText /> {busy ? 'Creating…' : 'Word (.docx)'}
          </Button>
          <Button onClick={() => navigate('/print')}>
            <Printer /> Print / Save as PDF
          </Button>
          <Button onClick={() => navigate('/step/2')}>
            <Image /> Diagram as PNG (Step 2)
          </Button>
          <Button
            onClick={() =>
              downloadText(`${fileBase}-actions.csv`, recommendationsCsv(project), 'text/csv')
            }
            disabled={project.recommendations.length === 0}
            title="The recommendations, for Excel or a Jira import"
          >
            <Sheet /> Actions as CSV
          </Button>
        </div>
        <p className="mt-2 text-xs text-ink-soft">
          The Markdown file shows the diagram when opened on GitLab or GitHub. The Word file can be
          copied into your own report template. The CSV lists the recommendations with owner, status
          and due date for Excel or Jira.
        </p>
        <div
          ref={diagramBox}
          aria-hidden
          className="light pointer-events-none fixed top-0 -left-[9999px] h-[800px] w-[1200px] bg-surface"
        >
          <ReadOnlyDiagram project={project} interactive={false} />
        </div>
      </Card>
      <ReadinessCard blameCount={gaps.filter((g) => g.rule === 'blame-language').length} />
      <OpenComments />
      {([1, 2, 3, 4, 5] as CastStep[]).map((step) => (
        <Card
          key={step}
          title={`${step} · ${STEP_TITLES[step]}`}
          actions={
            <Link to={`/step/${step}`} className="text-sm font-semibold text-accent underline">
              Go to step {step} →
            </Link>
          }
        >
          <GapList gaps={gaps.filter((g) => g.step === step)} />
        </Card>
      ))}
    </div>
  );
}

/** How complete the analysis is: one bar, and the checklist per step. */
function ReadinessCard({ blameCount }: { blameCount: number }) {
  const project = useProject();
  const { percent, checks, byStep } = useMemo(() => readiness(project), [project]);
  const drafts = useMemo(() => draftCounts(project), [project]);
  return (
    <Card
      title={`Readiness: ${percent} %`}
      description="A short checklist per CAST step. 100 % means every step has its parts and nothing important is missing."
    >
      <div
        className="h-2.5 overflow-hidden rounded-full bg-mist"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Readiness"
      >
        <div
          className="h-full rounded-full bg-accent transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-5">
        {byStep.map(({ step, done, total }) => (
          <div key={step} className="text-sm">
            <p className="font-semibold">
              {step} · {STEP_TITLES[step]}{' '}
              <span className="font-normal text-ink-soft">
                {done}/{total}
              </span>
            </p>
            <ul className="mt-1 space-y-0.5 text-xs">
              {checks
                .filter((c) => c.step === step)
                .map((c) => (
                  <li key={c.label} className={c.ok ? 'text-ink-soft' : 'font-semibold text-ink'}>
                    {c.ok ? '✓' : '○'} {c.label}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      {drafts.unchecked > 0 && (
        <p className="mt-3 rounded-xl bg-check-bg px-3 py-2 text-sm">
          <span className="font-semibold">
            {plural(drafts.unchecked, 'drafted item')} not checked yet
          </span>{' '}
          ({drafts.ai} by Claude, {drafts.rules} by rules in total). They show “AI draft” or “Rules
          draft” in the steps: read each one, then click “Checked” or edit it. The exports mark them
          as not checked.
        </p>
      )}
      {blameCount > 0 && (
        <p className="mt-3 rounded-xl bg-warm-bg px-3 py-2 text-sm">
          <span className="font-semibold">
            {plural(blameCount, 'item')} use blaming or hindsight words
          </span>{' '}
          (“failed to”, “should have”, “human error”…). CAST asks why actions made sense at the
          time: see the gaps below.
        </p>
      )}
    </Card>
  );
}

/** Review comments nobody has resolved yet, with the item they are on. */
function OpenComments() {
  const project = useProject();
  const resolve = useProjectStore((s) => s.resolveComment);
  const open = openComments(project);
  if (project.comments.length === 0) return null;
  return (
    <Card
      title={'Open comments (' + String(open.length) + ')'}
      description="Review notes from the team. They are saved in the analysis file."
    >
      {open.length === 0 ? (
        <p className="text-sm text-ink-soft">All comments are resolved.</p>
      ) : (
        <ul className="space-y-2">
          {open.map((c) => (
            <li
              key={c.id}
              className="flex items-start gap-2 rounded-xl border border-line p-2 text-sm"
            >
              <span className="shrink-0 rounded-md bg-code-bg px-1.5 py-0.5 font-mono text-xs font-bold text-code">
                {findItem(project, c.itemId)?.code ?? '?'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{c.author}:</span> {c.text}
              </span>
              <Button variant="ghost" onClick={() => resolve(c.id, true)}>
                Resolve
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
