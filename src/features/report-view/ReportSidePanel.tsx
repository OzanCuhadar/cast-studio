/**
 * "Show in report": every sentence of the imported reports about one CAST item,
 * ranked by our own engine (engine/relevance.ts) as Important / Maybe / Mentioned.
 * The engineer decides; each decision also teaches the ranking.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { X } from 'lucide-react';
import { Splitter } from '../../components/Splitter';
import { Button, Code, Eyebrow } from '../../components/ui';
import { SIDE_PANEL_MAX, SIDE_PANEL_MIN, useLayoutStore } from '../../store/layoutStore';
import { rankPassages } from '../../engine/relevance';
import type { RankedPassage, RelevanceLevel } from '../../engine/relevance';
import { hasSentenceInfo } from '../../model/evidence';
import { findItem } from '../../model/items';
import type { Project } from '../../model/schema';
import { useProjectStore } from '../../store/projectStore';
import { useUiStore } from '../../store/uiStore';
import { HighlightedText } from './HighlightedText';
import { LEVEL_TONE, TONE_CLASS } from './documentTones';
import type { Tone } from './documentTones';
import { LEVEL_STYLE, LEVELS } from './levelStyles';
import { ReportDocument } from './PdfView';
import { SentenceInfo } from './SentenceInfo';
import { NewItemMenu } from './NewItemMenu';

/** Rendered by the Layout next to every page; shows nothing while closed. */
export function ReportSidePanel() {
  const itemId = useUiStore((s) => s.reportItemId);
  const project = useProjectStore((s) => s.project);
  if (!itemId || !project) return null;
  return <PanelBody key={itemId} project={project} itemId={itemId} />;
}

