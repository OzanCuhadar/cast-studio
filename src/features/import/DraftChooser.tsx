/**
 * After a report is imported: draft the CAST analysis from it.
 * - Offline (free): our rules for official accident reports (engine/offlineDraft.ts). Hidden
 *   with offline={false}, when the engineer chose "analyze with AI" on Home.
 * - Claude (Pro): Claude reads the whole report with the engineer's own API key. The price
 *   is shown first; nothing is sent before the engineer clicks "Run with Claude".
 * Both give the same kind of draft: items, the control structure diagram, evidence links to
 * the report and questions about its wording, all for the engineer to check.
 */
import { useRef, useState } from 'react';
import { MessagesSquare, Sparkles, Wand2 } from 'lucide-react';
import { clearApiKey, getApiKey, looksLikeApiKey, setApiKey } from '../../ai/apiKey';
import { CLAUDE_MODEL_NAME, estimateCost } from '../../ai/draftPrompt';
import { applyDraft, draftOffline } from '../../engine/applyDraft';
import type { Project } from '../../model/schema';
import { Button } from '../../components/ui';
import { ChatDraftPanel } from './ChatDraftPanel';
import { ProNotice } from '../../components/PlanComparison';
import { usePlanStore } from '../../store/planStore';

const usd = (n: number) => `$${n < 1 ? n.toFixed(2) : n.toFixed(1)}`;

