/**
 * TEST: draft with a Claude chat subscription (claude.ai, Claude Pro) by copy & paste.
 * 1. Copy or download the prompt and send it in a new claude.ai chat.
 * 2. Paste Claude's answer (part 1), send the part 2 message, paste that answer too.
 * 3. Build the analysis: the same `applyDraft` as the API path.
 */
import { useState } from 'react';
import { Check, ClipboardCopy, Download } from 'lucide-react';
import {
  ChatAnswerError,
  PART2_MESSAGE,
  chatPrompt,
  mergeParts,
  parseChatAnswer,
} from '../../ai/chatDraft';
import { applyDraft } from '../../engine/applyDraft';
import { downloadText } from '../../export/download';
import type { Project } from '../../model/schema';
import { Button } from '../../components/ui';

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? <Check /> : <ClipboardCopy />} {copied ? 'Copied' : label}
    </Button>
  );
}

export function ChatDraftPanel({
  project,
  onDone,
  merge = false,
}: {
  project: Project;
  onDone: (drafted: Project) => void;
  /** Drafting again: keep what is there, add only what is new. */
  merge?: boolean;
}) {
  const [answer1, setAnswer1] = useState('');
  const [answer2, setAnswer2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const prompt = chatPrompt(project.reports);
  const name = (project.reports[0]?.name ?? 'report').replace(/\.[^.]+$/, '');

  const build = () => {
    setError(null);
    try {
      const draft = mergeParts(parseChatAnswer(answer1, 1), parseChatAnswer(answer2, 2));
      onDone(applyDraft(project, project.reports, draft, 'ai', { merge }));
    } catch (e) {
      setError(
        e instanceof ChatAnswerError || e instanceof Error ? e.message : 'Could not read it.',
      );
    }
  };

  const box =
    'block h-20 w-full rounded-md border border-line bg-surface px-2 py-1 font-mono text-xs';

  return (
    <div className="space-y-3 rounded-xl border border-line bg-mist/50 p-3 text-xs">
      <div>
        <p className="font-semibold">1. Send the report to Claude</p>
        <p className="mt-0.5 text-ink-soft">
          Open claude.ai, start a new chat and attach the prompt file (or paste the prompt). About{' '}
          {Math.round(prompt.length / 1000)}k characters; a long report may use a good part of your
          Pro usage.
        </p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          <Button onClick={() => downloadText(`${name}-cast-prompt.txt`, prompt, 'text/plain')}>
            <Download /> Download prompt (.txt)
          </Button>
          <CopyButton text={prompt} label="Copy prompt" />
        </div>
      </div>
      <label className="block">
        <span className="font-semibold">2. Paste Claude’s answer (part 1)</span>
        <textarea
          className={box}
          value={answer1}
          onChange={(e) => setAnswer1(e.target.value)}
          placeholder='```json {"system": … , "components": …}```'
        />
      </label>
      <div>
        <p className="font-semibold">3. Ask for part 2 in the same chat</p>
        <div className="mt-1.5">
          <CopyButton text={PART2_MESSAGE} label="Copy part 2 message" />
        </div>
      </div>
      <label className="block">
        <span className="font-semibold">4. Paste Claude’s answer (part 2)</span>
        <textarea
          className={box}
          value={answer2}
          onChange={(e) => setAnswer2(e.target.value)}
          placeholder='```json {"findings": … , "critique": …}```'
        />
      </label>
      {error && (
        <p className="rounded-md bg-missing-bg px-3 py-2 text-sm text-missing" role="alert">
          ! {error}
        </p>
      )}
      <Button variant="primary" disabled={!answer1.trim() || !answer2.trim()} onClick={build}>
        Build the analysis
      </Button>
    </div>
  );
}
