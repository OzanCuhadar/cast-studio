/**
 * The imported report as the real PDF: every page drawn by pdf.js, with whole sentences
 * highlighted in their colour (e.g. green = important) and the focused sentence outlined.
 * Clicking a sentence picks it; selecting text picks the sentences it touches (and the exact
 * letters, for the marker). Marked words are drawn inside their sentence. Sentences that CAST
 * items use get an "i": it shows which boxes, arrows, findings … they are about. Reports without a stored PDF are shown as text.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, ReactNode, RefObject } from 'react';
import { Info, X } from 'lucide-react';
import { anchorPassages } from '../../import/pdfAnchors';
import type { AnchorRange } from '../../import/pdfAnchors';
import { loadReportPdf } from '../../import/pdfDocument';
import type { LoadedPdf } from '../../import/pdfDocument';
import { loadPdfJs } from '../../import/readFile';
import { applyMarks, markPiecesInSelection, splitByMarks } from '../../import/markRanges';
import { passagesInSelection, selectionQuote } from '../../import/selection';
import type { Mark, MarkPiece } from '../../model/highlights';
import { sectionOf } from '../../import/splitPassages';
import type { Report } from '../../model/schema';
import { TONE_CLASS, UNDERLINE_CLASS } from './documentTones';
import type { Tone, Underline } from './documentTones';
import './pdfView.css';

export interface DocumentProps {
  report: Report;
  /** Passage id → its colour; passages without one are not highlighted. */
  tones: Map<string, Tone>;
  /** A line under sentences: used by the analysis, or the pen colour (check page). */
  underlines?: Map<string, Underline>;
  /** Marked words per sentence (the marker). */
  marks?: Map<string, Mark[]>;
  /** Draw the marks as a coloured line instead of a background (check page). */
  marksAsLine?: boolean;
  focusId?: string | null;
  onPick?: (passageId: string) => void;
  /** Text selected across sentences: the sentences it touches, and the selected words. */
  onSelect?: (selection: TextSelection) => void;
  /** Sentences linked to what the engineer points at: outlined in purple. */
  glowIds?: Set<string>;
  /** The "i" on a sentence: whether it has one, and what it shows. */
  info?: { has: (passageId: string) => boolean; render: (passageId: string) => ReactNode };
}

export interface TextSelection {
  passageIds: string[];
  /** The selected words, when they are only part of the sentences. */
  quote?: string;
  /** The selected letters in each sentence (for the marker). */
  pieces?: MarkPiece[];
}

/** When text was last selected: the click that ends a drag must not pick a sentence too. */
let selectedAt = 0;

/** The PDF if one is stored for the report, otherwise the text. */
export function ReportDocument(props: DocumentProps) {
  const [loaded, setLoaded] = useState<{ id: string; pdf: LoadedPdf | null } | null>(null);
  const reportId = props.report.id;
  const hasPdf = Boolean(props.report.pdf);
  useEffect(() => {
    if (!hasPdf) return;
    let alive = true;
    void loadReportPdf(reportId).then((pdf) => alive && setLoaded({ id: reportId, pdf }));
    return () => {
      alive = false;
    };
  }, [reportId, hasPdf]);

  if (!hasPdf) return <TextView {...props} />;
  if (!loaded || loaded.id !== reportId) {
    return <p className="p-4 text-sm text-ink-soft">Opening the PDF…</p>;
  }
  if (!loaded.pdf) {
    return (
      <>
        <p className="mb-3 rounded-xl bg-check-bg px-3 py-2 text-xs text-check">
          The PDF of this report is not in this browser (the file was saved before PDFs were kept,
          or opened elsewhere). Showing the text instead; import the PDF again to see it.
        </p>
        <TextView {...props} />
      </>
    );
  }
  return <PdfPages {...props} loaded={loaded.pdf} />;
}

/** Picks the sentence under a click, unless the engineer is selecting text. */
function pickHandler(onPick?: (id: string) => void) {
  return (e: MouseEvent) => {
    if (!onPick || window.getSelection()?.toString() || Date.now() - selectedAt < 400) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-passage]');
    if (el?.dataset.passage) onPick(el.dataset.passage);
  };
}

