/**
 * The CAST report as a clean page for printing or "Save as PDF" (browser print dialog).
 * Same content as the Markdown export, with the diagram drawn read-only.
 */
import { Printer } from 'lucide-react';
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ReadOnlyDiagram } from '../../components/ReadOnlyDiagram';
import { Button } from '../../components/ui';
import { linkedPassages } from '../../model/evidence';
import { beliefGaps } from '../../model/beliefGaps';
import { beliefText } from '../../model/findingText';
import { findItem } from '../../model/items';
import {
  COMPONENT_KIND_LABEL,
  CONTROL_LEVEL,
  FINDING_CATEGORY,
  LINK_KIND_LABEL,
  LINK_STATUS,
  PRIORITY_LABEL,
  STATUS_LABEL,
  SYSTEMIC_CATEGORY,
  UCA_LABEL,
} from '../../model/labels';
import type { FindingCategory, Project } from '../../model/schema';
import { checkProject } from '../../rules/completeness';
import { useProject } from '../../store/projectStore';
import { STEP_NAMES } from '../../model/labels';
import { APP_NAME_VERSION } from '../../appVersion';
import { draftNote, draftSummary } from '../../model/draftMarks';

const CATEGORIES = Object.keys(FINDING_CATEGORY) as FindingCategory[];

