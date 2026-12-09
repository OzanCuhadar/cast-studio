/**
 * A first CAST analysis drafted from an accident report, by our offline rules or by Claude.
 * Items refer to each other by short refs ("L1", "H2", "F3") and boxes by name; every item
 * lists the report sentences (passage ids such as "2.3.1") it is based on.
 * `applyDraft` turns a draft into project items, evidence links and suggestions.
 *
 * All fields are required (empty strings and lists are fine) so the same schema works for
 * Claude's structured outputs.
 */
import { z } from 'zod';
import {
  ComponentKindSchema,
  LinkKindSchema,
  LinkStatusSchema,
  SystemicCategorySchema,
} from '../model/schema';

const passageIds = z
  .array(z.string())
  .describe('Ids of the report sentences this is based on, e.g. "2.3.1"');

export const DraftSchema = z.object({
  system: z.object({
    name: z.string().describe('The system analysed, e.g. "Automated test vehicle program"'),
    description: z.string(),
    boundary: z.string(),
  }),
  losses: z.array(z.object({ ref: z.string(), text: z.string(), passageIds })),
  hazards: z.array(
    z.object({ ref: z.string(), text: z.string(), lossRefs: z.array(z.string()), passageIds }),
  ),
  constraints: z.array(z.object({ text: z.string(), hazardRefs: z.array(z.string()), passageIds })),
  events: z.array(
    z.object({ time: z.string(), actor: z.string(), description: z.string(), passageIds }),
  ),
  components: z.array(
    z.object({
      name: z.string(),
      kind: ComponentKindSchema,
      responsibilities: z.string(),
      passageIds,
    }),
  ),
  links: z.array(
    z.object({
      ref: z.string().describe('Short ref of the arrow, e.g. "A1"'),
      kind: LinkKindSchema,
      from: z.string().describe('Name of the source box'),
      to: z.string().describe('Name of the target box'),
      label: z.string(),
      status: LinkStatusSchema,
      statusNote: z.string(),
      passageIds,
    }),
  ),
  findings: z.array(
    z.object({
      ref: z.string(),
      component: z.string().describe('Name of the box this finding is about'),
      category: z.enum(['contribution', 'processModelFlaw', 'physicalFailure', 'context']),
      text: z.string(),
      believed: z.string(),
      actually: z.string(),
      hazardRefs: z.array(z.string()),
      arrowRefs: z
        .array(z.string())
        .describe('Refs of the arrows (A1 …) this finding explains, e.g. why they did not work'),
      passageIds,
    }),
  ),
  systemicFactors: z.array(
    z.object({
      ref: z.string(),
      category: SystemicCategorySchema,
      text: z.string(),
      findingRefs: z.array(z.string()),
      passageIds,
    }),
  ),
  recommendations: z.array(
    z.object({
      text: z.string(),
      owner: z.string(),
      addressesRefs: z
        .array(z.string())
        .describe('Refs of the findings and systemic factors it fixes'),
      passageIds,
    }),
  ),
  /** Report sentences with blame, hindsight or single-cause wording, as CAST questions. */
  critique: z.array(
    z.object({ passageId: z.string(), title: z.string(), question: z.string(), why: z.string() }),
  ),
});

export type Draft = z.infer<typeof DraftSchema>;

export function emptyDraft(): Draft {
  return {
    system: { name: '', description: '', boundary: '' },
    losses: [],
    hazards: [],
    constraints: [],
    events: [],
    components: [],
    links: [],
    findings: [],
    systemicFactors: [],
    recommendations: [],
    critique: [],
  };
}
