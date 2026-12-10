/**
 * The highlighter pen: choose Important, Medium or Not important first, then click a sentence
 * or drag over several to colour them. "Select" goes back to picking sentences to link them.
 */
import { Eraser, MousePointer2 } from 'lucide-react';
import { HIGHLIGHT_LABEL, HIGHLIGHT_LEVELS } from '../../model/highlights';
import type { HighlightLevel } from '../../model/schema';
import { useUiStore } from '../../store/uiStore';
import type { Pen } from '../../store/uiStore';
import { PEN_TONE, TONE_CLASS } from './documentTones';

export function PenDot({ level }: { level: HighlightLevel }) {
  return (
    <span
      aria-hidden
      className={`inline-block size-3 shrink-0 rounded-full ring-1 ring-ink/20 ${TONE_CLASS[PEN_TONE[level]]}`}
    />
  );
}

export function PenBar({ className = '' }: { className?: string }) {
  const pen = useUiStore((s) => s.pen);
  const setPen = useUiStore((s) => s.setPen);
  const options: { value: Pen; label: string; icon: React.ReactNode }[] = [
    { value: 'select', label: 'Select', icon: <MousePointer2 className="size-3.5" /> },
    ...HIGHLIGHT_LEVELS.map((level) => ({
      value: level as Pen,
      label: HIGHLIGHT_LABEL[level],
      icon: <PenDot level={level} />,
    })),
    { value: 'erase', label: 'Eraser', icon: <Eraser className="size-3.5" /> },
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Highlighter pen"
      className={`inline-flex flex-wrap items-center gap-0.5 rounded-full border border-line bg-surface p-0.5 ${className}`}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={pen === o.value}
          onClick={() => setPen(o.value)}
          title={
            o.value === 'select'
              ? 'Click or select sentences to link them'
              : o.value === 'erase'
                ? 'Click or drag over sentences to remove their colour'
                : `Pen: click or drag over sentences to mark them ${o.label.toLowerCase()}`
          }
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold transition ${
            pen === o.value ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5 hover:text-ink'
          }`}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The legend for pen colours and the green "used by the analysis" line. */
export function PenLegend({ linked = true }: { linked?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {HIGHLIGHT_LEVELS.map((level) => (
        <span key={level} className="inline-flex items-center gap-1">
          <PenDot level={level} />
          {HIGHLIGHT_LABEL[level]}
        </span>
      ))}
      {linked && (
        <span className="inline-flex items-center gap-1">
          <span aria-hidden className="inline-block h-0.5 w-5 rounded bg-mint" />
          Used by the analysis
        </span>
      )}
    </span>
  );
}
