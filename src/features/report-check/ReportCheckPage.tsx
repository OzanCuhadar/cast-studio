/**
 * "Check against report": the imported report (left) and the CAST analysis (right).
 * - Hover a mark: it and its partners on the other side get a soft outline.
 * - Click a mark: focus mode. Partners glow strongly, everything else fades.
 *   Click it again, click empty space or press Esc to leave focus mode.
 * - "Why?" explains a mark; the buttons add or dismiss what the check suggests.
 *
 * The check result comes from the draft (offline rules or Claude, see DraftChooser); for
 * the sample report it is scripted (examples/sampleReport.ts). With several reports, one is
 * checked at a time (the same choice as the report side panel); marks, glow and counts are its. "Run check again" brings it
 * up to date: questions whose item was deleted ask again, new report-wording questions are
 * added, and items no report sentence supports any more are listed.
 */
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link } from 'react-router';
import { Splitter } from '../../components/Splitter';
import { Button, EmptyState, Eyebrow } from '../../components/ui';
import { SPLIT_MAX, SPLIT_MIN, useLayoutStore } from '../../store/layoutStore';
import { usePlanStore } from '../../store/planStore';
import { hasItems } from '../../model/navigation';
import { useProject, useProjectStore } from '../../store/projectStore';
import { DraftChooser } from '../import/DraftChooser';
import { DemoBadge } from '../import/ImportReportDialog';
import { PlanComparison } from '../../components/PlanComparison';
import { CastPanel } from './CastPanel';
import { DraftAgainDialog } from './DraftAgainDialog';
import { checkCounts, ghostId, ghostSuggestions, relatedTo } from './highlight';
import type { Highlight, PointerHandlers, Target } from './highlight';
import { ReasoningPanel } from './ReasoningPanel';
import { PassageCard, ReportPanel } from './ReportPanel';
import { hasSentenceInfo, passageMark } from '../../model/evidence';
import { findItem } from '../../model/items';
import { critiqueSuggestions } from '../../engine/applyDraft';
import { SentenceInfo } from '../report-view/SentenceInfo';
import type { Report } from '../../model/schema';
import { MARK_TONE } from '../report-view/documentTones';
import type { Tone } from '../report-view/documentTones';
import { ReportDocument } from '../report-view/PdfView';
import type { TextSelection } from '../report-view/PdfView';
import { PEN_TONE } from '../report-view/documentTones';
import type { Underline } from '../report-view/documentTones';
import { LinkPicker } from '../report-view/LinkPicker';
import { NewItemMenu } from '../report-view/NewItemMenu';
import { PenBar } from '../report-view/PenBar';
import { penMarks, usePen } from '../report-view/penTools';
import { ReportTabs } from '../report-view/ReportTabs';
import { SentenceActions } from '../report-view/SentenceActions';
import { useShownReport } from '../report-view/shownReport';

const same = (a: Target | null, b: Target | null) => a?.type === b?.type && a?.id === b?.id;

function ProCard() {
  const setPlan = usePlanStore((s) => s.setPlan);
  return (
    <div className="mx-auto max-w-3xl p-8">
      <section className="border-brand rounded-2xl p-6 shadow-[0_18px_40px_-20px_rgb(182_109_242/0.45)]">
        <Eyebrow>Pro</Eyebrow>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">AI analysis of your report</h1>
        <p className="mt-2 text-sm text-ink-soft">
          On the free plan you can import reports, read them sentence by sentence, and use “Show in
          report” at every step. Pro adds the AI that reads the report for you:
        </p>
        <div className="mt-4">
          <PlanComparison />
        </div>
        <div className="mt-5 flex items-center gap-3">
          <Button variant="primary" onClick={() => setPlan('pro')}>
            Switch to Pro (demo)
          </Button>
          <span className="text-xs text-ink-soft">No payment: this is a demo switch.</span>
        </div>
      </section>
    </div>
  );
}