/** Turns a text selection inside the document into whole sentences (see import/selection). */
function selectHandler(report: Report, onSelect?: (s: TextSelection) => void) {
  return (e: MouseEvent) => {
    const selection = window.getSelection();
    if (!onSelect || !selection) return;
    const root = e.currentTarget as HTMLElement;
    const passageIds = passagesInSelection(root, selection);
    if (passageIds.length === 0) return;
    const texts = passageIds.map((id) => report.passages.find((p) => p.id === id)?.text ?? '');
    const pieces =
      selection.rangeCount > 0
        ? markPiecesInSelection(root, selection.getRangeAt(0), passageIds)
        : [];
    selectedAt = Date.now();
    onSelect({ passageIds, quote: selectionQuote(selection.toString(), texts), pieces });
  };
}

function PdfPages({
  report,
  tones,
  underlines,
  marks,
  marksAsLine,
  focusId,
  onPick,
  onSelect,
  glowIds,
  info,
  loaded,
}: DocumentProps & { loaded: LoadedPdf }) {
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const anchors = useMemo(
    () => anchorPassages(loaded.items, report.passages),
    [loaded, report.passages],
  );
  // Pages read the latest colours from here when they finish drawing.
  const paint = useRef({ tones, underlines, focusId, glowIds, marks, marksAsLine });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const w = Math.floor(entry?.contentRect.width ?? 0);
      // Redraw only for real size changes, not for a scrollbar coming and going.
      setWidth((old) => (Math.abs(old - w) > 24 ? w : old));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Colour the sentences again whenever the colours or the focus change.
  useEffect(() => {
    paint.current = { tones, underlines, focusId, glowIds, marks, marksAsLine };
    if (root.current) applyTones(root.current, tones, underlines, focusId, glowIds);
  }, [tones, underlines, focusId, glowIds, marks, marksAsLine]);
  useEffect(() => {
    if (root.current) applyMarks(root.current, marks ?? new Map(), marksAsLine);
  }, [marks, marksAsLine]);

  // Scroll to the focused sentence (its page first, if that page is not drawn yet).
  useEffect(() => {
    const el = root.current;
    if (!el || !focusId || width === 0) return;
    const mark = el.querySelector(`[data-passage="${CSS.escape(focusId)}"]`);
    if (mark) {
      mark.scrollIntoView({ block: 'center' });
      return;
    }
    const page = report.passages.find((p) => p.id === focusId)?.page;
    if (page) el.querySelector(`[data-page="${page}"]`)?.scrollIntoView({ block: 'start' });
  }, [focusId, width, report.passages]);

  return (
    <div
      ref={root}
      onClick={pickHandler(onPick)}
      onMouseUp={selectHandler(report, onSelect)}
      className="relative"
      aria-label={`${report.name} (PDF)`}
    >
      {width > 0 &&
        loaded.pages.map((p, i) => (
          <PdfPage
            key={`${i}-${width}`}
            loaded={loaded}
            index={i}
            scale={width / p.width}
            anchors={anchors.get(i + 1)}
            onDrawn={(pageEl) => {
              const { tones: t, underlines: u, focusId: id, glowIds: glow, ...m } = paint.current;
              applyTones(pageEl, t, u, id, glow);
              applyMarks(pageEl, m.marks ?? new Map(), m.marksAsLine);
              const mark = id && pageEl.querySelector(`[data-passage="${CSS.escape(id)}"]`);
              if (mark) mark.scrollIntoView({ block: 'center' });
              root.current?.dispatchEvent(new Event(DRAWN));
            }}
          />
        ))}
      {info && <InfoLayer root={root} shown={shownInfo(focusId, glowIds)} info={info} />}
    </div>
  );
}

function applyTones(
  root: HTMLElement,
  tones: Map<string, Tone>,
  underlines?: Map<string, Underline>,
  focusId?: string | null,
  glowIds?: Set<string>,
) {
  for (const el of root.querySelectorAll<HTMLElement>('.pdf-hl')) {
    const id = el.dataset.passage ?? '';
    const tone = tones.get(id);
    if (tone) el.dataset.tone = tone;
    else delete el.dataset.tone;
    const line = underlines?.get(id);
    if (line) el.dataset.underline = line;
    else delete el.dataset.underline;
    if (id === focusId) el.dataset.focus = '';
    else delete el.dataset.focus;
    if (glowIds?.has(id)) el.dataset.glow = '';
    else delete el.dataset.glow;
  }
}

/** Sent by the PDF view when a page has drawn its text, so the "i" buttons can be placed. */
const DRAWN = 'cast-pdf-drawn';

