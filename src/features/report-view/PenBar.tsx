/**
 * The highlighter, in one row: Sentence (a click or drag takes whole sentences) or Marker
 * (exactly the words you drag over), the colour (Important, Medium, Not important, none) and
 * the eraser. Whatever is highlighted is also picked, so it can be linked right away.
 */
import { Eraser, Highlighter, TextSelect } from 'lucide-react';
import type { ReactNode } from 'react';
import { HIGHLIGHT_LABEL, HIGHLIGHT_LEVELS } from '../../model/highlights';
import type { HighlightLevel } from '../../model/schema';
import { useUiStore } from '../../store/uiStore';
import type { PenColour } from '../../store/uiStore';
import { PEN_TONE, TONE_CLASS } from './documentTones';

export function PenDot({ level }: { level: HighlightLevel }) {
  return (
    <span
      aria-hidden
      className={`inline-block size-3 shrink-0 rounded-full ring-1 ring-ink/20 ${TONE_CLASS[PEN_TONE[level]]}`}
    />
  );
}

function Choice({
  on,
  onClick,
  title,
  children,
}: {
  on: boolean;
  onClick: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      title={title}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap transition ${
        on ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5 hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

export function PenBar({
  onColour,
  legend,
  className = '',
}: {
  /** Also called when a colour is clicked, e.g. to colour the sentences already picked. */
  onColour?: (colour: PenColour) => void;
  /** Shown at the end of the row (e.g. what the green line means). */
  legend?: ReactNode;
  className?: string;
}) {
  const mode = useUiStore((s) => s.penMode);
  const setMode = useUiStore((s) => s.setPenMode);
  const colour = useUiStore((s) => s.penColour);
  const setColour = useUiStore((s) => s.setPenColour);
  const pickColour = (c: PenColour) => {
    setColour(c);
    onColour?.(c);
  };
  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <div
        role="radiogroup"
        aria-label="Highlight whole sentences or exact words"
        className="inline-flex rounded-full border border-line bg-surface p-0.5"
      >
        <Choice
          on={mode === 'sentence'}
          onClick={() => setMode('sentence')}
          title="Sentence: a click or drag takes whole sentences"
        >
          <TextSelect className="size-3.5" /> Sentence
        </Choice>
        <Choice
          on={mode === 'marker'}
          onClick={() => setMode('marker')}
          title="Marker: colours exactly the words you drag over"
        >
          <Highlighter className="size-3.5" /> Marker
        </Choice>
      </div>
      <div
        role="radiogroup"
        aria-label="Highlight colour"
        className="inline-flex flex-wrap rounded-full border border-line bg-surface p-0.5"
      >
        {mode === 'sentence' && (
          <Choice
            on={colour === null}
            onClick={() => pickColour(null)}
            title="No colour: only pick sentences to link them"
          >
            <span aria-hidden className="inline-block size-3 rounded-full ring-1 ring-ink/30" />
            None
          </Choice>
        )}
        {HIGHLIGHT_LEVELS.map((level) => (
          <Choice
            key={level}
            on={colour === level}
            onClick={() => pickColour(level)}
            title={`Colour: ${HIGHLIGHT_LABEL[level].toLowerCase()}`}
          >
            <PenDot level={level} />
            {HIGHLIGHT_LABEL[level]}
          </Choice>
        ))}
        <Choice
          on={colour === 'erase'}
          onClick={() => pickColour('erase')}
          title="Eraser: click a sentence to remove its colours, or drag over marked words"
        >
          <Eraser className="size-3.5" /> Eraser
        </Choice>
      </div>
      {legend && <span className="text-xs text-ink-soft">{legend}</span>}
    </div>
  );
}

/** What the green line means (shown at the end of the highlighter row). */
export function LinkedLegend() {
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden className="inline-block h-0.5 w-5 rounded bg-mint" />
      Linked to the analysis
    </span>
  );
}
