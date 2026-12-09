/** Left side of the check page: the imported report, split into numbered, marked passages. */
import { useState } from 'react';
import { Button } from '../../components/ui';
import { findItem } from '../../model/items';
import { linkedItems, passageMark, suggestionsFor } from '../../model/evidence';
import type { Passage, Project, Report } from '../../model/schema';
import { useProjectStore } from '../../store/projectStore';
import { glowLevel, isDimmed } from './highlight';
import type { Highlight, PointerHandlers, Target } from './highlight';
import { DIM, PASSAGE_MARK, glowClass } from './markStyles';
import { MarkChip, WhyButton } from './marks';

export function ReportPanel({
  project,
  report,
  highlight,
  handlers,
}: {
  project: Project;
  report: Report;
  highlight: Highlight;
  handlers: PointerHandlers;
}) {
  const sections = [...new Set(report.passages.map((p) => p.id.split('.')[0] ?? ''))];

  return (
    <div className="space-y-6">
      {sections.map((section) => (
        <section key={section}>
          <h3 className="mb-2 text-xs font-bold tracking-wider text-ink-soft uppercase">
            {section} {report.sectionTitles[section] ?? ''}
          </h3>
          <ul className="space-y-2">
            {report.passages
              .filter((p) => p.id.split('.')[0] === section)
              .map((passage) => (
                <PassageCard
                  key={passage.id}
                  project={project}
                  reportId={report.id}
                  passage={passage}
                  highlight={highlight}
                  handlers={handlers}
                />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const codeOf = (project: Project, id: string) => findItem(project, id)?.code ?? '?';

/** One passage with its mark, the items that use it and the open AI suggestions on it. */
export function PassageCard({
  project,
  reportId,
  passage,
  highlight,
  handlers,
}: {
  project: Project;
  reportId: string;
  passage: Passage;
  highlight: Highlight;
  handlers: PointerHandlers;
}) {
  const applySuggestion = useProjectStore((s) => s.applySuggestion);
  const dismissSuggestion = useProjectStore((s) => s.dismissSuggestion);
  const reopenSuggestion = useProjectStore((s) => s.reopenSuggestion);
  const unlinkSentence = useProjectStore((s) => s.unlinkSentence);
  const relinkSentence = useProjectStore((s) => s.relinkSentence);
  const [problem, setProblem] = useState<string | null>(null);
  const mark = passageMark(project, passage.id, reportId);
  const style = PASSAGE_MARK[mark];
  const suggestions = suggestionsFor(project, passage.id, reportId);
  const open = suggestions.filter((s) => s.status === 'open');
  const items = linkedItems(project, passage.id, reportId);
  const add = (id: string) => setProblem(applySuggestion(id));
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  const target: Target = { type: 'passage', id: passage.id };
  const glow = glowLevel(highlight, 'passages', passage.id);
  const dim = isDimmed(highlight, 'passages', passage.id);
  return (
    <li
      id={`passage-${passage.id}`}
      onMouseEnter={() => handlers.onHover(target)}
      onMouseLeave={() => handlers.onHover(null)}
      onClick={() => handlers.onPin(target)}
      className={`cursor-pointer py-2.5 pr-3 pl-4 transition duration-150 ${style.row} ${glowClass(
        glow,
      )} ${dim ? DIM : ''}`}
    >
      <div className="flex items-start gap-3">
        <MarkChip mark={mark} label={passage.id} />
        <p className="flex-1 text-sm leading-relaxed">{passage.text}</p>
        {mark !== 'none' && (
          <WhyButton
            label={`Why is passage ${passage.id} marked ${style.word}?`}
            onClick={() => handlers.onWhy(target)}
          />
        )}
      </div>

      {mark !== 'none' && (
        <p className="mt-1.5 pl-14 text-xs font-semibold text-ink-soft">
          {style.icon} {style.word}
          {items.length > 0 && (
            <span className="font-normal text-ink-soft">
              {' '}
              · used by {items.map((id) => codeOf(project, id)).join(', ')}
            </span>
          )}
        </p>
      )}

      {open.map((s) => (
        <div
          key={s.id}
          className="mt-2 ml-14 flex flex-wrap items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="text-xs font-semibold text-ink">{s.title}</span>
          <span className="flex-1" />
          {s.severity === 'missing' ? (
            <>
              <Button variant="primary" onClick={() => add(s.id)}>
                + Add to diagram
              </Button>
              <Button onClick={() => dismissSuggestion(s.id)}>Dismiss</Button>
            </>
          ) : (
            <>
              <Button onClick={() => dismissSuggestion(s.id)}>Not related</Button>
              <Button variant="primary" onClick={() => add(s.id)}>
                + Add to CAST
              </Button>
            </>
          )}
        </div>
      ))}

      {mark === 'covered' && (
        <div className="mt-2 ml-14 flex justify-end" onClick={stop}>
          <Button
            variant="ghost"
            title="The analysis should not use this sentence. Its items stay; Run check again lists items left without a sentence."
            onClick={() => unlinkSentence(reportId, passage.id)}
          >
            Not related
          </Button>
        </div>
      )}
      {mark === 'dismissed' && (
        <div className="mt-2 ml-14 flex justify-end" onClick={stop}>
          <Button
            variant="ghost"
            onClick={() => {
              suggestions
                .filter((s) => s.status === 'dismissed')
                .forEach((s) => reopenSuggestion(s.id));
              relinkSentence(reportId, passage.id);
            }}
          >
            Reopen
          </Button>
        </div>
      )}
      {problem && (
        <p
          className="mt-2 ml-14 rounded-md bg-missing-bg px-2 py-1 text-xs text-missing"
          role="alert"
        >
          ! {problem}
        </p>
      )}
    </li>
  );
}
