/**
 * The report panel on the right, free for everyone. Two ways to use it:
 * - For one item ("Show in report"): every sentence about it, ranked by our own engine
 *   (engine/relevance.ts) as Important / Maybe / Mentioned. Each decision teaches the ranking.
 * - Without an item (the 📄 button or R): the full report. Click a sentence or select text
 *   across sentences, then "Link to…" any box, arrow, hazard … or make a new item from it.
 */
import { useMemo, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { Splitter } from '../../components/Splitter';
import { Button, Code, Eyebrow } from '../../components/ui';
import { SIDE_PANEL_MAX, SIDE_PANEL_MIN, useLayoutStore } from '../../store/layoutStore';
import { rankPassages } from '../../engine/relevance';
import type { RankedPassage, RelevanceLevel } from '../../engine/relevance';
import { hasSentenceInfo } from '../../model/evidence';
import { describeItem, findItem } from '../../model/items';
import type { Project } from '../../model/schema';
import { ImportReportDialog } from '../import/ImportReportDialog';
import { useProjectStore } from '../../store/projectStore';
import { useUiStore } from '../../store/uiStore';
import { HighlightedText } from './HighlightedText';
import { LEVEL_TONE, TONE_CLASS } from './documentTones';
import type { Tone } from './documentTones';
import { LEVEL_STYLE, LEVELS } from './levelStyles';
import { ReportDocument } from './PdfView';
import type { TextSelection } from './PdfView';
import { SentenceInfo } from './SentenceInfo';
import { NewItemMenu } from './NewItemMenu';
import { LinkPicker } from './LinkPicker';

/** Rendered by the Layout next to every page; shows nothing while closed. */
export function ReportSidePanel() {
  const open = useUiStore((s) => s.reportOpen);
  const itemId = useUiStore((s) => s.reportItemId);
  const project = useProjectStore((s) => s.project);
  if (!open || !project) return null;
  return <PanelBody project={project} itemId={itemId} />;
}

function PanelBody({ project, itemId }: { project: Project; itemId: string | null }) {
  const close = useUiStore((s) => s.closeReport);
  const clearItem = useUiStore((s) => s.clearReportItem);
  const width = useLayoutStore((s) => s.sidePanelWidth);
  const setWidth = useLayoutStore((s) => s.setSidePanelWidth);
  // Opened for an item: its related sentences. Opened to read: the full report, which stays
  // when a box is then selected in Step 2, so the engineer keeps their place.
  const [tab, setTab] = useState<'sentences' | 'full'>(() => (itemId ? 'sentences' : 'full'));
  const [focus, setFocus] = useState<string | null>(null);
  const [showNotRelevant, setShowNotRelevant] = useState(false);
  const item = itemId ? findItem(project, itemId) : undefined;
  const target = item ? item.id : null;
  // Without an item there is nothing to rank: the panel shows the full report.
  const view = target ? tab : 'full';
  const ranked = useMemo(() => (target ? rankPassages(project, target) : []), [project, target]);

  // The full report is a document: give it room when there is space on the screen.
  const showFull = () => {
    setTab('full');
    if (width < 600 && window.innerWidth >= 1280) setWidth(Math.min(680, window.innerWidth / 2));
  };

  return (
    <aside
      className="fixed inset-y-0 right-0 z-40 flex bg-surface/95 shadow-2xl backdrop-blur-xl xl:static xl:z-auto xl:shrink-0 xl:shadow-none print:hidden"
      style={{ width: `min(${width}px, 100%)` }}
      aria-label="Report panel"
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
              <Eyebrow>{item ? 'In the report · linking to' : 'The accident report'}</Eyebrow>
              {item ? (
                <h2 className="mt-1 flex items-center gap-2 font-semibold">
                  <Code>{item.code}</Code>
                  <span className="truncate">{item.label || 'Unnamed'}</span>
                  <button
                    type="button"
                    onClick={clearItem}
                    title="Stop linking to this item and read the whole report"
                    aria-label={`Stop linking to ${item.code}`}
                    className="shrink-0 rounded-full p-0.5 text-ink-soft hover:bg-ink/5 hover:text-ink"
                  >
                    <X className="size-3.5" />
                  </button>
                </h2>
              ) : (
                <p className="mt-1 text-xs text-ink-soft">
                  Click a sentence or select text, then link it to any box, arrow, hazard … Select a
                  box in Step 2 or click an item’s 📄 to link to it directly.
                </p>
              )}
            </div>
            <Button
              variant="ghost"
              onClick={close}
              aria-label="Close the report panel"
              title="Close (R)"
            >
              <X />
            </Button>
          </div>
          {project.reports.length > 0 && item && (
            <div className="mt-3 flex gap-1" role="tablist">
              {(['sentences', 'full'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => (v === 'full' ? showFull() : setTab(v))}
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
          ) : target && view === 'sentences' ? (
            <SentencesView
              ranked={ranked}
              itemId={target}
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
              itemId={target}
              componentId={item?.key === 'components' ? item.id : undefined}
            />
          )}
        </div>
      </div>
    </aside>
  );
}

function NoReport() {
  const [importing, setImporting] = useState(false);
  return (
    <div className="space-y-3 text-sm text-ink-soft">
      <p>This analysis has no accident report yet.</p>
      <p>
        Import it (PDF, Word or text, free; read in your browser, nothing is uploaded). Then select
        sentences and link them to your boxes, arrows, hazards and other items.
      </p>
      <Button variant="primary" onClick={() => setImporting(true)}>
        <Upload /> Import report…
      </Button>
      {importing && <ImportReportDialog target="current" onClose={() => setImporting(false)} />}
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
  /** A sentence to show first (from "Related sentences"). */
  focus: string | null;
  onFocus: (passageId: string | null) => void;
  /** The item new links go to with one click, or null (then only "Link to…"). */
  itemId: string | null;
  componentId?: string;
}) {
  const [reportIndex, setReportIndex] = useState(() => {
    const first = ranked.find((r) => r.passage.id === focus);
    return Math.max(
      0,
      project.reports.findIndex((rep) => rep.id === first?.reportId),
    );
  });
  // The picked sentences: one click, or a text selection across several.
  const [selection, setSelection] = useState<TextSelection | null>(() =>
    focus ? { passageIds: [focus] } : null,
  );
  const openReport = useUiStore((s) => s.openReport);
  const report = project.reports[reportIndex] ?? project.reports[0];
  const tones = useMemo(() => {
    const map = new Map<string, Tone>();
    if (itemId) {
      for (const r of ranked) {
        const tone = LEVEL_TONE[r.level];
        if (tone && r.reportId === report?.id) map.set(r.passage.id, tone);
      }
    } else {
      // Reading the whole report: every sentence that something in the analysis uses is green.
      for (const e of project.evidence) {
        if (e.reportId === report?.id && e.status === 'accepted') map.set(e.passageId, 'green');
      }
    }
    return map;
  }, [ranked, report?.id, itemId, project.evidence]);
  const selectedIds = useMemo(() => selection?.passageIds ?? [], [selection]);
  // Several picked sentences glow purple; a single one gets the focus outline instead.
  const glowIds = useMemo(
    () => (selectedIds.length > 1 ? new Set(selectedIds) : undefined),
    [selectedIds],
  );
  if (!report) return null;
  const picked = selectedIds
    .map((id) => report.passages.find((p) => p.id === id))
    .filter((p) => p !== undefined);
  const pick = (next: TextSelection | null) => {
    setSelection(next);
    onFocus(next?.passageIds[0] ?? null);
  };

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 -mt-4 mb-3 border-b border-line bg-surface/95 px-4 py-2 backdrop-blur">
        {project.reports.length > 1 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {project.reports.map((rep, i) => (
              <button
                key={rep.id}
                type="button"
                onClick={() => {
                  setReportIndex(i);
                  pick(null);
                }}
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  i === reportIndex ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5'
                }`}
              >
                {rep.name}
              </button>
            ))}
          </div>
        )}
        {picked.length > 0 ? (
          <SentenceBar
            project={project}
            reportId={report.id}
            passages={picked}
            quote={selection?.quote}
            rank={
              picked.length === 1
                ? ranked.find((r) => r.reportId === report.id && r.passage.id === picked[0]!.id)
                : undefined
            }
            itemId={itemId}
            componentId={componentId}
            onShow={openReport}
            onClose={() => pick(null)}
          />
        ) : (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
            {itemId ? (
              (['important', 'maybe', 'mentioned'] as const).map((level) => (
                <span key={level} className="inline-flex items-center gap-1">
                  <span
                    className={`inline-block h-3 w-5 rounded-sm ${TONE_CLASS[LEVEL_TONE[level]!]}`}
                  />
                  {LEVEL_STYLE[level].word}
                </span>
              ))
            ) : (
              <span className="inline-flex items-center gap-1">
                <span className={`inline-block h-3 w-5 rounded-sm ${TONE_CLASS.green}`} />
                Used by the analysis
              </span>
            )}
            <span>· Click a sentence or select text to use it.</span>
          </p>
        )}
      </div>
      <ReportDocument
        report={report}
        tones={tones}
        focusId={selectedIds[0] ?? null}
        glowIds={glowIds}
        onPick={(id) => pick({ passageIds: [id] })}
        onSelect={pick}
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

/** The picked sentence(s) of the full report, with what the engineer can do with them. */
function SentenceBar({
  project,
  reportId,
  passages,
  quote,
  rank,
  itemId,
  componentId,
  onShow,
  onClose,
}: {
  project: Project;
  reportId: string;
  passages: { id: string; text: string; page?: number }[];
  quote?: string;
  rank?: RankedPassage;
  itemId: string | null;
  componentId?: string;
  onShow: (itemId: string) => void;
  onClose: () => void;
}) {
  const markNotRelevant = useProjectStore((s) => s.markNotRelevant);
  const unlink = useProjectStore((s) => s.unlinkPassage);
  const link = useProjectStore((s) => s.linkPassages);
  const ids = passages.map((p) => p.id);
  const first = passages[0]!;
  const single = passages.length === 1;
  const level = single ? rank?.level : undefined;
  const style = level ? LEVEL_STYLE[level] : undefined;
  const text = passages.map((p) => p.text).join(' ');
  const target = itemId ? findItem(project, itemId) : undefined;
  // What these sentences are linked to now (the engineer's or the AI's accepted links).
  const linked = [
    ...new Set(
      project.evidence
        .filter(
          (e) => e.reportId === reportId && ids.includes(e.passageId) && e.status === 'accepted',
        )
        .map((e) => e.itemId),
    ),
  ]
    .map((id) => describeItem(project, id))
    .filter((d) => d !== undefined);
  const unlinkAll = (id: string) =>
    ids.forEach((passageId) => unlink({ itemId: id, reportId, passageId }));
  const targetLinked = target ? linked.some((d) => d.id === target.id) : false;

  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-2">
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-xs font-bold ${
            style ? style.chip : 'bg-ink/5 text-ink-soft'
          }`}
        >
          {single ? first.id : `${first.id}–${passages[passages.length - 1]!.id}`} {style?.icon}
        </span>
        <p className="line-clamp-3 flex-1 text-xs leading-relaxed">
          {quote ? (
            <>
              <span className="font-semibold">“{quote}”</span>
              <span className="text-ink-soft"> · in {passages.length} sentence(s)</span>
            </>
          ) : (
            text
          )}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close this selection"
          className="shrink-0 rounded-full p-0.5 text-ink-soft hover:bg-ink/5"
        >
          <X className="size-3.5" />
        </button>
      </div>
      {linked.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label="Linked to">
          {linked.map((d) => (
            <li
              key={d.id}
              className="inline-flex items-center rounded-full bg-ok-bg text-xs font-semibold text-ok"
            >
              <button
                type="button"
                onClick={() => onShow(d.id)}
                title={`${d.type}${d.kind ? ` · ${d.kind}` : ''}: ${d.text}`}
                className="rounded-l-full py-0.5 pl-2 hover:underline"
              >
                {d.code}
              </button>
              <button
                type="button"
                onClick={() => unlinkAll(d.id)}
                aria-label={`Unlink ${d.code}`}
                title="Unlink"
                className="rounded-r-full px-1.5 py-0.5 hover:bg-ok/15"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-auto text-xs font-semibold">
          {style ? `${style.icon} ${style.word}` : linked.length > 0 ? 'Linked' : 'Not linked'}
          {single && first.page ? (
            <span className="font-normal text-ink-soft"> · page {first.page}</span>
          ) : null}
        </span>
        {target && single && level === 'notRelevant' && (
          <Button variant="ghost" onClick={() => unlinkAll(target.id)}>
            Undo
          </Button>
        )}
        {target && single && (level === 'maybe' || level === 'mentioned') && (
          <Button
            variant="ghost"
            onClick={() => markNotRelevant({ itemId: target.id, reportId, passageId: first.id })}
          >
            Not relevant
          </Button>
        )}
        {target && !targetLinked && (
          <Button variant="primary" onClick={() => link(target.id, reportId, ids, quote)}>
            ✓ Link to {target.code}
          </Button>
        )}
        <LinkPicker
          project={project}
          exclude={targetLinked ? null : target?.id}
          onPick={(id) => link(id, reportId, ids, quote)}
        />
        <NewItemMenu
          reportId={reportId}
          passageIds={ids}
          text={text}
          quote={quote}
          componentId={componentId}
        />
      </div>
    </div>
  );
}
