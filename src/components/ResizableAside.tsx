/**
 * A panel on the right whose left edge can be dragged to make it wider or narrower (or
 * moved with the arrow keys; double-click resets). The width is remembered per panel.
 */
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { clamp, useLayoutStore } from '../store/layoutStore';
import { Splitter } from './Splitter';

export function ResizableAside({
  panelKey,
  label,
  defaultWidth,
  min,
  max,
  className = '',
  children,
}: {
  /** Name under which the width is remembered. */
  panelKey: string;
  /** For screen readers, e.g. "Resize the help panel". */
  label: string;
  defaultWidth: number;
  min: number;
  max: number;
  className?: string;
  children: ReactNode;
}) {
  const saved = useLayoutStore((s) => s.panelWidths?.[panelKey]);
  const setPanelWidth = useLayoutStore((s) => s.setPanelWidth);
  const box = useRef<HTMLElement>(null);
  const width = clamp(saved ?? defaultWidth, min, max);
  const setWidth = (px: number) => setPanelWidth(panelKey, clamp(px, min, max));

  return (
    <aside ref={box} className="flex shrink-0" style={{ width: `min(${width}px, 70vw)` }}>
      <Splitter
        label={label}
        value={width}
        min={min}
        max={max}
        // Measured from the panel's own right edge: another panel may sit to its right.
        onDrag={(x) =>
          setWidth((box.current?.getBoundingClientRect().right ?? window.innerWidth) - x)
        }
        onKeyStep={(d) => setWidth(width - d * 40)}
        onReset={() => setWidth(defaultWidth)}
      />
      <div className={`min-w-0 flex-1 ${className}`}>{children}</div>
    </aside>
  );
}
