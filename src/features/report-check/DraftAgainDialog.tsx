/**
 * Drafting again on an analysis that already has items. Instead of copying everything a
 * second time, the engineer chooses: add only what is new (their own work stays as it is),
 * or replace the analysis with a fresh draft.
 */
import { useState } from 'react';
import { clearedForDraft } from '../../engine/applyDraft';
import { useProject, useProjectStore } from '../../store/projectStore';
import { Button } from '../../components/ui';
import { DraftChooser } from '../import/DraftChooser';

type Mode = 'merge' | 'replace';

export function DraftAgainDialog({ onClose }: { onClose: () => void }) {
  const project = useProject();
  const redraft = useProjectStore((s) => s.redraft);
  const [mode, setMode] = useState<Mode | null>(null);
  const start = mode === 'replace' ? clearedForDraft(project) : project;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft-again-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-surface p-6 shadow-2xl">
        <h2 id="draft-again-title" className="text-lg font-bold">
          Draft again
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          This analysis already has items. What should the new draft do?
        </p>
        <div className="mt-4 space-y-2">
          <ModeOption
            on={mode === 'merge'}
            onClick={() => setMode('merge')}
            title="Add only what's new"
            text="Keeps your work. Items that are already there are not added again; they only get new sentence links. Links you removed stay removed."
          />
          <ModeOption
            on={mode === 'replace'}
            onClick={() => setMode('replace')}
            title="Replace the analysis"
            text="Starts over from the report. Every item and link is removed (your highlights stay). Undo brings the old analysis back."
          />
        </div>
        {mode && (
          <div className="mt-4 rounded-xl border border-line p-3">
            <DraftChooser
              key={mode}
              project={start}
              merge={mode === 'merge'}
              onDone={(drafted) => {
                redraft(drafted);
                onClose();
              }}
            />
          </div>
        )}
        <div className="mt-4 flex justify-end">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}

function ModeOption({
  on,
  onClick,
  title,
  text,
}: {
  on: boolean;
  onClick: () => void;
  title: string;
  text: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`block w-full rounded-xl border p-3 text-left transition ${
        on ? 'border-ink bg-ink/5' : 'border-line hover:bg-ink/5'
      }`}
    >
      <span className="text-sm font-semibold">{title}</span>
      <span className="mt-0.5 block text-xs text-ink-soft">{text}</span>
    </button>
  );
}
