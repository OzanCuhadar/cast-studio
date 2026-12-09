/**
 * A drag handle between two panels. Drag it with the mouse or touch, or focus it and use
 * the arrow keys; double-click resets it. The parent decides what the movement means.
 */
import { useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';

export function Splitter({
  label,
  value,
  min,
  max,
  onDrag,
  onKeyStep,
  onReset,
}: {
  label: string;
  /** For screen readers: the current size and its limits. */
  value: number;
  min: number;
  max: number;
  /** Called while dragging with the pointer's x position on the page. */
  onDrag: (clientX: number) => void;
  /** Arrow keys: -1 (left) or +1 (right). */
  onKeyStep: (direction: -1 | 1) => void;
  onReset: () => void;
}) {
  const dragging = useRef(false);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) onDrag(e.clientX);
  };
  const stop = () => {
    dragging.current = false;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') onKeyStep(-1);
    else if (e.key === 'ArrowRight') onKeyStep(1);
    else return;
    e.preventDefault();
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title={`${label}: drag, or use the arrow keys. Double-click to reset.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
      className="group relative z-10 w-2 shrink-0 cursor-col-resize touch-none outline-none print:hidden"
    >
      {/* The visible line, and a grip that grows on hover and while focused. */}
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-line transition group-hover:w-0.5 group-hover:bg-focus group-focus-visible:w-0.5 group-focus-visible:bg-focus" />
      <span className="absolute top-1/2 left-1/2 flex h-10 w-2.5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface shadow-sm transition group-hover:border-focus group-focus-visible:border-focus">
        <span className="h-4 w-px bg-ink-soft/50 shadow-[2px_0_0_rgb(93_98_114/0.5)]" />
      </span>
    </div>
  );
}
