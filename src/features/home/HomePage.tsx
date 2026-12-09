import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Upload } from 'lucide-react';
import { Button, Card, Eyebrow, Label, TextInput } from '../../components/ui';
import { createWaterTankExample } from '../../examples/waterTank';
import { createTempeClaudeExample } from '../../examples/tempeExample';
import { createFromTemplate, TEMPLATES } from '../../examples/templates';
import { ImportReportDialog } from '../import/ImportReportDialog';
import { PlanComparison } from '../../components/PlanComparison';
import { RecentFilesCard } from './RecentFilesCard';
import { useProjectStore } from '../../store/projectStore';

const STEPS = [
  ['Basic information', 'Losses, hazards, safety constraints and a timeline of facts.'],
  ['Control structure', 'Draw who controls whom, with control actions and feedback.'],
  ['Component analysis', 'For each box: responsibilities, wrong beliefs and context.'],
  ['Systemic flaws', 'Problems across the whole system, such as missing communication.'],
  ['Improvements', 'Recommendations, each linked to the problem it fixes.'],
];

export function HomePage() {
  const project = useProjectStore((s) => s.project);
  const newProject = useProjectStore((s) => s.newProject);
  const openProject = useProjectStore((s) => s.openProject);
  const closeProject = useProjectStore((s) => s.closeProject);
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [importing, setImporting] = useState(false);
  const [tempe, setTempe] = useState<'idle' | 'opening' | 'failed'>('idle');

  const start = () => {
    newProject(name.trim() || 'Untitled analysis');
    setName('');
    // Step 1 then asks whether to add the accident report now or skip it.
    navigate('/step/1?addReport=1');
  };

  const replaceGuard = () =>
    !project ||
    window.confirm(
      'This replaces the analysis that is open now. Save it as a file first if you want to keep it. Continue?',
    );

  return (
    <div className="mx-auto max-w-4xl p-8 pt-12">
      <Eyebrow>Accident analysis for safety engineers</Eyebrow>
      <h1 className="mt-2 text-4xl leading-tight font-bold tracking-tight md:text-5xl">
        Analyze an accident with <span className="text-brand animate-hue">CAST</span>, step by step.
      </h1>
      <p className="mt-3 max-w-2xl text-ink-soft">
        CAST (Causal Analysis based on System Theory) looks beyond “human error” and asks why the
        system’s controls did not prevent the loss. This tool guides you through its five steps and
        checks your analysis for gaps.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {project && (
          <div className="md:col-span-2">
            <Card
              title={`Continue: ${project.name}`}
              description={`Last changed ${new Date(project.updatedAt).toLocaleString()}. Your work is saved in this browser.`}
              actions={
                <>
                  <Button
                    variant="danger"
                    onClick={() => {
                      if (
                        window.confirm(
                          'Close this analysis? Unsaved work in this browser is removed.',
                        )
                      )
                        closeProject();
                    }}
                  >
                    Close
                  </Button>
                  <Button variant="primary" onClick={() => navigate('/step/1')}>
                    Continue →
                  </Button>
                </>
              }
            >
              <p className="text-sm text-ink-soft">
                {project.losses.length} losses · {project.hazards.length} hazards ·{' '}
                {project.components.length} components · {project.findings.length} findings
              </p>
            </Card>
          </div>
        )}

        <section className="border-brand rounded-2xl p-5 shadow-[0_18px_40px_-22px_rgb(182_109_242/0.5)] md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">Import accident report and create CAST</h2>
                <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[10px] font-bold tracking-wider text-ok uppercase">
                  Free
                </span>
              </div>
              <p className="mt-1 max-w-xl text-sm text-ink-soft">
                Start from the investigation report: highlight its sentences and link them to your
                control structure, hazards and findings, or get a draft CAST analysis to check
                against the report.
              </p>
            </div>
            <Button
              variant="primary"
              onClick={() => {
                if (replaceGuard()) setImporting(true);
              }}
            >
              <Upload /> Import report…
            </Button>
          </div>
        </section>
        {importing && <ImportReportDialog onClose={() => setImporting(false)} />}

        <Card title="New analysis" description="Start an empty CAST analysis.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (replaceGuard()) start();
            }}
          >
            <Label htmlFor="new-name">Name of the accident</Label>
            <div className="flex gap-2">
              <TextInput
                id="new-name"
                placeholder="e.g. Water tank overflow"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Button type="submit" variant="primary">
                Start
              </Button>
            </div>
          </form>
        </Card>

        <Card
          title="Try an example"
          description="A small water-tank overflow, partly analyzed. Or a real NTSB report (the 2018 Uber self-driving test crash in Tempe) with the CAST draft Claude made from it."
        >
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                if (!replaceGuard()) return;
                openProject(createWaterTankExample());
                navigate('/step/1');
              }}
            >
              Open the water tank example
            </Button>
            <Button
              disabled={tempe === 'opening'}
              onClick={async () => {
                if (!replaceGuard()) return;
                setTempe('opening');
                try {
                  openProject(await createTempeClaudeExample());
                  navigate('/check');
                } catch {
                  setTempe('failed');
                }
              }}
            >
              {tempe === 'opening' ? 'Reading the report…' : 'Tempe crash (drafted by Claude)'}
            </Button>
          </div>
          {tempe === 'failed' && (
            <p className="mt-2 text-sm text-missing" role="alert">
              ! The example could not be opened. Reload the page and try again.
            </p>
          )}
        </Card>

        <div className="md:col-span-2">
          <Card
            title="Start from a template"
            description="A ready-made control structure for a common kind of accident. Adapt the boxes and arrows, then add losses, hazards and findings."
          >
            <div className="grid gap-2 sm:grid-cols-3">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (!replaceGuard()) return;
                    openProject(createFromTemplate(t, name.trim() || `${t.title} accident`));
                    navigate('/step/2');
                  }}
                  className="rounded-xl border border-line bg-surface p-3 text-left transition hover:border-accent hover:shadow-sm"
                >
                  <span className="block text-sm font-semibold">{t.title}</span>
                  <span className="mt-0.5 block text-xs text-ink-soft">{t.description}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>

        <div className="md:col-span-2">
          <RecentFilesCard replaceGuard={replaceGuard} />
        </div>
      </div>

      <h2 className="mt-12 mb-3 text-lg font-bold tracking-tight">The five CAST steps</h2>
      <ol className="grid gap-3 md:grid-cols-5">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="rounded-2xl border border-line/80 bg-surface/80 p-3 shadow-xs">
            <p className="flex size-8 items-center justify-center rounded-full bg-brand font-mono text-sm font-bold text-white">
              {i + 1}
            </p>
            <p className="mt-2 text-sm font-semibold">{title}</p>
            <p className="mt-1 text-xs text-ink-soft">{text}</p>
          </li>
        ))}
      </ol>

      <h2 className="mt-12 mb-3 text-lg font-bold tracking-tight">Free and Pro</h2>
      <PlanComparison />
    </div>
  );
}
