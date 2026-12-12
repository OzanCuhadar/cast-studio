/**
 * CAST: every event raises questions ("Why did nobody notice?"). The analysis is done
 * when each one is answered by a finding in step 3.
 */
import { X } from 'lucide-react';
import { Link } from 'react-router';
import { InReportButton } from '../../components/InReportButton';
import { CommentButton } from '../../components/CommentButton';
import { LinkChips } from '../../components/LinkChips';
import { Button, Card, Code, EmptyState, TextInput } from '../../components/ui';
import { toggleId } from '../../model/operations';
import { useProject, useProjectStore } from '../../store/projectStore';
import { DraftTag } from '../../components/DraftTag';

export function QuestionsSection() {
  const { questions, events, findings } = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  const remove = useProjectStore((s) => s.removeWithConfirm);
  const eventOptions = events.map((e) => ({ id: e.id, code: e.code, text: e.description }));
  const code = (id: string) => findings.find((f) => f.id === id)?.code ?? '?';

  return (
    <Card
      id="step1-questions"
      title="Questions the analysis must answer"
      description="Each event raises questions, such as “Why did nobody notice?”. Write them down here and answer them with findings in step 3. Use “+ Question” on an event to start."
      actions={
        <Button onClick={() => add('questions', { text: '', eventIds: [] })}>+ Add question</Button>
      }
    >
      {questions.length === 0 && <EmptyState>No questions yet.</EmptyState>}
      <ul className="space-y-3">
        {questions.map((q) => (
          <li key={q.id} data-item={q.id} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Code>{q.code}</Code>
              <TextInput
                aria-label={`${q.code} text`}
                value={q.text}
                placeholder="Why …?"
                onChange={(e) => update('questions', q.id, { text: e.target.value })}
              />
              <span className="inline-flex gap-1">
                <DraftTag itemId={q.id} />
                <CommentButton itemId={q.id} label={q.code} />
                <InReportButton itemId={q.id} label={q.code} />
              </span>
              <Button
                variant="ghost"
                aria-label={`Delete ${q.code}`}
                onClick={() => remove('questions', q.id)}
              >
                <X />
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 pl-14">
              <LinkChips
                label="Raised by"
                options={eventOptions}
                selected={q.eventIds}
                emptyText="add an event first"
                onToggle={(id) => update('questions', q.id, { eventIds: toggleId(q.eventIds, id) })}
              />
              {q.answeredByIds.length > 0 ? (
                <span className="rounded-md bg-ok-bg px-2 py-0.5 text-xs font-semibold text-ok">
                  ✓ Answered by {q.answeredByIds.map(code).join(', ')}
                </span>
              ) : (
                <Link
                  to="/step/3"
                  className="rounded-md bg-check-bg px-2 py-0.5 text-xs font-semibold text-check"
                >
                  ? Open: answer it with a finding in step 3 →
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