/** The sentences that always show their "i": the focused one and the purple ones. */
function shownInfo(focusId?: string | null, glowIds?: Set<string>): string[] {
  return [...new Set([...(focusId ? [focusId] : []), ...(glowIds ?? [])])];
}

/**
 * The "i" buttons, drawn over the document at the end of their sentence: always for the
 * focused and purple sentences, and for any sentence with links under the mouse. Clicking
 * one opens what the sentence is used by.
 */
function InfoLayer({
  root,
  shown,
  info,
}: {
  root: RefObject<HTMLDivElement | null>;
  shown: string[];
  info: NonNullable<DocumentProps['info']>;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const ids = [...new Set([...shown, hover, open])].filter(
    (id): id is string => !!id && info.has(id),
  );
  const key = ids.join('|');

  // Hovering a linked sentence shows its "i"; clicking elsewhere closes the open one.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const over = (e: Event) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-passage]')?.dataset.passage;
      if (id) setHover(id);
    };
    const click = (e: Event) => {
      if (!(e.target as HTMLElement).closest('[data-info-for]')) setOpen(null);
    };
    el.addEventListener('mouseover', over);
    el.addEventListener('click', click);
    return () => {
      el.removeEventListener('mouseover', over);
      el.removeEventListener('click', click);
    };
  }, [root]);

  // Place each "i" after the last piece of its sentence (again when pages finish drawing).
  useLayoutEffect(() => {
    const el = root.current;
    const overlay = layer.current;
    if (!el || !overlay) return;
    const place = () => {
      const base = el.getBoundingClientRect();
      for (const box of overlay.querySelectorAll<HTMLElement>('[data-info-for]')) {
        const id = box.dataset.infoFor ?? '';
        const parts = el.querySelectorAll(`[data-passage="${CSS.escape(id)}"]`);
        const last = parts[parts.length - 1];
        if (!last) {
          box.style.display = 'none';
          continue;
        }
        const r = last.getBoundingClientRect();
        const left = Math.min(r.right - base.left + 2, base.width - 22);
        box.style.display = '';
        box.style.left = `${left}px`;
        box.style.top = `${r.top - base.top + r.height / 2 - 10}px`;
        // Keep the popover inside the document, however narrow the column is.
        const width = Math.min(288, base.width - 8);
        box.style.setProperty('--pop-w', `${width}px`);
        box.style.setProperty(
          '--pop-x',
          `${Math.max(4 - left, Math.min(0, base.width - 4 - left - width))}px`,
        );
      }
    };
    place();
    el.addEventListener(DRAWN, place);
    return () => el.removeEventListener(DRAWN, place);
  }, [root, key, open]);

  return (
    <div ref={layer} className="pointer-events-none absolute inset-0 z-10">
      {ids.map((id) => (
        <div
          key={id}
          data-info-for={id}
          className="pointer-events-auto absolute"
          style={{ display: 'none' }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label={`What sentence ${id} is used by`}
            aria-expanded={open === id}
            onClick={() => setOpen(open === id ? null : id)}
            className="flex size-5 items-center justify-center rounded-full bg-focus text-paper shadow ring-2 ring-surface transition hover:scale-110"
          >
            <Info className="size-3.5" />
          </button>
          {open === id && (
            <div
              role="dialog"
              className="absolute top-6 left-(--pop-x) w-(--pop-w) rounded-xl border border-line bg-surface p-3 shadow-xl"
            >
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(null)}
                className="absolute top-2 right-2 text-ink-soft hover:text-ink"
              >
                <X className="size-3.5" />
              </button>
              {info.render(id)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function PdfPage({
  loaded,
  index,
  scale,
  anchors,
  onDrawn,
}: {
  loaded: LoadedPdf;
  index: number;
  scale: number;
  anchors?: Map<number, AnchorRange[]>;
  onDrawn: (page: HTMLElement) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const info = loaded.pages[index]!;
  const drawn = useRef(onDrawn);
  useEffect(() => {
    drawn.current = onDrawn;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    let cleanup = () => {};
    const draw = async () => {
      const pdfjs = await loadPdfJs();
      if (cancelled) return;
      const viewport = info.page.getViewport({ scale });
      const ratio = window.devicePixelRatio || 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      const task = info.page.render({
        canvas,
        viewport,
        transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
      });
      const layerEl = document.createElement('div');
      layerEl.className = 'textLayer';
      const layer = new pdfjs.TextLayer({
        textContentSource: info.text,
        container: layerEl,
        viewport,
      });
      cleanup = () => {
        task.cancel();
        layer.cancel();
      };
      try {
        await Promise.all([task.promise, layer.render()]);
      } catch {
        return; // cancelled
      }
      if (cancelled) return;
      layer.textDivs.forEach((div, i) => {
        div.classList.add('pdf-item');
        const ranges = anchors?.get(i);
        if (ranges) wrapRanges(div, ranges);
      });
      el.replaceChildren(canvas, layerEl);
      drawn.current(el);
    };
    // Draw a page only when it comes near the visible part of the panel.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void draw();
        }
      },
      { root: scrollParent(el), rootMargin: '800px 0px' },
    );
    observer.observe(el);
    return () => {
      cancelled = true;
      observer.disconnect();
      cleanup();
    };
  }, [info, scale, anchors]);

  return (
    <div
      ref={ref}
      data-page={index + 1}
      className="pdf-page"
      style={
        {
          width: Math.floor(info.width * scale),
          height: Math.floor(info.height * scale),
          '--total-scale-factor': scale,
        } as React.CSSProperties
      }
    />
  );
}

/** The nearest box that scrolls, so pages are drawn as they come near its visible part. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}

/** Splits one text item into plain text and highlight spans, one per sentence part. */
function wrapRanges(div: HTMLElement, ranges: AnchorRange[]) {
  const text = div.textContent ?? '';
  const parts: Node[] = [];
  let at = 0;
  for (const r of [...ranges].sort((a, b) => a.from - b.from)) {
    if (r.from > at) parts.push(document.createTextNode(text.slice(at, r.from)));
    const mark = document.createElement('span');
    mark.className = 'pdf-hl';
    mark.dataset.passage = r.passageId;
    mark.textContent = text.slice(Math.max(r.from, at), r.to);
    parts.push(mark);
    at = Math.max(at, r.to);
  }
  if (at < text.length) parts.push(document.createTextNode(text.slice(at)));
  div.replaceChildren(...parts);
}

/** Reports without a PDF (Word, text): the text as paragraphs, sentences coloured in place. */
function TextView({
  report,
  tones,
  underlines,
  marks,
  marksAsLine,
  focusId,
  onPick,
  onSelect,
  glowIds,
  info,
}: DocumentProps) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusId) return;
    root.current
      ?.querySelector(`[data-passage="${CSS.escape(focusId)}"]`)
      ?.scrollIntoView({ block: 'center' });
  }, [focusId]);
  const sections = [...new Set(report.passages.map((p) => sectionOf(p.id)))];
  return (
    <div
      ref={root}
      onClick={pickHandler(onPick)}
      onMouseUp={selectHandler(report, onSelect)}
      className="relative font-serif text-[15px] leading-7"
    >
      {sections.map((section) => (
        <section key={section} className="mb-4">
          {report.sectionTitles[section] && (
            <h4 className="mb-1 font-sans text-sm font-bold">
              {section !== '0' && `${section} `}
              {report.sectionTitles[section]}
            </h4>
          )}
          <p>
            {report.passages
              .filter((p) => sectionOf(p.id) === section)
              .map((p) => {
                const tone = tones.get(p.id);
                const line = underlines?.get(p.id);
                return (
                  <span key={p.id}>
                    <span
                      data-passage={p.id}
                      title={p.id}
                      className={`cursor-pointer rounded-sm ${tone ? TONE_CLASS[tone] : ''} ${
                        line ? UNDERLINE_CLASS[line] : ''
                      } ${
                        focusId === p.id
                          ? 'ring-2 ring-focus'
                          : glowIds?.has(p.id)
                            ? 'ring-1 ring-focus'
                            : 'hover:bg-ink/5'
                      }`}
                    >
                      {splitByMarks(p.text, marks?.get(p.id)).map((part, i) =>
                        part.level ? (
                          <mark
                            key={i}
                            className="pdf-mark"
                            data-level={part.level}
                            data-underline={marksAsLine ? '' : undefined}
                          >
                            {part.text}
                          </mark>
                        ) : (
                          part.text
                        ),
                      )}
                    </span>{' '}
                  </span>
                );
              })}
          </p>
        </section>
      ))}
      {info && <InfoLayer root={root} shown={shownInfo(focusId, glowIds)} info={info} />}
    </div>
  );
}