/** The report is imported but not drafted yet: draft it here. */
function DraftNow() {
  const project = useProject();
  const openProject = useProjectStore((s) => s.openProject);
  return (
    <div className="mx-auto max-w-2xl p-8">
      <section className="rounded-2xl border border-line bg-surface p-6">
        <Eyebrow>Check against report</Eyebrow>
        <h1 className="mt-1 text-xl font-bold tracking-tight">Draft the CAST from the report</h1>
        <p className="mt-1 mb-4 text-sm text-ink-soft">
          Or keep working by hand: use{' '}
          <Link to="/report" className="font-semibold underline">
            Report
          </Link>{' '}
          and “Show in report” at every step.
        </p>
        <DraftChooser project={project} onDone={openProject} />
      </section>
    </div>
  );
}

/** AI analysis is part of Pro; reports without AI results get a short explanation. */
export function ReportCheckPage() {
  const plan = usePlanStore((s) => s.plan);
  const project = useProject();
  // Drafting is free offline; only the scripted AI demo needs Pro. An analysis that already
  // has items is drafted again from the check view ("Draft again…"), never duplicated.
  if (project.reports.length > 0 && project.suggestions.length === 0 && !hasItems(project))
    return <DraftNow />;
  // The scripted demo's suggestions have no source; they are the Pro preview.
  const demoOnly = project.suggestions.length > 0 && !project.suggestions.some((s) => s.source);
  if (plan === 'free' && demoOnly) return <ProCard />;
  return <CheckView />;
}

/** Who drafted the check: the scripted demo, the offline rules or Claude. */
function DraftedBy() {
  const project = useProject();
  const source = project.suggestions.find((s) => s.source)?.source;
  if (!source) return <DemoBadge />;
  return (
    <span className="rounded-full bg-ink/5 px-2 py-0.5 text-[10px] font-bold tracking-wider text-ink-soft uppercase">
      {source === 'ai'
        ? 'Drafted by Claude · check every item'
        : 'Drafted by rules · check every item'}
    </span>
  );
}