function PanelBody({ project, itemId }: { project: Project; itemId: string }) {
  const close = useUiStore((s) => s.closeReport);
  const width = useLayoutStore((s) => s.sidePanelWidth);
  const setWidth = useLayoutStore((s) => s.setSidePanelWidth);
  const [view, setView] = useState<'sentences' | 'full'>('sentences');
  const [focus, setFocus] = useState<string | null>(null);
  const [showNotRelevant, setShowNotRelevant] = useState(false);
  const item = findItem(project, itemId);
  const ranked = useMemo(() => rankPassages(project, itemId), [project, itemId]);

  // The full report is a document: give it room when there is space on the screen.
  const showFull = () => {
    setView('full');
    if (width < 600 && window.innerWidth >= 1280) setWidth(Math.min(680, window.innerWidth / 2));
  };

  return (
    <aside
      className="fixed inset-y-0 right-0 z-40 flex bg-surface/95 shadow-2xl backdrop-blur-xl xl:static xl:z-auto xl:shrink-0 xl:shadow-none print:hidden"
      style={{ width: `min(${width}px, 100%)` }}
      aria-label="Show in report"
    >
      {/* Drag the left edge to make the panel wider or narrower. */}
      <Splitter
        label="Resize the report panel"
        value={width}
        min={SIDE_PANEL_MIN}
        max={SIDE_PANEL_MAX}
        onDrag={(x) => setWidth(window.innerWidth - x)}
        onKeyStep={(d) => setWidth(width - d * 40)}
        onReset={() => setWidth(416)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-line p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Eyebrow>In the report</Eyebrow>
              {item ? (
                <h2 className="mt-1 flex items-center gap-2 font-semibold">
                  <Code>{item.code}</Code>
                  <span className="truncate">{item.label || 'Unnamed'}</span>
                </h2>
              ) : (
                <h2 className="mt-1 font-semibold">This item was deleted</h2>
              )}
            </div>
            <Button variant="ghost" onClick={close} aria-label="Close Show in report">
              <X />
            </Button>
          </div>
          {project.reports.length > 0 && (
            <div className="mt-3 flex gap-1" role="tablist">
              {(['sentences', 'full'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => (v === 'full' ? showFull() : setView(v))}
                  className={`rounded-full px-3 py-1 text-sm font-semibold transition ${
                    view === v ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5'
                  }`}
                >
                  {v === 'sentences' ? 'Related sentences' : 'Full report'}
                </button>
              ))}
            </div>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-auto p-4">
          {project.reports.length === 0 ? (
            <NoReport />
          ) : !item ? null : view === 'sentences' ? (
            <SentencesView
              ranked={ranked}
              itemId={itemId}
              showNotRelevant={showNotRelevant}
              onToggleNotRelevant={() => setShowNotRelevant((v) => !v)}
              onShowInFull={(passageId) => {
                setFocus(passageId);
                showFull();
              }}
            />
          ) : (
            <FullReportView
              project={project}
              ranked={ranked}
              focus={focus}
              onFocus={setFocus}
              itemId={itemId}
              componentId={item.key === 'components' ? itemId : undefined}
            />
          )}
        </div>
      </div>
    </aside>
  );
}

function NoReport() {
  return (
    <div className="space-y-3 text-sm text-ink-soft">
      <p>This analysis has no imported report yet.</p>
      <p>Import the accident report to see every sentence about this item, ranked by importance.</p>
      <Link to="/report" className="inline-block font-semibold text-accent underline">
        Go to Report → Add report…
      </Link>
    </div>
  );
}

function SentencesView({
  ranked,
  itemId,
  showNotRelevant,
  onToggleNotRelevant,
  onShowInFull,
}: {
  ranked: RankedPassage[];
  itemId: string;
  showNotRelevant: boolean;
  onToggleNotRelevant: () => void;
  onShowInFull: (passageId: string) => void;
}) {
  const markImportant = useProjectStore((s) => s.markImportant);
  const markNotRelevant = useProjectStore((s) => s.markNotRelevant);
  const unlink = useProjectStore((s) => s.unlinkPassage);
  const count = (level: RelevanceLevel) => ranked.filter((r) => r.level === level).length;

  if (ranked.length === 0) {
    return (
      <p className="text-sm text-ink-soft">
        No sentence in the report shares words with this item. Use “Full report” to read it and link
        sentences yourself.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-1.5 text-xs font-semibold">
        {LEVELS.map((level) => (
          <li key={level} className={`rounded-full px-2 py-0.5 ${LEVEL_STYLE[level].chip}`}>
            {LEVEL_STYLE[level].icon} {count(level)} {LEVEL_STYLE[level].word.toLowerCase()}
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink-soft">
        Found by our own search (free, nothing leaves your computer). Sentences you mark important
        teach it: similar ones move up.
      </p>

      <ul className="space-y-2">
        {ranked
          .filter((r) => r.level !== 'notRelevant' || showNotRelevant)
          .map((r) => {
            const style = LEVEL_STYLE[r.level];
            const ref = { itemId, reportId: r.reportId, passageId: r.passage.id };
            return (
              <li
                key={`${r.reportId}:${r.passage.id}`}
                className={`py-2.5 pr-2.5 pl-3.5 ${style.row}`}
              >
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    onClick={() => onShowInFull(r.passage.id)}
                    title="Show in the full report"
                    className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-xs font-bold ${style.chip}`}
                  >
                    {r.passage.id} {style.icon}
                  </button>
                  <p className="text-sm leading-relaxed">
                    <HighlightedText text={r.passage.text} matched={r.matched} />
                  </p>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-1">
                  <span className="mr-auto text-xs font-semibold">
                    {style.icon} {style.word}
                  </span>
                  {r.level === 'important' && (
                    <Button variant="ghost" onClick={() => unlink(ref)}>
                      Unlink
                    </Button>
                  )}
                  {(r.level === 'maybe' || r.level === 'mentioned') && (
                    <>
                      <Button variant="ghost" onClick={() => markNotRelevant(ref)}>
                        Not relevant
                      </Button>
                      <Button variant="primary" onClick={() => markImportant(ref)}>
                        ✓ Mark important
                      </Button>
                    </>
                  )}
                  {r.level === 'notRelevant' && (
                    <Button variant="ghost" onClick={() => unlink(ref)}>
                      Undo
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
      </ul>

      {count('notRelevant') > 0 && (
        <Button variant="ghost" onClick={onToggleNotRelevant}>
          {showNotRelevant ? 'Hide' : 'Show'} {count('notRelevant')} not relevant
        </Button>
      )}
    </div>
  );
}

function FullReportView({
  project,
  ranked,
  focus,
  onFocus,
  itemId,
  componentId,
}: {
  project: Project;
  ranked: RankedPassage[];
  focus: string | null;
  onFocus: (passageId: string | null) => void;
  itemId: string;
  componentId?: string;
}) {
  const [reportIndex, setReportIndex] = useState(() => {
    const first = ranked.find((r) => r.passage.id === focus);
    return Math.max(
      0,
      project.reports.findIndex((rep) => rep.id === first?.reportId),
    );
  });
  const openReport = useUiStore((s) => s.openReport);
  const report = project.reports[reportIndex] ?? project.reports[0];
  const tones = useMemo(() => {
    const map = new Map<string, Tone>();
    for (const r of ranked) {
      const tone = LEVEL_TONE[r.level];
      if (tone && r.reportId === report?.id) map.set(r.passage.id, tone);
    }
    return map;
  }, [ranked, report?.id]);
  if (!report) return null;
  const picked = focus ? report.passages.find((p) => p.id === focus) : undefined;
  const pickedRank =
    picked && ranked.find((r) => r.reportId === report.id && r.passage.id === picked.id);

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 -mt-4 mb-3 border-b border-line bg-surface/95 px-4 py-2 backdrop-blur">
        {project.reports.length > 1 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {project.reports.map((rep, i) => (
              <button
                key={rep.id}
                type="button"
                onClick={() => setReportIndex(i)}
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  i === reportIndex ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5'
                }`}
              >
                {rep.name}
              </button>
            ))}
          </div>
        )}
        {picked ? (
          <SentenceBar
            reportId={report.id}
            passage={picked}
            rank={pickedRank || undefined}
            itemId={itemId}
            componentId={componentId}
            onClose={() => onFocus(null)}
          />
        ) : (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
            {(['important', 'maybe', 'mentioned'] as const).map((level) => (
              <span key={level} className="inline-flex items-center gap-1">
                <span
                  className={`inline-block h-3 w-5 rounded-sm ${TONE_CLASS[LEVEL_TONE[level]!]}`}
                />
                {LEVEL_STYLE[level].word}
              </span>
            ))}
            <span>· Click a sentence to use it.</span>
          </p>
        )}
      </div>
      <ReportDocument
        report={report}
        tones={tones}
        focusId={focus}
        onPick={onFocus}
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
  );
}

/** The picked sentence of the full report, with what the engineer can do with it. */
function SentenceBar({
  reportId,
  passage,
  rank,
  itemId,
  componentId,
  onClose,
}: {
  reportId: string;
  passage: { id: string; text: string; page?: number };
  rank?: RankedPassage;
  itemId: string;
  componentId?: string;
  onClose: () => void;
}) {
  const markImportant = useProjectStore((s) => s.markImportant);
  const markNotRelevant = useProjectStore((s) => s.markNotRelevant);
  const unlink = useProjectStore((s) => s.unlinkPassage);
  const ref = { itemId, reportId, passageId: passage.id };
  const level = rank?.level;
  const style = level ? LEVEL_STYLE[level] : undefined;
  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-2">
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-xs font-bold ${
            style ? style.chip : 'bg-ink/5 text-ink-soft'
          }`}
        >
          {passage.id} {style?.icon}
        </span>
        <p className="line-clamp-3 flex-1 text-xs leading-relaxed">{passage.text}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close this sentence"
          className="shrink-0 rounded-full p-0.5 text-ink-soft hover:bg-ink/5"
        >
          <X className="size-3.5" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-auto text-xs font-semibold">
          {style ? `${style.icon} ${style.word}` : 'Not linked'}
          {passage.page ? (
            <span className="font-normal text-ink-soft"> · page {passage.page}</span>
          ) : null}
        </span>
        {level === 'important' || level === 'notRelevant' ? (
          <Button variant="ghost" onClick={() => unlink(ref)}>
            {level === 'important' ? 'Unlink' : 'Undo'}
          </Button>
        ) : (
          <>
            {level && (
              <Button variant="ghost" onClick={() => markNotRelevant(ref)}>
                Not relevant
              </Button>
            )}
            <Button variant="primary" onClick={() => markImportant(ref)}>
              ✓ Mark important
            </Button>
          </>
        )}
        <NewItemMenu
          reportId={reportId}
          passageId={passage.id}
          text={passage.text}
          componentId={componentId}
        />
      </div>
    </div>
  );
}
