import { ShieldCheck, X } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { InReportButton } from '../../components/InReportButton';
import { CommentButton } from '../../components/CommentButton';
import { GapList } from '../../components/GapList';
import { LinkChips } from '../../components/LinkChips';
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
import { constraintFromRecommendation } from '../../model/applyToDesign';
import { CONTROL_LEVEL, PRIORITY_LABEL, STATUS_LABEL } from '../../model/labels';
import { toggleId } from '../../model/operations';
import type { ControlLevel, Priority, RecommendationStatus } from '../../model/schema';
import { checkProject } from '../../rules/completeness';
import { useProject, useProjectStore } from '../../store/projectStore';
import { STEP_NAMES } from '../../model/labels';
import { DraftTag } from '../../components/DraftTag';

export function Step5Page() {
  const project = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  const remove = useProjectStore((s) => s.removeWithConfirm);
  const gaps = useMemo(() => checkProject(project).filter((g) => g.step === 5), [project]);

  // Apply to design: the recommendation becomes a safety constraint in step 1.
  const makeConstraint = (recId: string) => {
    const fields = constraintFromRecommendation(project, recId);
    if (!fields || !fields.text) return;
    const constraintId = add('constraints', fields);
    update('recommendations', recId, { constraintId });
  };

  // A recommendation can fix a systemic factor or a single finding.
  const targets = [...project.systemicFactors, ...project.findings];

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-8">
      <PageHeader
        step="Step 5"
        title={STEP_NAMES[5].full}
        description="Recommend changes to the control structure that would prevent similar losses. Every recommendation must say which finding or systemic factor it addresses, so the chain can be followed back to the loss. Prefer strong recommendations: changing the design beats asking people to be more careful."
      />
      <Card
        title="Recommendations"
        actions={
          <Button
            onClick={() =>
              add('recommendations', { text: '', addressesIds: [], priority: 'medium', owner: '' })
            }
          >
            + Add recommendation
          </Button>
        }
      >
        {project.recommendations.length === 0 && <EmptyState>No recommendations yet.</EmptyState>}
        <ul className="space-y-4">
          {project.recommendations.map((rec) => (
            <li
              key={rec.id}
              data-item={rec.id}
              className="space-y-2 rounded-lg border border-line p-3"
            >
              {/* flex-wrap: on narrow screens priority and owner go onto the next line. */}
              <div className="flex flex-wrap items-start gap-2">
                <div className="pt-1.5">
                  <Code>{rec.code}</Code>
                </div>
                <div className="min-w-0 flex-[3_1_16rem]">
                  <Label htmlFor={`${rec.id}-text`}>Recommendation</Label>
                  <TextArea
                    id={`${rec.id}-text`}
                    value={rec.text}
                    onChange={(e) => update('recommendations', rec.id, { text: e.target.value })}
                  />
                </div>
                <div className="min-w-0 flex-[1_1_8rem]">
                  <Label htmlFor={`${rec.id}-prio`}>Priority</Label>
                  <Select
                    id={`${rec.id}-prio`}
                    value={rec.priority}
                    onChange={(e) =>
                      update('recommendations', rec.id, { priority: e.target.value as Priority })
                    }
                  >
                    {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABEL[p]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="min-w-0 flex-[1_1_10rem]">
                  <Label htmlFor={`${rec.id}-owner`}>Owner</Label>
                  <TextInput
                    id={`${rec.id}-owner`}
                    value={rec.owner}
                    placeholder="Who does it?"
                    onChange={(e) => update('recommendations', rec.id, { owner: e.target.value })}
                  />
                </div>
                <div className="min-w-0 flex-[1_1_8rem]">
                  <Label htmlFor={`${rec.id}-status`}>Status</Label>
                  <Select
                    id={`${rec.id}-status`}
                    value={rec.status}
                    onChange={(e) =>
                      update('recommendations', rec.id, {
                        status: e.target.value as RecommendationStatus,
                      })
                    }
                  >
                    {(Object.keys(STATUS_LABEL) as RecommendationStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="min-w-0 flex-[1_1_9rem]">
                  <Label htmlFor={`${rec.id}-due`}>Due</Label>
                  <TextInput
                    id={`${rec.id}-due`}
                    type="date"
                    value={rec.dueDate}
                    onChange={(e) => update('recommendations', rec.id, { dueDate: e.target.value })}
                  />
                </div>
                <span className="inline-flex gap-1">
                  <DraftTag itemId={rec.id} />
                  <CommentButton itemId={rec.id} label={rec.code} />
                  <InReportButton itemId={rec.id} label={rec.code} />
                </span>
                <Button
                  variant="ghost"
                  aria-label={`Delete ${rec.code}`}
                  onClick={() => remove('recommendations', rec.id)}
                >
                  <X />
                </Button>
              </div>
              <div className="grid gap-2 pl-14 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
                <div>
                  <Label htmlFor={`${rec.id}-level`}>Strength (hierarchy of controls)</Label>
                  <Select
                    id={`${rec.id}-level`}
                    value={rec.controlLevel ?? ''}
                    onChange={(e) =>
                      update('recommendations', rec.id, {
                        controlLevel: (e.target.value || undefined) as ControlLevel | undefined,
                      })
                    }
                  >
                    <option value="">Not set</option>
                    {(Object.keys(CONTROL_LEVEL) as ControlLevel[]).map((l) => (
                      <option key={l} value={l}>
                        {CONTROL_LEVEL[l].label} ({CONTROL_LEVEL[l].hint.toLowerCase()})
                      </option>
                    ))}
                  </Select>
                  {rec.controlLevel && (
                    <p className="mt-1 text-xs font-semibold">
                      {CONTROL_LEVEL[rec.controlLevel].strong ? (
                        <span className="text-ok">Strong recommendation</span>
                      ) : (
                        <span className="text-ink-soft">
                          Weaker recommendation: relies on people
                        </span>
                      )}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor={`${rec.id}-side`}>Could this change create new hazards?</Label>
                  <TextInput
                    id={`${rec.id}-side`}
                    value={rec.sideEffects}
                    placeholder="e.g. The interlock could stop the pump when the tank is low"
                    onChange={(e) =>
                      update('recommendations', rec.id, { sideEffects: e.target.value })
                    }
                  />
                </div>
                <div className="md:col-start-2">
                  <Label htmlFor={`${rec.id}-indicator`}>
                    How will we know it works? (leading indicator)
                  </Label>
                  <TextInput
                    id={`${rec.id}-indicator`}
                    value={rec.leadingIndicator}
                    placeholder="e.g. Stale-data warnings per month; yearly test of the warning"
                    onChange={(e) =>
                      update('recommendations', rec.id, { leadingIndicator: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-14">
                {project.constraints.some((c) => c.id === rec.constraintId) ? (
                  <Link
                    to="/step/1"
                    className="inline-flex items-center gap-1 rounded-full bg-ok-bg px-2.5 py-0.5 text-xs font-semibold text-ok hover:brightness-95"
                    title="This recommendation is now a safety constraint in step 1"
                  >
                    <ShieldCheck className="size-3.5" /> Safety constraint{' '}
                    {project.constraints.find((c) => c.id === rec.constraintId)!.code}
                  </Link>
                ) : (
                  <Button
                    variant="ghost"
                    disabled={!rec.text.trim()}
                    onClick={() => makeConstraint(rec.id)}
                    title="Keep this lesson as a rule: add it as a safety constraint in step 1, linked to the hazards it prevents"
                  >
                    <ShieldCheck /> Make safety constraint
                  </Button>
                )}
              </div>
              <div className="pl-14">
                <LinkChips
                  label="Addresses"
                  options={targets}
                  selected={rec.addressesIds}
                  emptyText="no findings or systemic factors yet"
                  onToggle={(id) =>
                    update('recommendations', rec.id, {
                      addressesIds: toggleId(rec.addressesIds, id),
                    })
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Gaps in step 5">
        <GapList gaps={gaps} />
      </Card>
    </div>
  );
}
