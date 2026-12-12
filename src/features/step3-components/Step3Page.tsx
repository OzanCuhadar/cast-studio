import { X } from 'lucide-react';
import { useMemo } from 'react';
import { InReportButton } from '../../components/InReportButton';
import { CommentButton } from '../../components/CommentButton';
import { Link, useSearchParams } from 'react-router';
import { BlameHint } from '../../components/BlameHint';
import { HintChips } from '../../components/HintChips';
import { GapList } from '../../components/GapList';
import { LinkChips } from '../../components/LinkChips';
import {
  Button,
  Card,
  Code,
  EmptyState,
  Label,
  PageHeader,
  TextArea,
  TextInput,
} from '../../components/ui';
import { nextFindingText } from '../../model/findingText';
import {
  COMPONENT_KIND_LABEL,
  FINDING_CATEGORY,
  HINT_WORDS,
  ISSUES_CONTROL,
  UCA_LABEL,
  categoriesFor,
} from '../../model/labels';
import { toggleId } from '../../model/operations';
import type { CastComponent, Finding, UcaType } from '../../model/schema';
import { NEEDS_FIX, checkProject } from '../../rules/completeness';
import { handbookQuestions, questionAbout } from '../../rules/handbookQuestions';
import { useProject, useProjectStore } from '../../store/projectStore';
import { plural, STEP_NAMES } from '../../model/labels';
import { DraftTag } from '../../components/DraftTag';

const UCA_TYPES = Object.keys(UCA_LABEL) as UcaType[];

