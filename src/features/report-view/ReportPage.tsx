/**
 * The imported report(s), sentence by sentence (free). Each sentence shows which CAST
 * items use it; clicking one opens "Show in report" for that item. Any sentence can
 * become a new CAST item. More reports can be added here.
 */
import { SearchCheck } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { LintedText } from '../../components/LintedText';
import { WORDING_STYLE } from '../../components/wordingStyle';
import { Button, Card, Code, EmptyState, PageHeader } from '../../components/ui';
import { readReports } from '../../import/importFiles';
import { ACCEPTED_FILES } from '../../import/readFile';
import { sectionOf } from '../../import/splitPassages';
import { hasSentenceInfo } from '../../model/evidence';
import { findItem } from '../../model/items';
import type { WordingKind } from '../../rules/blameLinter';
import { critiqueCounts, critiqueReport } from '../../rules/reportCritique';
import { useLayoutStore } from '../../store/layoutStore';
import { useProject, useProjectStore } from '../../store/projectStore';
import { useUiStore } from '../../store/uiStore';
import { TONE_CLASS } from './documentTones';
import type { Tone } from './documentTones';
import { NewItemMenu } from './NewItemMenu';
import { ReportDocument } from './PdfView';
import { SentenceInfo } from './SentenceInfo';

export function ReportPage() {
  const project = useProject();
  const addReports = useProjectStore((s) => s.addReports);
  const openReport = useUiStore((s) => s.openReport);
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  // Report critique: the official report's blame, hindsight, single cause and weak fixes.
  const critique = useLayoutStore((s) => s.critiqueReport);
  const setCritique = useLayoutStore((s) => s.setCritiqueReport);
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  // "Document": the report as it looks (the PDF); "Sentences": the numbered list.
  const [view, setView] = useState<'document' | 'sentences'>('document');
  const [picked, setPicked] = useState<{ reportId: string; passageId: string } | null>(null);
  const flagged = useMemo(
    () =>
      new Map(
        project.reports.map((r) => [
          r.id,
          new Map(critiqueReport(r).map((s) => [s.passageId, s.matches])),
        ]),
      ),
    [project.reports],
  );
  const counts = critiqueCounts(
    [...flagged.values()].flatMap((m) =>
      [...m.entries()].map(([passageId, matches]) => ({ passageId, matches })),
    ),
  );
  const flaggedSentences = [...flagged.values()].reduce((n, m) => n + m.size, 0);

  const usedBy = (reportId: string, passageId: string) =>
    project.evidence
      .filter(
        (e) => e.reportId === reportId && e.passageId === passageId && e.status === 'accepted',
      )
      .map((e) => findItem(project, e.itemId))
      .filter((i) => i !== undefined);

  const onFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setBusy(true);
    try {
      addReports(await readReports(files));
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'The file could not be read.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-8">
      <PageHeader
        step="Report"
        title="The accident report, sentence by sentence"
        description="Every sentence has a number. Green sentences are already used by your CAST analysis. Click an item code to see all sentences about it, or turn any sentence into a new item."
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" disabled={busy} onClick={() => fileInput.current?.click()}>
          {busy ? 'Reading…' : '+ Add report…'}
        </Button>
        <span className="text-xs text-ink-soft">
          PDF, Word (.docx) or text. Read in your browser; nothing is uploaded.
        </span>
        {project.reports.length > 0 && (
          <div className="ml-auto flex gap-1" role="tablist" aria-label="How to show the report">
            {(['document', 'sentences'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={`rounded-full px-3 py-1 text-sm font-semibold transition ${
                  view === v ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5'
                }`}
              >
                {v === 'document' ? 'Document' : 'Sentences'}
              </button>
            ))}
          </div>
        )}
        {project.reports.length > 0 && (
          <Button
            aria-pressed={critique}
            onClick={() => setCritique(!critique)}
            title="Mark blame, hindsight, single-cause and weak-fix wording in the report"
          >
            <SearchCheck /> {critique ? 'Hide critique' : 'Critique the report'}
          </Button>
        )}
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={ACCEPTED_FILES}
          className="hidden"
          onChange={(e) => {
            void onFiles([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
      </div>

      {project.reports.length === 0 && <EmptyState>No report imported yet.</EmptyState>}

      {critique && project.reports.length > 0 && (
        <Card
          title="Report critique"
          description={
            flaggedSentences === 0
              ? 'No blame, hindsight, single-cause or weak-fix wording found.'
              : `${flaggedSentences} sentence(s) use wording that CAST warns about. Treat them as questions: why did it make sense at the time, and what else contributed?`
          }
        >
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {(Object.keys(WORDING_STYLE) as WordingKind[]).map((kind) => (
              <span
                key={kind}
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WORDING_STYLE[kind].mark}`}
              >
                {WORDING_STYLE[kind].label}: {counts[kind]}
              </span>
            ))}
            {view === 'sentences' && (
              <label className="ml-auto flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                <input
                  type="checkbox"
                  checked={onlyFlagged}
                  onChange={(e) => setOnlyFlagged(e.target.checked)}
                />
                Show only flagged sentences
              </label>
            )}
          </div>
        </Card>
      )}

      {view === 'document' &&
        project.reports.map((report) => {
          const marks = critique ? flagged.get(report.id) : undefined;
          const tones = new Map<string, Tone>();
          for (const p of report.passages) {
            if (usedBy(report.id, p.id).length > 0) tones.set(p.id, 'green');
            else if (marks?.has(p.id)) tones.set(p.id, 'orange');
          }
          const passage =
            picked?.reportId === report.id
              ? report.passages.find((p) => p.id === picked.passageId)
              : undefined;
          return (
            <Card
              key={report.id}
              title={report.name}
              description={`${report.passages.length} sentences · ${
                report.passages.filter((p) => tones.get(p.id) === 'green').length
              } used by the CAST analysis${report.pdf ? ` · ${report.pdf.pages} pages` : ''}`}
            >
              <div className="sticky top-0 z-10 -mx-1 mb-3 rounded-xl border border-line bg-surface/95 px-3 py-2 backdrop-blur">
                {passage ? (
                  <div className="flex flex-wrap items-start gap-2 text-sm">
                    <span className="font-mono text-xs font-bold text-ink-soft">
                      {passage.id}
                      {passage.page ? ` · p. ${passage.page}` : ''}
                    </span>
                    <span className="min-w-0 flex-[1_1_20rem]">
                      <LintedText text={passage.text} matches={marks?.get(passage.id) ?? []} />
                    </span>
                    <span className="flex flex-wrap items-center gap-1">
                      {usedBy(report.id, passage.id).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openReport(item.id)}
                          title={`${item.code} ${item.label}: show all its sentences`}
                        >
                          <Code>{item.code}</Code>
                        </button>
                      ))}
                      <NewItemMenu
                        reportId={report.id}
                        passageId={passage.id}
                        text={passage.text}
                      />
                      <Button variant="ghost" onClick={() => setPicked(null)}>
                        Close
                      </Button>
                    </span>
                  </div>
                ) : (
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                    <span className="inline-flex items-center gap-1">
                      <span className={`inline-block h-3 w-5 rounded-sm ${TONE_CLASS.green}`} />
                      Used by the CAST analysis
                    </span>
                    {critique && (
                      <span className="inline-flex items-center gap-1">
                        <span className={`inline-block h-3 w-5 rounded-sm ${TONE_CLASS.orange}`} />
                        Wording CAST warns about
                      </span>
                    )}
                    <span>· Click a sentence to see its number, use it or make a new item.</span>
                  </p>
                )}
              </div>
              <div className="max-h-[75vh] overflow-auto rounded-xl bg-[#eef0f5] dark:bg-[#0b0d12] p-3">
                <ReportDocument
                  report={report}
                  tones={tones}
                  focusId={picked?.reportId === report.id ? picked.passageId : null}
                  onPick={(passageId) => setPicked({ reportId: report.id, passageId })}
                  info={{
                    has: (id) => hasSentenceInfo(project, id, report.id),
                    render: (id) => (
                      <SentenceInfo
                        project={project}
                        reportId={report.id}
                        passageId={id}
                        onShow={openReport}
                      />
                    ),
                  }}
                />
              </div>
            </Card>
          );
        })}

      {view === 'sentences' &&
        project.reports.map((report) => {
          const marks = critique ? flagged.get(report.id) : undefined;
          const visible = report.passages.filter(
            (p) => !critique || !onlyFlagged || marks?.has(p.id),
          );
          const sections = [...new Set(visible.map((p) => sectionOf(p.id)))];
          const used = report.passages.filter((p) => usedBy(report.id, p.id).length > 0).length;
          return (
            <Card
              key={report.id}
              title={report.name}
              description={`${report.passages.length} sentences · ${used} used by the CAST analysis`}
            >
              <div className="space-y-4">
                {sections.map((section) => (
                  <section key={section}>
                    <h3 className="mb-1.5 text-sm font-bold">
                      {section} {report.sectionTitles[section] ?? ''}
                    </h3>
                    <ul className="space-y-1">
                      {visible
                        .filter((p) => sectionOf(p.id) === section)
                        .map((p) => {
                          const items = usedBy(report.id, p.id);
                          return (
                            <li
                              key={p.id}
                              className={`flex flex-wrap items-start gap-2 rounded-md border-l-4 px-2.5 py-1.5 text-sm ${
                                items.length > 0 ? 'border-ok bg-ok-bg' : 'border-transparent'
                              }`}
                            >
                              <span className="w-14 shrink-0 font-mono text-xs font-bold text-ink-soft">
                                {p.id}
                                {items.length > 0 && ' ✓'}
                              </span>
                              <span className="min-w-0 flex-[1_1_16rem]">
                                <LintedText text={p.text} matches={marks?.get(p.id) ?? []} />
                              </span>
                              <span className="flex flex-wrap items-center gap-1">
                                {items.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => openReport(item.id)}
                                    title={`${item.code} ${item.label}: show all its sentences`}
                                  >
                                    <Code>{item.code}</Code>
                                  </button>
                                ))}
                                <NewItemMenu reportId={report.id} passageId={p.id} text={p.text} />
                              </span>
                            </li>
                          );
                        })}
                    </ul>
                  </section>
                ))}
              </div>
            </Card>
          );
        })}
    </div>
  );
}
