/**
 * "Start CAST" on Home: the three ways to begin an analysis.
 * 1. Manually (free): an empty analysis, named after the accident.
 * 2. From a document (free): import the report, then highlight and link its sentences
 *    yourself, or let our rules draft the CAST.
 * 3. With AI (Pro): import the report and let Claude draft the CAST.
 * The caller asks before replacing an analysis that is open.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { FileText, PenLine, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, Label, TextInput } from '../../components/ui';
import { ImportReportDialog } from '../import/ImportReportDialog';
import { useProjectStore } from '../../store/projectStore';
import { ProNotice } from '../../components/PlanComparison';
import { usePlanStore } from '../../store/planStore';

type Choice = 'manual' | 'import' | 'ai';

export function StartCastDialog({ onClose }: { onClose: () => void }) {
  const newProject = useProjectStore((s) => s.newProject);
  const navigate = useNavigate();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [name, setName] = useState('');
  const plan = usePlanStore((s) => s.plan);
  const [aiOnFree, setAiOnFree] = useState(false);

  // Escape closes the dialog wherever the focus is.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Options 2 and 3 continue in the import dialog; its Cancel comes back here.
  if (choice === 'import' || (choice === 'ai' && plan === 'pro')) {
    return (
      <ImportReportDialog
        mode={choice === 'ai' ? 'ai' : 'manual'}
        onClose={() => setChoice(null)}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="start-cast-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-surface p-6 shadow-2xl">
        <h2 id="start-cast-title" className="text-lg font-bold">
          Start a CAST analysis
        </h2>
        <p className="mt-1 text-sm text-ink-soft">How do you want to begin?</p>

        <div className="mt-4 space-y-2">
          <Option
            icon={<PenLine className="size-4" />}
            title="Create CAST manually"
            tag="free"
            text="Start with an empty analysis and fill in the five steps yourself."
            autoFocus
            expanded={choice === 'manual'}
            onClick={() => setChoice((c) => (c === 'manual' ? null : 'manual'))}
          />
          {choice === 'manual' && (
            <form
              className="rounded-xl border border-line bg-mist/50 p-3"
              onSubmit={(e) => {
                e.preventDefault();
                newProject(name.trim() || 'Untitled analysis');
                navigate('/step/1');
              }}
            >
              <Label htmlFor="new-name">Name of the accident</Label>
              <div className="flex gap-2">
                <TextInput
                  id="new-name"
                  autoFocus
                  placeholder="e.g. Water tank overflow"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Button type="submit" variant="primary">
                  Start
                </Button>
              </div>
            </form>
          )}
          <Option
            icon={<FileText className="size-4" />}
            title="Import document and start CAST"
            tag="free"
            text="Read the accident report, highlight its sentences and link them to your analysis."
            onClick={() => setChoice('import')}
          />
          <Option
            icon={<Sparkles className="size-4 text-accent" />}
            title="Import document and analyze with AI"
            tag="pro"
            text="Claude reads the whole report and drafts the CAST for you to check."
            expanded={aiOnFree}
            onClick={() => (plan === 'pro' ? setChoice('ai') : setAiOnFree((v) => !v))}
          />
          {aiOnFree && plan === 'free' && <ProNotice what="Analyzing with AI" />}
        </div>

        <div className="mt-5 flex justify-end">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}

function Option({
  icon,
  title,
  tag,
  text,
  expanded,
  autoFocus,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  tag: 'free' | 'pro';
  text: string;
  /** Only for an option that opens below itself. */
  expanded?: boolean;
  autoFocus?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      autoFocus={autoFocus}
      onClick={onClick}
      className={`block w-full rounded-xl border p-3 text-left transition hover:border-ink ${
        expanded ? 'border-accent ring-2 ring-accent/30' : 'border-line'
      }`}
    >
      <span className="flex items-center gap-1.5 text-sm font-semibold">
        {icon} {title}
        {tag === 'free' ? (
          <span className="rounded-full bg-ok-bg px-1.5 text-[10px] font-bold tracking-wider text-ok uppercase">
            Free
          </span>
        ) : (
          <span className="rounded-full bg-brand px-1.5 text-[10px] font-bold tracking-wider text-on-brand uppercase">
            Pro
          </span>
        )}
      </span>
      <span className="mt-1 block text-xs text-ink-soft">{text}</span>
    </button>
  );
}