export function PrintReportPage() {
  const project = useProject();
  const navigate = useNavigate();
  const gaps = useMemo(() => checkProject(project), [project]);
  const codes = (ids: string[]) => ids.map((id) => findItem(project, id)?.code ?? '?').join(', ');

  return (
    <div className="light mx-auto max-w-4xl bg-surface p-8 text-sm text-ink print:max-w-none print:p-0">
      <div className="mb-6 flex flex-wrap gap-2 print:hidden">
        <Button variant="primary" onClick={() => window.print()}>
          <Printer /> Print / Save as PDF
        </Button>
        <Button variant="ghost" onClick={() => navigate('/review')}>
          ← Back
        </Button>
        <span className="self-center text-xs text-ink-soft">
          In the print dialog, choose “Save as PDF” to get a PDF file.
        </span>
      </div>

      <h1 className="text-2xl font-bold">{project.name}</h1>
      <p className="mt-1 text-xs text-ink-soft">
        CAST analysis (Causal Analysis based on System Theory) · {APP_NAME_VERSION} ·{' '}
        {new Date().toISOString().slice(0, 10)}
      </p>
      {draftSummary(project) && (
        <p className="mt-1 text-xs text-ink-soft">{draftSummary(project)}</p>
      )}

      <Section title={`1 ${STEP_NAMES[1].full}`}>
        <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1">
          <dt className="font-semibold">System</dt>
          <dd>{project.system.name || '–'}</dd>
          <dt className="font-semibold">Boundary</dt>
          <dd>{project.system.boundary || '–'}</dd>
          <dt className="font-semibold">What happened</dt>
          <dd>{project.system.description || '–'}</dd>
        </dl>
        <Sub title="Losses">
          {project.losses.map((l) => (
            <Line key={l.id} code={l.code} text={l.text} project={project} id={l.id} />
          ))}
        </Sub>
        <Sub title="Hazards">
          {project.hazards.map((h) => (
            <Line
              key={h.id}
              code={h.code}
              text={h.text}
              extra={h.lossIds.length > 0 ? `→ leads to ${codes(h.lossIds)}` : ''}
              project={project}
              id={h.id}
            />
          ))}
        </Sub>
        <Sub title="Safety constraints">
          {project.constraints.map((c) => (
            <Line
              key={c.id}
              code={c.code}
              text={c.text}
              extra={c.hazardIds.length > 0 ? `→ prevents ${codes(c.hazardIds)}` : ''}
              project={project}
              id={c.id}
            />
          ))}
        </Sub>
        <Sub title="Timeline of events">
          {project.events.map((e) => (
            <Line
              key={e.id}
              code={e.code}
              text={`${e.time ? `${e.time} · ` : ''}${e.actor ? `${e.actor}: ` : ''}${e.description}`}
              project={project}
              id={e.id}
            />
          ))}
        </Sub>
        {project.questions.length > 0 && (
          <Sub title="Questions the analysis must answer">
            {project.questions.map((q) => (
              <Line
                key={q.id}
                code={q.code}
                text={q.text}
                extra={
                  q.answeredByIds.length > 0 ? `answered by ${codes(q.answeredByIds)}` : 'OPEN'
                }
                project={project}
                id={q.id}
              />
            ))}
          </Sub>
        )}
      </Section>

      <Section title={`2 ${STEP_NAMES[2].full}`}>
        {project.components.length > 0 ? (
          <div className="h-[28rem] rounded border border-line">
            <ReadOnlyDiagram project={project} interactive={false} />
          </div>
        ) : (
          <p className="text-ink-soft">No control structure yet.</p>
        )}
        <p className="mt-1 text-xs text-ink-soft">
          Solid arrows: control actions. Dashed: feedback. Two-headed dotted: coordination.
          Dash-dot: outside disturbances. Red: did not work at the time of the accident.
        </p>
        {project.links.some((l) => l.status !== 'worked') && (
          <Sub title="Did not work at the time of the accident">
            {project.links
              .filter((l) => l.status !== 'worked')
              .map((l) => (
                <Line
                  key={l.id}
                  id={l.id}
                  project={project}
                  code={l.code}
                  text={l.label || LINK_KIND_LABEL[l.kind]}
                  extra={`${LINK_STATUS[l.status].short}${l.statusNote ? `: ${l.statusNote}` : ''}`}
                />
              ))}
          </Sub>
        )}
      </Section>

      <Section title={`3 ${STEP_NAMES[3].full}`}>
        {project.components.map((c) => {
          const findings = project.findings.filter((f) => f.componentId === c.id);
          return (
            <div key={c.id} className="mt-3 break-inside-avoid">
              <h3 className="font-semibold">
                {c.code} {c.name || 'Unnamed'}{' '}
                <span className="font-normal text-ink-soft">({COMPONENT_KIND_LABEL[c.kind]})</span>
              </h3>
              {findings.length === 0 && <p className="text-ink-soft">No findings yet.</p>}
              {CATEGORIES.map((cat) => {
                const items = findings.filter((f) => f.category === cat);
                if (items.length === 0) return null;
                return (
                  <div key={cat} className="mt-1">
                    <p className="text-xs font-semibold text-ink-soft">
                      {FINDING_CATEGORY[cat].title}
                    </p>
                    {items.map((f) => (
                      <Line
                        key={f.id}
                        code={f.code}
                        text={f.text}
                        extra={[
                          f.ucaType
                            ? `unsafe control action: ${UCA_LABEL[f.ucaType].toLowerCase()}`
                            : '',
                          (f.believed || f.actually) &&
                          f.text !== beliefText(f.believed, f.actually)
                            ? `believed: ${f.believed || '–'}; actually: ${f.actually || '–'}`
                            : '',
                          [...f.linkIds, ...f.eventIds].length > 0
                            ? `about ${codes([...f.linkIds, ...f.eventIds])}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        project={project}
                        id={f.id}
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          );
        })}
        {beliefGaps(project).length > 0 && (
          <div className="mt-3 break-inside-avoid">
            <h3 className="font-semibold">Process model flaws: overview</h3>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-ink">
                  {[
                    'Component',
                    'It believed',
                    'But actually',
                    'Feedback that should have told it',
                  ].map((h) => (
                    <th key={h} className="py-1 pr-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {beliefGaps(project).map((g) => (
                  <tr key={g.findingId} className="border-b border-line align-top">
                    <td className="py-1 pr-2">
                      <span className="font-mono font-bold">{g.code}</span> {g.boxCode} {g.boxName}
                    </td>
                    <td className="py-1 pr-2">{g.believed || '–'}</td>
                    <td className="py-1 pr-2">{g.actually || '–'}</td>
                    <td className="py-1 pr-2">{g.feedback.join(', ') || '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title={`4 ${STEP_NAMES[4].full}`}>
        {project.systemicFactors.map((s) => (
          <Line
            key={s.id}
            code={s.code}
            text={`(${SYSTEMIC_CATEGORY[s.category].title}) ${s.text}`}
            extra={[
              s.findingIds.length > 0 ? `shown by ${codes(s.findingIds)}` : '',
              s.involvedIds.length > 0 ? `involves ${codes(s.involvedIds)}` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
            project={project}
            id={s.id}
          />
        ))}
        {project.assumptions.length > 0 && (
          <>
            <h3 className="mt-3 text-sm font-semibold">Assumptions that turned out false</h3>
            {project.assumptions.map((a) => (
              <Line
                key={a.id}
                code={a.code}
                text={a.text}
                extra={[
                  a.evidence ? `shown false by: ${a.evidence}` : '',
                  a.indicator ? `watch: ${a.indicator}` : '',
                  a.componentIds.length > 0 ? `held by ${codes(a.componentIds)}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
                project={project}
                id={a.id}
              />
            ))}
          </>
        )}
      </Section>

      <Section title={`5 ${STEP_NAMES[5].full}`}>
        {/* On a narrow screen the table scrolls sideways instead of widening the page. */}
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-ink">
                {[
                  'Code',
                  'Recommendation',
                  'Addresses',
                  'Strength',
                  'Priority',
                  'Owner',
                  'Status',
                  'Due',
                ].map((h) => (
                  <th key={h} className="py-1 pr-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {project.recommendations.map((r) => (
                <tr key={r.id} className="border-b border-line align-top">
                  <td className="py-1 pr-2 font-mono font-bold">{r.code}</td>
                  <td className="py-1 pr-2">
                    {r.text}
                    {r.sideEffects && (
                      <span className="block text-ink-soft">New hazards? {r.sideEffects}</span>
                    )}
                    {r.leadingIndicator && (
                      <span className="block text-ink-soft">
                        Leading indicator: {r.leadingIndicator}
                      </span>
                    )}
                    {project.constraints.some((c) => c.id === r.constraintId) && (
                      <span className="block text-ink-soft">
                        Became {project.constraints.find((c) => c.id === r.constraintId)!.code}
                      </span>
                    )}
                  </td>
                  <td className="py-1 pr-2">{codes(r.addressesIds) || '–'}</td>
                  <td className="py-1 pr-2">
                    {r.controlLevel ? CONTROL_LEVEL[r.controlLevel].label : '–'}
                  </td>
                  <td className="py-1 pr-2">{PRIORITY_LABEL[r.priority]}</td>
                  <td className="py-1 pr-2">{r.owner || '–'}</td>
                  <td className="py-1 pr-2">{STATUS_LABEL[r.status]}</td>
                  <td className="py-1 pr-2">{r.dueDate || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Open gaps">
        {gaps.length === 0 ? (
          <p>No gaps found.</p>
        ) : (
          <ul className="list-disc pl-5">
            {gaps.map((g) => (
              <li key={g.key}>
                {g.severity === 'missing' ? '! Missing' : '? Check'} (step {g.step}): {g.message}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 border-b-2 border-ink pb-1 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Sub({ title, children }: { title: string; children: ReactNode[] }) {
  return (
    <div className="mt-3 break-inside-avoid">
      <h3 className="font-semibold">{title}</h3>
      {children.length === 0 ? <p className="text-ink-soft">None yet.</p> : children}
    </div>
  );
}

function Line({
  code,
  text,
  extra,
  project,
  id,
}: {
  code: string;
  text: string;
  extra?: string;
  project: Project;
  id: string;
}) {
  const passages = linkedPassages(project, id);
  const draft = draftNote(findItem(project, id) ?? {});
  return (
    <p className="mt-0.5">
      <span className="mr-1.5 font-mono text-xs font-bold">{code}</span>
      {text}
      {extra && <span className="text-ink-soft"> · {extra}</span>}
      {passages.length > 0 && (
        <span className="text-xs text-ink-soft italic"> (report {passages.join(', ')})</span>
      )}
      {draft && <span className="text-xs font-semibold text-check">{draft}</span>}
    </p>
  );
}
