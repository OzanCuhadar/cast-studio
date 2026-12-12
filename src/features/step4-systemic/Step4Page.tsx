/**
 * Step 4: systemic factors. Each flaw is shown on a mini control structure: point at a flaw
 * to see where it is; click a flaw to focus it, then click boxes or arrows to add or remove
 * them from that flaw.
 */
import { Crosshair, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BlameHint } from '../../components/BlameHint';
import { GapList } from '../../components/GapList';
import { InReportButton } from '../../components/InReportButton';
import { CommentButton } from '../../components/CommentButton';
import { LinkChips } from '../../components/LinkChips';
import { ReadOnlyDiagram } from '../../components/ReadOnlyDiagram';
import {
  Button,
  Card,
  Code,
  EmptyState,
  Label,
  PageHeader,
  Select,
  TextArea,
  TextInput,
} from '../../components/ui';
import { SYSTEMIC_CATEGORY, SYSTEMIC_HINTS } from '../../model/labels';
import { HintChips } from '../../components/HintChips';
import { toggleId } from '../../model/operations';
import type { SystemicCategory } from '../../model/schema';
import { involvedIn } from '../../model/trace';
import { checkProject } from '../../rules/completeness';
import { useProject, useProjectStore } from '../../store/projectStore';
import { STEP_NAMES } from '../../model/labels';
import { DraftTag } from '../../components/DraftTag';

const CATEGORIES = Object.keys(SYSTEMIC_CATEGORY) as SystemicCategory[];

