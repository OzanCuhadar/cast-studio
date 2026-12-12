import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, Eyebrow } from '../../components/ui';
import { createWaterTankExample } from '../../examples/waterTank';
import { createTempeClaudeExample } from '../../examples/tempeExample';
import { createFromTemplate, TEMPLATES } from '../../examples/templates';
import { PlanComparison } from '../../components/PlanComparison';
import { RecentFilesCard } from './RecentFilesCard';
import { StartCastDialog } from './StartCastDialog';
import { useProjectStore } from '../../store/projectStore';
import { STEP_NAMES } from '../../model/labels';

const STEPS = [
  [STEP_NAMES[1].full, 'Losses, hazards, safety constraints and a timeline of facts.'],
  [STEP_NAMES[2].full, 'Draw who controls whom, with control actions and feedback.'],
  [STEP_NAMES[3].full, 'For each component: responsibilities, process model flaws and context.'],
  [STEP_NAMES[4].full, 'Systemic factors across the whole system, such as missing communication.'],
  [
    STEP_NAMES[5].full,
    'Recommendations, each linked to the finding or systemic factor it addresses.',
  ],
];

export function HomePage() {
  const project = useProjectStore((s) => s.project);
  const openProject = useProjectStore((s) => s.openProject);
  const closeProject = useProjectStore((s) => s.closeProject);
  const navigate = useNavigate();
  const [starting, setStarting] = useState(false);
  const [tempe, setTempe] = useState<'idle' | 'opening' | 'failed'>('idle');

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
              <h2 className="text-lg font-semibold">Start a CAST analysis</h2>
              <p className="mt-1 max-w-xl text-sm text-ink-soft">
                Begin with an empty analysis, or from the accident report: highlight and link its
                sentences yourself, or let Claude draft the CAST for you to check.
              </p>
            </div>
            <Button
              variant="primary"
              onClick={() => {
                if (replaceGuard()) setStarting(true);
              }}
            >
              Start CAST →
            </Button>
          </div>
        </section>
        {starting && <StartCastDialog onClose={() => setStarting(false)} />}

        <div className="md:col-span-2">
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
        </div>

        <div className="md:col-span-2">
          <Card
            title="Start from a template"
            description="A ready-made control structure for a common kind of accident. Adapt the components, control actions and feedback, then add losses, hazards and findings."
          >
            <div className="grid gap-2 sm:grid-cols-3">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (!replaceGuard()) return;
                    openProject(createFromTemplate(t, `${t.title} accident`));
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
            <p className="flex size-8 items-center justify-center rounded-full bg-brand font-mono text-sm font-bold text-on-brand">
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
