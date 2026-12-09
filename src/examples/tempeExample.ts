/**
 * Built-in example: the NTSB report on the 2018 Uber ATG crash in Tempe, Arizona (HAR-19/03),
 * with a CAST draft Claude made from it (recorded from a real claude.ai answer to our prompt,
 * see ai/chatDraft.ts). Opening it needs no internet and no Claude usage: the PDF ships with
 * the app and the draft is applied like a fresh one.
 *
 * NTSB reports are works of the US government and so in the public domain.
 */
import pdfUrl from './tempe/har1903.pdf?url';
import { DraftSchema } from '../ai/draftSchema';
import { applyDraft } from '../engine/applyDraft';
import { readReports } from '../import/importFiles';
import { createEmptyProject } from '../model/operations';
import type { Project } from '../model/schema';

export const TEMPE_EXAMPLE_NAME = 'Tempe crash (drafted by Claude)';

export async function createTempeClaudeExample(): Promise<Project> {
  const [response, recorded] = await Promise.all([fetch(pdfUrl), import('./tempe/aiDraft.json')]);
  if (!response.ok) throw new Error('The example report could not be loaded.');
  const file = new File([await response.blob()], 'har1903.pdf', { type: 'application/pdf' });
  const reports = await readReports([file]);
  const draft = DraftSchema.parse(recorded.default);
  const start = { ...createEmptyProject(TEMPE_EXAMPLE_NAME), reports };
  return applyDraft(start, reports, draft, 'ai');
}