export function Step4Page() {
  const project = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  const remove = useProjectStore((s) => s.removeWithConfirm);
  const gaps = useMemo(() => checkProject(project).filter((g) => g.step === 4), [project]);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);

  const soft = useMemo(() => (hovered ? involvedIn(project, hovered) : null), [project, hovered]);
  const strong = useMemo(() => (focused ? involvedIn(project, focused) : null), [project, focused]);
  const glowOf = (id: string) => (strong?.has(id) ? 'strong' : soft?.has(id) ? 'soft' : undefined);
  const dimOf = (id: string) => !!strong && !strong.has(id) && !soft?.has(id);
  const focusedFactor = project.systemicFactors.find((s) => s.id === focused);

  const structureOptions = [
    ...project.components.map((c) => ({ id: c.id, code: c.code, name: c.name })),
    ...project.links.map((l) => ({ id: l.id, code: l.code, text: l.label })),
  ];

  return (
    <div className="@container mx-auto max-w-7xl p-8">
      <PageHeader
        step="Step 4"
        title={STEP_NAMES[4].full}
        description="Look at the whole system, not one component: problems that span several controllers. Write each as a systemic factor, link it to the findings that show it, and mark where it is in the control structure."
      />
      <div className="grid gap-5 @5xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="min-w-0 space-y-5">
          <Card
            title="Systemic factors"
            actions={
              <Button
                onClick={() =>
                  add('systemicFactors', { category: 'communication', text: '', findingIds: [] })
                }
              >
                + Add systemic factor
              </Button>
            }
          >
            <details className="mb-3 rounded-xl bg-mist/50 px-3 py-2 text-sm">
              <summary className="cursor-pointer font-semibold text-ink-soft">
                Need ideas? Typical systemic factors
              </summary>
              <div className="mt-2 space-y-1">
                {CATEGORIES.map((category) => (
                  <HintChips
                    key={category}
                    label={SYSTEMIC_CATEGORY[category].title}
                    hints={SYSTEMIC_HINTS[category]}
                    onPick={(hint) =>
                      add('systemicFactors', { category, text: `${hint}: `, findingIds: [] })
                    }
                  />
                ))}
              </div>
            </details>
            {project.systemicFactors.length === 0 && (
              <EmptyState>No systemic factors yet.</EmptyState>
            )}
            <ul className="space-y-4">
              {project.systemicFactors.map((factor) => (
                <li
                  key={factor.id}
                  data-item={factor.id}
                  onMouseEnter={() => setHovered(factor.id)}
                  onMouseLeave={() => setHovered(null)}
                  className={`space-y-2 rounded-lg border p-3 transition ${
                    focused === factor.id ? 'border-focus ring-2 ring-focus/50' : 'border-line'
                  }`}
                >
                  {/* flex-wrap: on narrow screens the fields go onto the next line. */}
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="pt-1.5">
                      <Code>{factor.code}</Code>
                    </div>
                    <div className="min-w-0 flex-[1_1_14rem]">
                      <Label htmlFor={`${factor.id}-cat`}>Category</Label>
                      <Select
                        id={`${factor.id}-cat`}
                        value={factor.category}
                        onChange={(e) =>
                          update('systemicFactors', factor.id, {
                            category: e.target.value as SystemicCategory,
                          })
                        }
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {SYSTEMIC_CATEGORY[c].title}
                          </option>
                        ))}
                      </Select>
                      <p className="mt-1 text-xs text-ink-soft">
                        {SYSTEMIC_CATEGORY[factor.category].hint}
                      </p>
                    </div>
                    <div className="min-w-0 flex-[2_1_16rem]">
                      <Label htmlFor={`${factor.id}-text`}>Description</Label>
                      <TextArea
                        id={`${factor.id}-text`}
                        value={factor.text}
                        onChange={(e) =>
                          update('systemicFactors', factor.id, { text: e.target.value })
                        }
                      />
                      <BlameHint text={factor.text} />
                    </div>
                    <Button
                      variant={focused === factor.id ? 'primary' : 'secondary'}
                      aria-pressed={focused === factor.id}
                      onClick={() => setFocused(focused === factor.id ? null : factor.id)}
                      title="Show this systemic factor on the control structure"
                    >
                      <Crosshair /> {focused === factor.id ? 'Focused' : 'Show'}
                    </Button>
                    <span className="inline-flex gap-1">
                      <DraftTag itemId={factor.id} />
                      <CommentButton itemId={factor.id} label={factor.code} />
                      <InReportButton itemId={factor.id} label={factor.code} />
                    </span>
                    <Button
                      variant="ghost"
                      aria-label={`Delete ${factor.code}`}
                      onClick={() => remove('systemicFactors', factor.id)}
                    >
                      <X />
                    </Button>
                  </div>
                  <div className="space-y-1 pl-14">
                    <LinkChips
                      label="Shown by findings"
                      options={project.findings}
                      selected={factor.findingIds}
                      emptyText="no findings in step 3"
                      onToggle={(id) =>
                        update('systemicFactors', factor.id, {
                          findingIds: toggleId(factor.findingIds, id),
                        })
                      }
                    />
                    <LinkChips
                      label="Involves"
                      options={structureOptions}
                      selected={factor.involvedIds}
                      emptyText="no components in step 2"
                      onToggle={(id) =>
                        update('systemicFactors', factor.id, {
                          involvedIds: toggleId(factor.involvedIds, id),
                        })
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          <AssumptionsCard />
          <Card title="Gaps in step 4">
            <GapList gaps={gaps} />
          </Card>
        </div>

        <aside className="@5xl:sticky @5xl:top-4 @5xl:self-start">
          <Card
            title="Where is it in the control structure?"
            description={
              focusedFactor
                ? `Focused on ${focusedFactor.code}. Click a component, control action or feedback to add it to this systemic factor or remove it.`
                : 'Point at a systemic factor to see the components and links it involves. Click “Show” to focus it.'
            }
          >
            {project.components.length === 0 ? (
              <EmptyState>Draw the control structure in step 2 first.</EmptyState>
            ) : (
              <div className="h-96 overflow-hidden rounded-xl border border-line bg-paper/60">
                <ReadOnlyDiagram
                  project={project}
                  glowOf={glowOf}
                  dimOf={dimOf}
                  focusKey={focused}
                  focusIds={strong ? [...strong] : []}
                  onClickItem={(id) => {
                    if (!focusedFactor) return;
                    update('systemicFactors', focusedFactor.id, {
                      involvedIds: toggleId(focusedFactor.involvedIds, id),
                    });
                  }}
                />
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

/** CAST Handbook: assumptions the system relied on that turned out false (often over time). */
function AssumptionsCard() {
  const project = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  const remove = useProjectStore((s) => s.removeWithConfirm);
  const boxes = project.components.map((c) => ({ id: c.id, code: c.code, name: c.name }));
  return (
    <Card
      title="Assumptions that turned out false"
      description="Accidents often happen when something everyone relied on stopped being true, slowly and unnoticed. What was assumed, what showed it was false, and what to watch so the drift is seen next time."
      actions={<Button onClick={() => add('assumptions', { text: '' })}>+ Add assumption</Button>}
    >
      {project.assumptions.length === 0 && (
        <EmptyState>
          No assumptions yet. For example: “The safety operator will always watch the road.”
        </EmptyState>
      )}
      <ul className="space-y-4">
        {project.assumptions.map((a) => (
          <li key={a.id} data-item={a.id} className="space-y-2 rounded-lg border border-line p-3">
            <div className="flex flex-wrap items-start gap-2">
              <div className="pt-6">
                <Code>{a.code}</Code>
              </div>
              <div className="grid min-w-0 flex-1 gap-2 @3xl:grid-cols-3">
                <div>
                  <Label htmlFor={`${a.id}-text`}>What was assumed</Label>
                  <TextArea
                    id={`${a.id}-text`}
                    value={a.text}
                    onChange={(e) => update('assumptions', a.id, { text: e.target.value })}
                  />
                  <BlameHint text={a.text} />
                </div>
                <div>
                  <Label htmlFor={`${a.id}-evidence`}>What showed it was false</Label>
                  <TextArea
                    id={`${a.id}-evidence`}
                    value={a.evidence}
                    onChange={(e) => update('assumptions', a.id, { evidence: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor={`${a.id}-indicator`}>What to watch</Label>
                  <TextInput
                    id={`${a.id}-indicator`}
                    placeholder="e.g. how often a warning is overridden"
                    value={a.indicator}
                    onChange={(e) => update('assumptions', a.id, { indicator: e.target.value })}
                  />
                </div>
              </div>
              <span className="inline-flex gap-1 pt-5">
                <DraftTag itemId={a.id} />
                <CommentButton itemId={a.id} label={a.code} />
                <InReportButton itemId={a.id} label={a.code} />
              </span>
              <Button
                variant="ghost"
                className="mt-5"
                aria-label={`Delete ${a.code}`}
                onClick={() => remove('assumptions', a.id)}
              >
                <X />
              </Button>
            </div>
            <div className="space-y-1 pl-14">
              <LinkChips
                label="Held by"
                options={boxes}
                selected={a.componentIds}
                emptyText="no components in step 2"
                onToggle={(id) =>
                  update('assumptions', a.id, { componentIds: toggleId(a.componentIds, id) })
                }
              />
              <LinkChips
                label="Part of systemic factor"
                options={project.systemicFactors}
                selected={a.systemicFactorIds}
                emptyText="no systemic factors yet"
                onToggle={(id) =>
                  update('assumptions', a.id, {
                    systemicFactorIds: toggleId(a.systemicFactorIds, id),
                  })
                }
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