function CheckView() {
  const [draftAgain, setDraftAgain] = useState(false);
  const project = useProject();
  const [report, showReport] = useShownReport(project.reports);
  const reportId = report?.id;
  const [hover, setHover] = useState<Target | null>(null);
  const [pinned, setPinned] = useState<Target | null>(null);
  const [why, setWhy] = useState<Target | null>(null);
  const [scanning, setScanning] = useState(false);
  const recheck = useProjectStore((s) => s.recheck);
  const removeWithConfirm = useProjectStore((s) => s.removeWithConfirm);
  /** What the last "Run check again" found. */
  const [recheckResult, setRecheckResult] = useState<ReturnType<typeof recheck>>(null);
  // The report as the document (the PDF) or as the numbered list of passages.
  const [reportView, setReportView] = useState<'document' | 'sentences'>(
    report?.pdf ? 'document' : 'sentences',
  );
  const scanTimer = useRef<number | undefined>(undefined);
  const splitBox = useRef<HTMLDivElement>(null);
  const split = useLayoutStore((s) => s.checkSplit);
  const setSplit = useLayoutStore((s) => s.setCheckSplit);

  useEffect(() => () => window.clearTimeout(scanTimer.current), []);

  // Esc leaves focus mode.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinned(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const highlight: Highlight = useMemo(
    () => ({
      soft: relatedTo(project, hover, reportId),
      strong: relatedTo(project, pinned, reportId),
    }),
    [project, hover, pinned, reportId],
  );
  const counts = useMemo(() => checkCounts(project, reportId), [project, reportId]);

  /** Another report: what was hovered, focused or explained belongs to the old one. */
  const switchReport = (id: string) => {
    if (id === reportId) return;
    showReport(id);
    setHover(null);
    setPinned(null);
    setWhy(null);
  };

  const handlers: PointerHandlers = {
    onHover: setHover,
    onPin: (target) => {
      const unpin = same(pinned, target);
      setPinned(unpin ? null : target);
      if (unpin) return;
      // Bring the first linked part on the other side into view.
      const links = relatedTo(project, target, reportId);
      const first =
        target.type === 'passage'
          ? [...(links?.items ?? [])].map((id) => `item-${id}`)[0]
          : [...(links?.passages ?? [])].map((id) => `passage-${id}`)[0];
      if (first)
        document.getElementById(first)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
    onWhy: setWhy,
    onClear: () => setPinned(null),
  };

  /** Clicking empty space in a column (not a mark) leaves focus mode. */
  const clearOnEmpty = (e: MouseEvent) => {
    if (e.target === e.currentTarget) setPinned(null);
  };

  if (!report) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <EmptyState>
          This analysis has no imported report. Use{' '}
          <Link to="/" className="font-semibold underline">
            Import report
          </Link>{' '}
          on the home page.
        </EmptyState>
      </div>
    );
  }

  const legend = [
    { n: counts.covered, text: '✓ covered', className: 'bg-ok-bg text-ok' },
    { n: counts.check, text: '? to check', className: 'bg-check-bg text-check' },
    { n: counts.missing, text: '! missing', className: 'bg-missing-bg text-missing' },
    { n: counts.dismissed, text: '– not related', className: 'bg-ink/5 text-ink-soft' },
    {
      n: counts.beyond,
      text: '○ CAST items beyond the report',
      className: 'bg-ink/5 text-ink-soft',
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-line bg-surface/80 px-6 py-3 backdrop-blur">
        <div className="mr-auto">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold">Check against report</h1>
            <DraftedBy />
          </div>
          <p className="text-xs text-ink-soft">
            Point at a mark to see what it is linked to. Click a mark to focus on it.
          </p>
        </div>
        <ul className="flex flex-wrap gap-1.5 text-xs font-semibold">
          {legend.map((l) => (
            <li key={l.text} className={`rounded-full px-2 py-1 ${l.className}`}>
              {l.n} {l.text}
            </li>
          ))}
        </ul>
        <Button
          disabled={scanning}
          onClick={() => {
            setScanning(true);
            setRecheckResult(null);
            scanTimer.current = window.setTimeout(() => {
              setScanning(false);
              setRecheckResult(recheck(critiqueSuggestions(project)));
            }, 900);
          }}
        >
          <RefreshCw className={scanning ? 'animate-spin' : ''} />
          {scanning ? 'Checking…' : 'Run check again'}
        </Button>
        <Button
          onClick={() => setDraftAgain(true)}
          title="Draft the CAST from the report again, without copying what is already there"
        >
          <Sparkles /> Draft again…
        </Button>
      </header>
      {draftAgain && <DraftAgainDialog onClose={() => setDraftAgain(false)} />}

      {recheckResult && (
        <RecheckBanner
          result={recheckResult}
          onShow={(id) => handlers.onPin({ type: 'item', id })}
          onDelete={(id) => {
            const item = findItem(project, id);
            if (item) removeWithConfirm(item.key, id);
            setRecheckResult((r) =>
              r ? { ...r, unsupported: r.unsupported.filter((x) => x !== id) } : r,
            );
          }}
          onClose={() => setRecheckResult(null)}
        />
      )}

      {pinned && (
        <div className="flex items-center gap-3 border-b border-focus/40 bg-focus-bg px-6 py-1.5 text-sm">
          <span className="font-semibold">Focused on {targetName(project, pinned)}</span>
          <span className="text-ink-soft">Linked parts glow, everything else is faded.</span>
          <Button variant="ghost" className="ml-auto" onClick={() => setPinned(null)}>
            <X /> Clear focus (Esc)
          </Button>
        </div>
      )}

      {/* CAST | drag handle | report. The handle squeezes either side (report 20–80 %). */}
      <div
        ref={splitBox}
        className={`flex min-h-0 flex-1 transition-opacity ${scanning ? 'animate-pulse opacity-60' : ''}`}
      >
        <div className="min-h-0 min-w-0 flex-1">
          <CastPanel
            project={project}
            highlight={highlight}
            handlers={handlers}
            reportId={report.id}
            focusKey={pinned ? `${pinned.type}:${pinned.id}` : null}
          />
        </div>
        <Splitter
          label="Resize CAST and report"
          value={split}
          min={SPLIT_MIN}
          max={SPLIT_MAX}
          onDrag={(x) => {
            const box = splitBox.current?.getBoundingClientRect();
            if (box) setSplit(((box.right - x) / box.width) * 100);
          }}
          // Left makes the report on the right wider.
          onKeyStep={(d) => setSplit(split - d * 5)}
          onReset={() => setSplit(50)}
        />
        <div
          className="min-h-0 min-w-0 overflow-auto bg-surface/75 p-5"
          style={{ width: `${split}%` }}
          onClick={clearOnEmpty}
        >
          <div className="mb-4 flex flex-wrap items-end gap-2">
            <div className="mr-auto">
              <Eyebrow>Report</Eyebrow>
              {project.reports.length > 1 ? (
                <ReportTabs
                  reports={project.reports}
                  shownId={report.id}
                  onShow={switchReport}
                  className="mt-1"
                />
              ) : (
                <h2 className="mt-1 text-base font-semibold">{report.name}</h2>
              )}
            </div>
            <div className="flex gap-1" role="tablist" aria-label="How to show the report">
              {(['document', 'sentences'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={reportView === v}
                  onClick={() => setReportView(v)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    reportView === v ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5'
                  }`}
                >
                  {v === 'document' ? 'Document' : 'Sentences'}
                </button>
              ))}
            </div>
          </div>
          {reportView === 'sentences' ? (
            <ReportPanel
              key={report.id}
              project={project}
              report={report}
              highlight={highlight}
              handlers={handlers}
            />
          ) : (
            <DocumentWithCard
              // A new report starts without the old one's selected text.
              key={report.id}
              project={project}
              report={report}
              pinned={pinned}
              highlight={highlight}
              handlers={handlers}
            />
          )}
        </div>
      </div>

      {why && (
        <ReasoningPanel
          project={project}
          target={why}
          reportId={report.id}
          onClose={() => setWhy(null)}
        />
      )}
    </div>
  );
}

/**
 * The report as the document, each passage coloured by its mark. The picked passage (or the
 * first one about the picked CAST item) is outlined, and its card is shown above the document.
 */
function DocumentWithCard({
  project,
  report,
  pinned,
  highlight,
  handlers,
}: {
  project: ReturnType<typeof useProject>;
  report: Report;
  pinned: Target | null;
  highlight: Highlight;
  handlers: PointerHandlers;
}) {
  const tones = useMemo(() => {
    const map = new Map<string, Tone>();
    for (const p of report.passages) {
      const tone = MARK_TONE[passageMark(project, p.id, report.id)];
      if (tone) map.set(p.id, tone);
    }
    return map;
  }, [project, report]);
  const focusId =
    pinned?.type === 'passage'
      ? pinned.id
      : report.passages.find((p) => highlight.strong?.passages.has(p.id))?.id;
  const passage = focusId ? report.passages.find((p) => p.id === focusId) : undefined;
  // Sentences linked to what is hovered or focused: purple in the document.
  const glowIds = useMemo(
    () => new Set([...(highlight.soft?.passages ?? []), ...(highlight.strong?.passages ?? [])]),
    [highlight],
  );
  // The engineer's colours show as a coloured line under the words (the check keeps the colour).
  const underlines = useMemo(() => {
    const map = new Map<string, Underline>();
    for (const h of project.highlights) {
      if (h.reportId === report.id && h.start === undefined)
        map.set(h.passageId, PEN_TONE[h.level]);
    }
    return map;
  }, [project.highlights, report.id]);
  const marks = useMemo(() => penMarks(project, report.id), [project, report.id]);
  const penFor = usePen();
  // Text selected across sentences: link them yourself, also to the pinned item.
  const [selection, setSelection] = useState<TextSelection | null>(null);
  const selected = (selection?.passageIds ?? [])
    .map((id) => report.passages.find((p) => p.id === id))
    .filter((p) => p !== undefined);
  const pinnedItem = pinned?.type === 'item' && findItem(project, pinned.id) ? pinned.id : null;
  // One clicked sentence opens its card (what the draft says); more, or marked words, open
  // the sentence tools.
  const pen = penFor(report.id, (sel) => {
    if (sel && sel.passageIds.length === 1 && !sel.quote) {
      setSelection(null);
      handlers.onPin({ type: 'passage', id: sel.passageIds[0]! });
    } else setSelection(sel);
  });
  return (
    <div>
      <div className="sticky -top-5 z-10 -mx-5 mb-3 space-y-2 bg-surface/95 px-5 py-2 backdrop-blur">
        <PenBar onColour={pen.onColour(selection?.passageIds ?? (passage ? [passage.id] : []))} />
        {selected.length > 0 ? (
          <SentenceActions
            project={project}
            reportId={report.id}
            passages={selected}
            quote={selection?.quote}
            itemId={pinnedItem}
            onShow={(itemId) => handlers.onPin({ type: 'item', id: itemId })}
            onClose={() => setSelection(null)}
          />
        ) : passage ? (
          <ul>
            <PassageCard
              project={project}
              reportId={report.id}
              passage={passage}
              highlight={highlight}
              handlers={handlers}
            />
            <li className="mt-1.5 flex flex-wrap justify-end gap-1.5">
              <LinkPicker
                project={project}
                onPick={(itemId) =>
                  useProjectStore.getState().linkPassages(itemId, report.id, [passage.id])
                }
              />
              <NewItemMenu reportId={report.id} passageId={passage.id} text={passage.text} />
            </li>
          </ul>
        ) : (
          <p className="text-xs text-ink-soft">
            Green: covered by your CAST analysis · orange: check · pink: missing in the diagram.
            Click a sentence to see what the draft says about it; select text across sentences to
            link it yourself (Link to…) or make a new item.
          </p>
        )}
      </div>
      <ReportDocument
        report={report}
        tones={tones}
        focusId={focusId}
        underlines={underlines}
        marks={marks}
        marksAsLine
        onPick={pen.onPick}
        onSelect={pen.onSelect}
        glowIds={selected.length > 0 ? new Set(selection?.passageIds) : glowIds}
        info={{
          has: (id) => hasSentenceInfo(project, id, report.id),
          render: (id) => (
            <SentenceInfo
              project={project}
              reportId={report.id}
              passageId={id}
              onShow={(itemId) => handlers.onPin({ type: 'item', id: itemId })}
            />
          ),
        }}
      />
    </div>
  );
}

/** What "Run check again" found: questions reopened or added, and items left without a sentence. */
function RecheckBanner({
  result,
  onShow,
  onDelete,
  onClose,
}: {
  result: NonNullable<ReturnType<ReturnType<typeof useProjectStore.getState>['recheck']>>;
  onShow: (itemId: string) => void;
  onDelete: (itemId: string) => void;
  onClose: () => void;
}) {
  const project = useProject();
  const { reopened, added, unsupported } = result;
  const nothing = reopened === 0 && added === 0 && unsupported.length === 0;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-mist/60 px-6 py-2 text-sm">
      <span className="font-semibold">Check done.</span>
      {nothing && <span>Everything is up to date.</span>}
      {reopened > 0 && (
        <span>
          {reopened} sentence{reopened === 1 ? '' : 's'} ask again (their item was deleted).
        </span>
      )}
      {added > 0 && (
        <span>
          {added} new question{added === 1 ? '' : 's'} about the report wording.
        </span>
      )}
      {unsupported.length > 0 && (
        <span className="flex flex-wrap items-center gap-1">
          No report sentence supports any more:
          {unsupported.map((id) => (
            <span
              key={id}
              className="inline-flex items-center gap-0.5 rounded-full bg-surface px-1.5"
            >
              <button
                type="button"
                className="font-mono font-semibold underline"
                onClick={() => onShow(id)}
              >
                {findItem(project, id)?.code ?? '?'}
              </button>
              <button
                type="button"
                className="text-xs text-missing"
                aria-label={`Delete ${findItem(project, id)?.code ?? 'item'}`}
                onClick={() => onDelete(id)}
              >
                Delete
              </button>
            </span>
          ))}
        </span>
      )}
      <Button variant="ghost" className="ml-auto" onClick={onClose}>
        <X />
      </Button>
    </div>
  );
}

/** "passage 2.3", "C-2 Tank controller" or "proposed box Shift supervisor". */
function targetName(project: ReturnType<typeof useProject>, target: Target): string {
  if (target.type === 'passage') return `passage ${target.id}`;
  const ghost = ghostSuggestions(project).find((s) => ghostId(s) === target.id);
  if (ghost) return `proposed component ${String(ghost.proposal.fields.name ?? '')}`;
  return findItem(project, target.id)?.code ?? 'item';
}