export function DraftChooser({
  project,
  onDone,
  onSkip,
  skipLabel = 'Just import',
  offline = true,
  merge = false,
}: {
  /** Drafting again: keep what is there, add only what is new. */
  merge?: boolean;
  /** The analysis with the imported report(s). */
  project: Project;
  /** Offer the free offline draft. False when the engineer chose to analyze with AI. */
  offline?: boolean;
  onDone: (drafted: Project) => void;
  onSkip?: () => void;
  skipLabel?: string;
}) {
  const plan = usePlanStore((s) => s.plan);
  const [key, setKey] = useState(getApiKey);
  /** Which Claude panel is open: API key, or the claude.ai copy & paste test. */
  const [open, setOpen] = useState<'api' | 'chat' | null>(null);
  const [running, setRunning] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const cost = estimateCost(project.reports);
  const sentences = project.reports.reduce((n, r) => n + r.passages.length, 0);

  const runClaude = async () => {
    setError(null);
    setRunning(0);
    abort.current = new AbortController();
    try {
      // The Anthropic SDK is loaded only now, not with the app.
      const { apiDraft } = await import('../../ai/apiDraft');
      const draft = await apiDraft(project.reports, key, setRunning, abort.current.signal);
      onDone(applyDraft(project, project.reports, draft, 'ai', { merge }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The AI draft did not work.');
      setRunning(null);
    }
  };

  if (running !== null) {
    return (
      <div className="space-y-3" aria-live="polite">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 animate-pulse text-accent" /> {CLAUDE_MODEL_NAME} is reading
          the report and drafting the CAST…
        </p>
        <p className="text-xs text-ink-soft">
          {running === 0
            ? 'Thinking about the report first. This takes one to three minutes.'
            : `${running.toLocaleString()} characters of the draft written.`}
        </p>
        <Button variant="ghost" onClick={() => abort.current?.abort()}>
          Stop
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">
        {sentences.toLocaleString()} numbered sentences. Draft the CAST analysis from the report:
        boxes and arrows of the control structure, findings, systemic factors, timeline and the
        report’s recommendations, each linked to the sentences it comes from. Check every item.
      </p>
      {error && (
        <p className="rounded-md bg-missing-bg px-3 py-2 text-sm text-missing" role="alert">
          ! {error}
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {offline && (
          <button
            type="button"
            onClick={() => onDone(draftOffline(project, { merge }))}
            className="rounded-xl border border-line p-3 text-left transition hover:border-ink"
          >
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <Wand2 className="size-4" /> Draft offline
            </span>
            <span className="mt-1 block text-xs text-ink-soft">
              Free. Our rules for official reports (NTSB, BFU …) find the organisations, people,
              automation, findings and recommendations. Nothing leaves your computer.
            </span>
          </button>
        )}
        <button
          type="button"
          aria-pressed={open === 'api'}
          onClick={() => setOpen((v) => (v === 'api' ? null : 'api'))}
          className={`rounded-xl border p-3 text-left transition hover:border-ink ${
            offline ? '' : 'sm:col-span-2'
          } ${open === 'api' ? 'border-accent ring-2 ring-accent/30' : 'border-line'}`}
        >
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <Sparkles className="size-4 text-accent" /> Draft with Claude
            <span className="rounded-full bg-brand px-1.5 text-[10px] font-bold text-on-brand">
              PRO
            </span>
          </span>
          <span className="mt-1 block text-xs text-ink-soft">
            {CLAUDE_MODEL_NAME} reads the whole report: a fuller analysis with process model flaws,
            control action status and blame-free wording. Uses your Anthropic API key.
          </span>
        </button>
        <button
          type="button"
          aria-pressed={open === 'chat'}
          onClick={() => setOpen((v) => (v === 'chat' ? null : 'chat'))}
          className={`rounded-xl border border-dashed p-3 text-left transition hover:border-ink sm:col-span-2 ${
            open === 'chat' ? 'border-accent ring-2 ring-accent/30' : 'border-line'
          }`}
        >
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <MessagesSquare className="size-4 text-accent" /> Test with Claude Pro (copy &amp;
            paste)
            <span className="rounded-full bg-check-bg px-1.5 text-[10px] font-bold text-check">
              TEST
            </span>
          </span>
          <span className="mt-1 block text-xs text-ink-soft">
            No API key: send our prompt in a claude.ai chat with your Claude subscription and paste
            the answers back here.
          </span>
        </button>
      </div>

      {open && plan === 'free' && <ProNotice what="Drafting with Claude" />}

      {open === 'chat' && plan === 'pro' && (
        <ChatDraftPanel project={project} onDone={onDone} merge={merge} />
      )}

      {open === 'api' && plan === 'pro' && (
        <div className="space-y-2 rounded-xl border border-line bg-mist/50 p-3">
          <ApiKeyBox value={key} onChange={setKey} />
          <p className="text-xs text-ink-soft">
            About {cost.inputTokens.toLocaleString()} tokens in. With {CLAUDE_MODEL_NAME} list
            prices this costs about {usd(cost.low)}–{usd(cost.high)}, billed to your key by
            Anthropic. The report text is sent to Anthropic’s API.
          </p>
          <Button variant="primary" disabled={!looksLikeApiKey(key)} onClick={runClaude}>
            <Sparkles /> Run with Claude
          </Button>
        </div>
      )}

      {onSkip && (
        <div className="flex justify-end">
          <Button variant="ghost" onClick={onSkip}>
            {skipLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

/** The engineer's Anthropic API key, kept in this browser only. */
function ApiKeyBox({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const [draft, setDraft] = useState('');
  if (value) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold">Claude AI key:</span>
        <code className="rounded bg-surface px-1.5 py-0.5">…{value.slice(-6)}</code>
        <span className="text-ink-soft">kept in this browser only</span>
        <button
          type="button"
          className="ml-auto font-semibold text-accent underline"
          onClick={() => {
            clearApiKey();
            onChange('');
          }}
        >
          Remove key
        </button>
      </p>
    );
  }
  return (
    <form
      className="space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!looksLikeApiKey(draft)) return;
        setApiKey(draft);
        onChange(draft.trim());
        setDraft('');
      }}
    >
      <label className="block text-xs font-semibold" htmlFor="claude-key">
        Your Anthropic API key
      </label>
      <div className="flex gap-2">
        <input
          id="claude-key"
          type="password"
          autoComplete="off"
          placeholder="sk-ant-…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="min-w-0 flex-1 rounded-md border border-line bg-surface px-2 py-1 text-sm"
        />
        <Button type="submit" disabled={!looksLikeApiKey(draft)}>
          Save
        </Button>
      </div>
      <p className="text-xs text-ink-soft">
        Kept only in this browser, never in the analysis file. Anything running on this page can
        read it, so use a key with a spending limit (console.anthropic.com → API keys).
      </p>
    </form>
  );
}
