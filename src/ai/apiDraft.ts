/**
 * Pro: Claude reads the whole report and drafts the CAST analysis (all five steps and the
 * control structure), citing the report sentences for every item. Runs in the browser with
 * the engineer's own API key; the report text is sent to Anthropic's API, nowhere else.
 *
 * The result is a `Draft` (same as the offline rules), checked against its zod schema and
 * then turned into the project by `applyDraft`.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { Report } from '../model/schema';
import { CLAUDE_MODEL, MAX_TOKENS, SYSTEM, reportForPrompt } from './draftPrompt';
import { DraftSchema } from './draftSchema';
import type { Draft } from './draftSchema';

/** A readable message for every way the request can go wrong. */
export class ClaudeError extends Error {}

export async function apiDraft(
  reports: Report[],
  apiKey: string,
  onProgress: (outputChars: number) => void,
  signal?: AbortSignal,
): Promise<Draft> {
  // The key is the engineer's own and stays in their browser; requests go only to Anthropic.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  let written = 0;
  try {
    const stream = client.messages.stream(
      {
        model: CLAUDE_MODEL,
        max_tokens: MAX_TOKENS,
        system: SYSTEM,
        messages: [
          {
            role: 'user',
            content: `Draft the CAST analysis of this accident report.\n\n${reportForPrompt(reports)}`,
          },
        ],
        output_config: { effort: 'medium', format: zodOutputFormat(DraftSchema) },
      },
      { signal },
    );
    stream.on('text', (delta) => {
      written += delta.length;
      onProgress(written);
    });
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') {
      throw new ClaudeError('Claude declined to analyse this report.');
    }
    if (message.stop_reason === 'max_tokens') {
      throw new ClaudeError('The report is too long for one draft. Try a shorter report.');
    }
    const draft = message.parsed_output;
    if (!draft) throw new ClaudeError('Claude’s answer could not be read as a CAST draft.');
    return DraftSchema.parse(draft);
  } catch (e) {
    if (e instanceof ClaudeError) throw e;
    if (e instanceof Anthropic.APIUserAbortError) throw new ClaudeError('Stopped.');
    if (e instanceof Anthropic.AuthenticationError) {
      throw new ClaudeError('The API key was not accepted. Check it in the Claude AI key box.');
    }
    if (e instanceof Anthropic.PermissionDeniedError) {
      throw new ClaudeError('This API key may not use this model.');
    }
    if (e instanceof Anthropic.RateLimitError) {
      throw new ClaudeError('Too many requests or no credit left on this key. Try again later.');
    }
    if (e instanceof Anthropic.APIConnectionError) {
      throw new ClaudeError('Could not reach Anthropic. Check the internet connection.');
    }
    if (e instanceof Anthropic.APIError) {
      throw new ClaudeError(`Anthropic returned an error (${e.status ?? 'unknown'}): ${e.message}`);
    }
    throw new ClaudeError(e instanceof Error ? e.message : 'The AI draft did not work.');
  }
}