export function Step3Page() {
  const project = useProject();
  const [params, setParams] = useSearchParams();
  const gaps = useMemo(() => checkProject(project).filter((g) => g.step === 3), [project]);

  const selected =
    project.components.find((c) => c.id === params.get('component')) ?? project.components[0];

  return (
    <div className="@container mx-auto max-w-6xl p-8">
      <PageHeader
        step="Step 3"
        title={STEP_NAMES[3].full}
        description="Every component in the control structure gets its own analysis. Don’t stop at “they made a mistake”: explain why the behaviour made sense to them at the time."
      />

      {project.components.length === 0 ? (
        <EmptyState>
          There are no components yet.{' '}
          <Link to="/step/2" className="font-semibold underline">
            Draw the control structure
          </Link>{' '}
          first.
        </EmptyState>
      ) : (
        // Component list beside the analysis on wide screens, above it on narrow ones.
        <div className="flex flex-col gap-5 @3xl:flex-row">
          <nav className="shrink-0 space-y-1 @3xl:w-60" aria-label="Components">
            {project.components.map((c) => {
              const count = project.findings.filter((f) => f.componentId === c.id).length;
              const active = c.id === selected?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setParams({ component: c.id })}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition ${
                    active
                      ? 'border-transparent bg-surface font-semibold shadow-[0_4px_14px_-6px_rgb(182_109_242/0.45)] ring-2 ring-focus/60'
                      : 'border-line bg-surface/70 hover:border-ink/25'
                  }`}
                >
                  <span className="truncate">
                    <span className="mr-1.5 font-mono text-xs opacity-70">{c.code}</span>
                    {c.name || 'Unnamed'}
                  </span>
                  <span
                    className={`ml-2 rounded-full px-1.5 text-xs ${count === 0 ? 'bg-check-bg text-check' : 'bg-ink/5'}`}
                    title={count === 0 ? 'No findings yet' : plural(count, 'finding')}
                  >
                    {count === 0 ? '?' : count}
                  </span>
                </button>
              );
            })}
          </nav>
          <div className="min-w-0 flex-1 space-y-5">
            {selected && <ComponentAnalysis component={selected} />}
            <Card title="Gaps in step 3">
              <GapList gaps={gaps} />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function ComponentAnalysis({ component }: { component: CastComponent }) {
  const project = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  const remove = useProjectStore((s) => s.removeWithConfirm);
  const findings = project.findings.filter((f) => f.componentId === component.id);
  // Arrows into or out of this box, with a readable label for the chips.
  const arrows = project.links
    .filter((l) => l.sourceId === component.id || l.targetId === component.id)
    .map((l) => ({ id: l.id, code: l.code, text: l.label }));
  const eventOptions = project.events.map((e) => ({ id: e.id, code: e.code, text: e.description }));
  /** The constraints of the finding's own hazards first: those are the likely violated ones. */
  const constraintsFor = (finding: Finding) => {
    const mine = (c: { hazardIds: string[] }) =>
      c.hazardIds.some((h) => finding.hazardIds.includes(h));
    return [...project.constraints.filter(mine), ...project.constraints.filter((c) => !mine(c))];
  };
  // Equipment gets physical failures instead of process model flaws (it has no beliefs).
  const categories = categoriesFor(
    component.kind,
    findings.map((f) => f.category),
  );

  return (
    <div data-item={component.id} className="@container space-y-4">
      <div className="flex items-center gap-2">
        <Code>{component.code}</Code>
        <h2 className="text-xl font-semibold">{component.name || 'Unnamed'}</h2>
        <span className="text-sm text-ink-soft">· {COMPONENT_KIND_LABEL[component.kind]}</span>
        <span className="ml-auto">
          <span className="inline-flex gap-1">
            <DraftTag itemId={component.id} />
            <CommentButton itemId={component.id} label={component.name} />
            <InReportButton itemId={component.id} label={component.name} />
          </span>
        </span>
      </div>
      {component.kind === 'process' && (
        <p className="rounded-xl bg-mist/70 px-3 py-2 text-sm text-ink-soft">
          This is equipment, so it has no beliefs to be wrong about. Instead of process model flaws,
          look at{' '}
          <span className="font-semibold text-ink">physical failures and missing barriers</span>.
        </p>
      )}
      <HandbookQuestions component={component} />
      {categories.map((category) => {
        const items = findings.filter((f) => f.category === category);
        return (
          <Card
            key={category}
            title={FINDING_CATEGORY[category].title}
            description={<span className="italic">{FINDING_CATEGORY[category].question}</span>}
            actions={
              <Button
                onClick={() =>
                  add('findings', { componentId: component.id, category, text: '', hazardIds: [] })
                }
              >
                + Add
              </Button>
            }
          >
            {items.length === 0 && (
              <HintChips
                hints={HINT_WORDS[category]}
                onPick={(hint) =>
                  add('findings', {
                    componentId: component.id,
                    category,
                    text: `${hint}: `,
                    hazardIds: [],
                  })
                }
              />
            )}
            {items.length === 0 && <EmptyState>Nothing written yet.</EmptyState>}
            <ul className="space-y-3">
              {items.map((finding) => (
                <li key={finding.id} data-item={finding.id} className="space-y-1.5">
                  <div className="flex items-start gap-2">
                    <div className="pt-1.5">
                      <Code>{finding.code}</Code>
                    </div>
                    <div className="flex-1">
                      <TextArea
                        aria-label={`${finding.code} text`}
                        value={finding.text}
                        onChange={(e) => update('findings', finding.id, { text: e.target.value })}
                      />
                      <BlameHint text={finding.text} />
                      {category === 'contribution' && ISSUES_CONTROL.has(component.kind) && (
                        <UcaChips finding={finding} />
                      )}
                      {category === 'processModelFlaw' && (
                        <div className="mt-2 grid gap-2 @lg:grid-cols-2">
                          <div>
                            <Label htmlFor={`${finding.id}-believed`}>It believed…</Label>
                            <TextInput
                              id={`${finding.id}-believed`}
                              placeholder="e.g. the reading on the screen was current"
                              value={finding.believed}
                              onChange={(e) =>
                                update('findings', finding.id, {
                                  believed: e.target.value,
                                  text: nextFindingText(finding, {
                                    believed: e.target.value,
                                    actually: finding.actually,
                                  }),
                                })
                              }
                            />
                          </div>
                          <div>
                            <Label htmlFor={`${finding.id}-actually`}>But actually…</Label>
                            <TextInput
                              id={`${finding.id}-actually`}
                              placeholder="e.g. the reading was 10 minutes old"
                              value={finding.actually}
                              onChange={(e) =>
                                update('findings', finding.id, {
                                  actually: e.target.value,
                                  text: nextFindingText(finding, {
                                    believed: finding.believed,
                                    actually: e.target.value,
                                  }),
                                })
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    <span className="inline-flex gap-1">
                      <DraftTag itemId={finding.id} />
                      <CommentButton itemId={finding.id} label={finding.code} />
                      <InReportButton itemId={finding.id} label={finding.code} />
                    </span>
                    <Button
                      variant="ghost"
                      aria-label={`Delete ${finding.code}`}
                      onClick={() => remove('findings', finding.id)}
                    >
                      <X />
                    </Button>
                  </div>
                  <div className="space-y-1 pl-14">
                    <LinkChips
                      label="Related hazards"
                      options={project.hazards}
                      selected={finding.hazardIds}
                      emptyText="no hazards in step 1"
                      onToggle={(id) =>
                        update('findings', finding.id, {
                          hazardIds: toggleId(finding.hazardIds, id),
                        })
                      }
                    />
                    {NEEDS_FIX.has(category) && (
                      <LinkChips
                        label="Violated constraint"
                        options={constraintsFor(finding)}
                        selected={finding.constraintIds}
                        emptyText="no safety constraints in step 1"
                        onToggle={(id) =>
                          update('findings', finding.id, {
                            constraintIds: toggleId(finding.constraintIds, id),
                          })
                        }
                      />
                    )}
                    <LinkChips
                      label="About control actions and feedback"
                      options={arrows}
                      selected={finding.linkIds}
                      emptyText="none for this component"
                      onToggle={(id) =>
                        update('findings', finding.id, { linkIds: toggleId(finding.linkIds, id) })
                      }
                    />
                    {eventOptions.length > 0 && (
                      <LinkChips
                        label="Events"
                        options={eventOptions}
                        selected={finding.eventIds}
                        emptyText="no events in step 1"
                        onToggle={(id) =>
                          update('findings', finding.id, {
                            eventIds: toggleId(finding.eventIds, id),
                          })
                        }
                      />
                    )}
                    {project.questions.length > 0 && (
                      <LinkChips
                        label="Answers"
                        options={project.questions}
                        selected={project.questions
                          .filter((q) => q.answeredByIds.includes(finding.id))
                          .map((q) => q.id)}
                        emptyText="no questions in step 1"
                        onToggle={(id) => {
                          const q = project.questions.find((x) => x.id === id);
                          if (q) {
                            update('questions', id, {
                              answeredByIds: toggleId(q.answeredByIds, finding.id),
                            });
                          }
                        }}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

/** Which kind of unsafe control action a contribution was (optional, one at most). */
function UcaChips({ finding }: { finding: Finding }) {
  const update = useProjectStore((s) => s.update);
  return (
    <div
      className="mt-2 flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label={`${finding.code} unsafe control action`}
    >
      <span className="text-xs font-semibold text-ink-soft">Unsafe control action:</span>
      {UCA_TYPES.map((t) => {
        const on = finding.ucaType === t;
        return (
          <button
            key={t}
            type="button"
            aria-pressed={on}
            onClick={() => update('findings', finding.id, { ucaType: on ? undefined : t })}
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${
              on
                ? 'bg-badge text-white shadow-xs'
                : 'bg-badge-soft text-badge-text hover:brightness-95'
            }`}
          >
            {UCA_LABEL[t]}
          </button>
        );
      })}
    </div>
  );
}

