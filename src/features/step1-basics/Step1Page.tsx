import { X } from 'lucide-react';
import { useMemo } from 'react';
import { InReportButton } from '../../components/InReportButton';
import { CommentButton } from '../../components/CommentButton';
import { QuestionsSection } from './QuestionsSection';
import { AddReportCard } from './AddReportCard';
import { BlameHint } from '../../components/BlameHint';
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
import { toggleId } from '../../model/operations';
import { checkProject } from '../../rules/completeness';
import { useProject, useProjectStore } from '../../store/projectStore';
import { STEP_NAMES } from '../../model/labels';
import { DraftTag } from '../../components/DraftTag';

export function Step1Page() {
  const project = useProject();
  const gaps = useMemo(() => checkProject(project).filter((g) => g.step === 1), [project]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-8">
      <PageHeader
        step="Step 1"
        title={STEP_NAMES[1].full}
        description="Define the system and its boundary, what was lost, the hazardous states that led to it, the safety constraints that should have prevented them, and what happened, as facts without blame."
      />
      <AddReportCard />
      <JumpBar />
      <SystemSection />
      <LossesSection />
      <HazardsSection />
      <ConstraintsSection />
      <TimelineSection />
      <QuestionsSection />
      <Card title="Gaps in step 1">
        <GapList gaps={gaps} />
      </Card>
    </div>
  );
}

