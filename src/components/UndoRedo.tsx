/** Undo / Redo buttons for the whole analysis (also Ctrl+Z / Ctrl+Y). */
import { Redo2, Undo2 } from 'lucide-react';
import { useProjectStore } from '../store/projectStore';

export function UndoRedo({ compact = false }: { compact?: boolean }) {
  const canUndo = useProjectStore((s) => s.history.past.length > 0);
  const canRedo = useProjectStore((s) => s.history.future.length > 0);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const style = `flex flex-1 items-center justify-center gap-1 rounded-full border border-line bg-surface/70 py-1 text-xs font-semibold text-ink-soft transition hover:text-ink hover:border-ink/25 disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink-soft ${
    compact ? 'px-1' : 'px-2'
  }`;
  return (
    <div className={`flex gap-1.5 ${compact ? 'flex-col' : ''}`}>
      <button
        type="button"
        className={style}
        disabled={!canUndo}
        onClick={undo}
        title="Undo (Ctrl+Z)"
        aria-label="Undo"
      >
        <Undo2 size={14} /> {!compact && 'Undo'}
      </button>
      <button
        type="button"
        className={style}
        disabled={!canRedo}
        onClick={redo}
        title="Redo (Ctrl+Y)"
        aria-label="Redo"
      >
        <Redo2 size={14} /> {!compact && 'Redo'}
      </button>
    </div>
  );
}