/**
 * CAST Handbook questions for this kind of box. "Ask" keeps one as an open question of the
 * analysis (answered later by a finding); "+ Finding" starts a finding of the matching kind.
 */
function HandbookQuestions({ component }: { component: CastComponent }) {
  const project = useProject();
  const add = useProjectStore((s) => s.add);
  const questions = handbookQuestions(component.kind);
  if (questions.length === 0) return null;
  const asked = new Set(project.questions.map((q) => q.text.trim()));
  return (
    <details className="rounded-2xl border border-line bg-surface/90 px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold">
        Questions to ask about {component.name || 'this component'}{' '}
        <span className="font-normal text-ink-soft">(CAST Handbook)</span>
      </summary>
      <ul className="mt-2 space-y-1.5">
        {questions.map((q) => {
          const text = questionAbout(component.name, q);
          const isAsked = asked.has(text);
          return (
            <li key={q.text} className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-[1_1_16rem]">{q.text}</span>
              <span className="text-xs text-ink-soft">{FINDING_CATEGORY[q.category].title}</span>
              <Button
                variant="ghost"
                disabled={isAsked}
                title="Keep it as an open question; a finding answers it later"
                onClick={() => add('questions', { text })}
              >
                {isAsked ? '✓ Asked' : 'Ask'}
              </Button>
              <Button
                variant="ghost"
                title={`Start a finding: ${FINDING_CATEGORY[q.category].title}`}
                onClick={() =>
                  add('findings', {
                    componentId: component.id,
                    category: q.category,
                    text: '',
                    hazardIds: [],
                  })
                }
              >
                + Finding
              </Button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