function SystemSection() {
  const { system } = useProject();
  const updateSystem = useProjectStore((s) => s.updateSystem);
  return (
    <Card
      id="step1-system"
      title="System and boundary"
      description="What is the system, and what is inside the analysis? Everything you analyze should be inside this boundary."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <Label htmlFor="sys-name">System name</Label>
          <TextInput
            id="sys-name"
            value={system.name}
            onChange={(e) => updateSystem({ name: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="sys-boundary">System boundary</Label>
          <TextInput
            id="sys-boundary"
            placeholder="Which parts, people and organizations are included?"
            value={system.boundary}
            onChange={(e) => updateSystem({ boundary: e.target.value })}
          />
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="sys-desc">What happened (short description)</Label>
          <TextArea
            id="sys-desc"
            rows={3}
            value={system.description}
            onChange={(e) => updateSystem({ description: e.target.value })}
          />
          <BlameHint text={system.description} />
        </div>
      </div>
    </Card>
  );
}

function LossesSection() {
  const { losses } = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  const remove = useProjectStore((s) => s.removeWithConfirm);
  return (
    <Card
      id="step1-losses"
      title="Losses"
      description="What was lost? For example loss of life or injury, damage to equipment or the environment, or loss of the mission."
      actions={<Button onClick={() => add('losses', { text: '' })}>+ Add loss</Button>}
    >
      {losses.length === 0 && <EmptyState>No losses yet.</EmptyState>}
      <ul className="space-y-2">
        {losses.map((loss) => (
          <li key={loss.id} data-item={loss.id} className="flex items-center gap-2">
            <Code>{loss.code}</Code>
            <TextInput
              aria-label={`${loss.code} text`}
              value={loss.text}
              placeholder="Describe the loss"
              onChange={(e) => update('losses', loss.id, { text: e.target.value })}
            />
            <span className="inline-flex gap-1">
              <DraftTag itemId={loss.id} />
              <CommentButton itemId={loss.id} label={loss.code} />
              <InReportButton itemId={loss.id} label={loss.code} />
            </span>
            <Button
              variant="ghost"
              aria-label={`Delete ${loss.code}`}
              onClick={() => remove('losses', loss.id)}
            >
              <X />
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function HazardsSection() {
  const { hazards, losses } = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  const remove = useProjectStore((s) => s.removeWithConfirm);
  return (
    <Card
      id="step1-hazards"
      title="Hazards"
      description="A hazard is the dangerous system state just before the loss. Link each hazard to the losses it can lead to."
      actions={
        <Button onClick={() => add('hazards', { text: '', lossIds: [] })}>+ Add hazard</Button>
      }
    >
      {hazards.length === 0 && <EmptyState>No hazards yet.</EmptyState>}
      <ul className="space-y-3">
        {hazards.map((hazard) => (
          <li key={hazard.id} data-item={hazard.id} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Code>{hazard.code}</Code>
              <TextInput
                aria-label={`${hazard.code} text`}
                value={hazard.text}
                placeholder="Describe the hazardous state"
                onChange={(e) => update('hazards', hazard.id, { text: e.target.value })}
              />
              <span className="inline-flex gap-1">
                <DraftTag itemId={hazard.id} />
                <CommentButton itemId={hazard.id} label={hazard.code} />
                <InReportButton itemId={hazard.id} label={hazard.code} />
              </span>
              <Button
                variant="ghost"
                aria-label={`Delete ${hazard.code}`}
                onClick={() => remove('hazards', hazard.id)}
              >
                <X />
              </Button>
            </div>
            <div className="pl-14">
              <LinkChips
                label="Leads to"
                options={losses}
                selected={hazard.lossIds}
                emptyText="add a loss first"
                onToggle={(id) =>
                  update('hazards', hazard.id, { lossIds: toggleId(hazard.lossIds, id) })
                }
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ConstraintsSection() {
  const { constraints, hazards } = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  const remove = useProjectStore((s) => s.removeWithConfirm);
  return (
    <Card
      id="step1-constraints"
      title="Safety constraints"
      description="A safety constraint is the rule that prevents a hazard. Link each one to the hazards it prevents."
      actions={
        <Button onClick={() => add('constraints', { text: '', hazardIds: [] })}>
          + Add constraint
        </Button>
      }
    >
      {constraints.length === 0 && <EmptyState>No safety constraints yet.</EmptyState>}
      <ul className="space-y-3">
        {constraints.map((constraint) => (
          <li key={constraint.id} data-item={constraint.id} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Code>{constraint.code}</Code>
              <TextInput
                aria-label={`${constraint.code} text`}
                value={constraint.text}
                placeholder="The system must …"
                onChange={(e) => update('constraints', constraint.id, { text: e.target.value })}
              />
              <span className="inline-flex gap-1">
                <DraftTag itemId={constraint.id} />
                <CommentButton itemId={constraint.id} label={constraint.code} />
                <InReportButton itemId={constraint.id} label={constraint.code} />
              </span>
              <Button
                variant="ghost"
                aria-label={`Delete ${constraint.code}`}
                onClick={() => remove('constraints', constraint.id)}
              >
                <X />
              </Button>
            </div>
            <div className="pl-14">
              <LinkChips
                label="Prevents"
                options={hazards}
                selected={constraint.hazardIds}
                emptyText="add a hazard first"
                onToggle={(id) =>
                  update('constraints', constraint.id, {
                    hazardIds: toggleId(constraint.hazardIds, id),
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

function TimelineSection() {
  const { events } = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  const remove = useProjectStore((s) => s.removeWithConfirm);
  return (
    <Card
      id="step1-timeline"
      title="Timeline of events"
      description="What happened, in order. Only facts: no conclusions and no blame."
      actions={
        <Button onClick={() => add('events', { time: '', actor: '', description: '' })}>
          + Add event
        </Button>
      }
    >
      {events.length === 0 && <EmptyState>No events yet.</EmptyState>}
      {/* @container: the row lays out by the card's width, not the window's (the sidebar takes space). */}
      <ul className="@container space-y-3">
        {events.map((event) => (
          <li key={event.id} data-item={event.id} className="flex items-start gap-2">
            <div className="pt-1.5">
              <Code>{event.code}</Code>
            </div>
            {/* Wide card: one row. Medium: time and actor above the description. Narrow: stacked. */}
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 @md:grid-cols-2 @2xl:grid-cols-[8rem_11rem_minmax(0,1fr)]">
              <TextInput
                aria-label={`${event.code} time`}
                placeholder="Time"
                value={event.time}
                onChange={(e) => update('events', event.id, { time: e.target.value })}
              />
              <TextInput
                aria-label={`${event.code} actor`}
                placeholder="Who or what"
                value={event.actor}
                onChange={(e) => update('events', event.id, { actor: e.target.value })}
              />
              <div className="@md:col-span-2 @2xl:col-span-1">
                <TextArea
                  aria-label={`${event.code} description`}
                  placeholder="What happened"
                  value={event.description}
                  onChange={(e) => update('events', event.id, { description: e.target.value })}
                />
                <BlameHint text={event.description} />
              </div>
            </div>
            <Button
              variant="ghost"
              title="Add a question this event raises"
              onClick={() => add('questions', { text: '', eventIds: [event.id] })}
            >
              + Question
            </Button>
            <span className="inline-flex gap-1">
              <DraftTag itemId={event.id} />
              <CommentButton itemId={event.id} label={event.code} />
              <InReportButton itemId={event.id} label={event.code} />
            </span>
            <Button
              variant="ghost"
              aria-label={`Delete ${event.code}`}
              onClick={() => remove('events', event.id)}
            >
              <X />
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Step 1 is long; this bar jumps to each part and shows how many items it has. */
function JumpBar() {
  const p = useProject();
  const parts: [string, string, number | null][] = [
    ['step1-system', 'System', null],
    ['step1-losses', 'Losses', p.losses.length],
    ['step1-hazards', 'Hazards', p.hazards.length],
    ['step1-constraints', 'Safety constraints', p.constraints.length],
    ['step1-timeline', 'Timeline', p.events.length],
    ['step1-questions', 'Questions', p.questions.length],
  ];
  return (
    <nav
      aria-label="Parts of step 1"
      className="sticky top-0 z-10 -mx-2 flex flex-wrap gap-1.5 rounded-2xl bg-paper/85 px-2 py-2 backdrop-blur"
    >
      {parts.map(([id, label, n]) => (
        <button
          key={id}
          type="button"
          onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })}
          className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold shadow-xs transition hover:border-ink/25"
        >
          {label}
          {n !== null && (
            <span className="bg-badge-soft ml-1.5 rounded-full px-1.5 text-badge-text">{n}</span>
          )}
        </button>
      ))}
    </nav>
  );
}
