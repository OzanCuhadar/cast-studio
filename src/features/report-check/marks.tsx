/** Small pieces shared by both sides of the check page. */
import type { PassageMark } from '../../model/evidence';
import { PASSAGE_MARK } from './markStyles';

export function MarkChip({ mark, label }: { mark: PassageMark; label: string }) {
  const style = PASSAGE_MARK[mark];
  return (
    <span
      className={`relative inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-xs font-bold ${style.chip}`}
      title={style.word || 'Not marked'}
    >
      {label}
      {style.icon && <span aria-hidden>{style.icon}</span>}
      {style.word && <span className="sr-only">{style.word}</span>}
    </span>
  );
}

export function WhyButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      title="Why? Show the reasoning"
      className="flex h-6 shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2 text-xs font-semibold text-ink-soft transition hover:border-focus hover:text-ink"
    >
      ⓘ Why?
    </button>
  );
}
