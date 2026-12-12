/**
 * Test path for the AI draft with a Claude chat subscription (claude.ai, e.g. Claude Pro),
 * which has no API key: the engineer copies our prompt into the chat and pastes Claude's
 * answers back. Same rules and the same `Draft` as the API path (apiDraft.ts).
 *
 * The answer comes in two parts, because one long chat answer can be cut off:
 * part 1 = system, losses, hazards, constraints, events, boxes and arrows;
 * part 2 = findings, systemic factors, recommendations and the report critique.
 */
import { z } from 'zod';
import type { Report } from '../model/schema';
import { SYSTEM, reportForPrompt } from './draftPrompt';
import { DraftSchema } from './draftSchema';
import type { Draft } from './draftSchema';

export const Part1Schema = DraftSchema.pick({
  system: true,
  losses: true,
  hazards: true,
  constraints: true,
  events: true,
  components: true,
  links: true,
});
export const Part2Schema = DraftSchema.pick({
  findings: true,
  systemicFactors: true,
  recommendations: true,
  critique: true,
});
export type Part1 = z.infer<typeof Part1Schema>;
export type Part2 = z.infer<typeof Part2Schema>;
export type ChatPart = 1 | 2;

const schemaText = (schema: z.ZodType) => {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return JSON.stringify(json);
};

/** The first message: the rules, both answer formats and the numbered report. */
export function chatPrompt(reports: Report[]): string {
  return `${SYSTEM}

How to answer (this chat has no structured output, so follow this exactly):
- Answer in two parts. Answer this message with PART 1 only: one JSON object in a \`\`\`json block, no other text.
- PART 1 matches this JSON schema: ${schemaText(Part1Schema)}
- When I write "Part 2", answer with PART 2 only, the same way. PART 2 matches this JSON schema: ${schemaText(Part2Schema)}
- Use compact JSON (no indentation) so the answer is not cut off.

Draft the CAST analysis of this accident report.

${reportForPrompt(reports)}`;
}

/** The second message, sent in the same chat after part 1. */
export const PART2_MESSAGE =
  'Part 2: answer with one JSON object with findings, systemicFactors, recommendations and critique, as described in my first message. Use exactly the component names and refs (L1, H1, F1, S1 …) from part 1. Only the JSON in a ```json block, compact, no other text.';

/** Plain messages for the engineer, e.g. "Part 1 was cut off". */
export class ChatAnswerError extends Error {}

const ITEM_LISTS: Record<ChatPart, string[]> = {
  1: ['losses', 'hazards', 'constraints', 'events', 'components', 'links'],
  2: ['findings', 'systemicFactors', 'recommendations', 'critique'],
};

/** The JSON object in a chat answer: inside ```json fences or with text around it. */
function jsonIn(text: string, part: ChatPart): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)(?:```|$)/i.exec(text)?.[1];
  const body = (fenced ?? text).trim();
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0) {
    throw new ChatAnswerError(`Part ${part}: no JSON found. Paste Claude’s whole answer.`);
  }
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    throw new ChatAnswerError(
      `Part ${part} is cut off or not valid JSON. Ask Claude: “Repeat part ${part} as compact JSON only.” and paste the new answer.`,
    );
  }
}

/** Fill in what a chat answer may leave out: missing lists and missing sentence ids. */
function withDefaults(data: unknown, part: ChatPart): unknown {
  if (!data || typeof data !== 'object') return data;
  const out: Record<string, unknown> = { ...(data as Record<string, unknown>) };
  for (const key of ITEM_LISTS[part]) {
    const list = Array.isArray(out[key]) ? (out[key] as unknown[]) : [];
    out[key] = list.map((item) =>
      item && typeof item === 'object'
        ? {
            passageIds: [],
            reasons: [],
            ...Object.fromEntries(
              Object.entries(item as Record<string, unknown>).filter(([, v]) => v !== null),
            ),
          }
        : item,
    );
  }
  if (part === 1 && !out.system) out.system = { name: '', description: '', boundary: '' };
  return out;
}

function fill<T>(schema: z.ZodType<T>, data: unknown, part: ChatPart): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const details = result.error.issues
    .slice(0, 3)
    .map((i) => `${i.path.join('.') || '(answer)'}: ${i.message}`)
    .join('; ');
  throw new ChatAnswerError(`Part ${part} does not match the format. ${details}`);
}

/**
 * Read one pasted answer. Strings Claude leaves out become '' so a slightly loose answer
 * still works; wrong kinds (e.g. a box kind we do not know) are reported.
 */
export function parseChatAnswer(text: string, part: 1): Part1;
export function parseChatAnswer(text: string, part: 2): Part2;
export function parseChatAnswer(text: string, part: ChatPart): Part1 | Part2 {
  const data = withDefaults(jsonIn(text, part), part);
  return part === 1
    ? fill(looseStrings(Part1Schema), data, 1)
    : fill(looseStrings(Part2Schema), data, 2);
}

/** The same schema, but missing text fields become ''. */
function looseStrings<T extends z.ZodObject>(schema: T): T {
  const loosen = (s: z.ZodType): z.ZodType => {
    if (s instanceof z.ZodString) return s.default('');
    if (s instanceof z.ZodArray) return z.array(loosen(s.element as z.ZodType)).default([]);
    if (s instanceof z.ZodObject) {
      const shape = Object.fromEntries(
        Object.entries(s.shape).map(([k, v]) => [k, loosen(v as z.ZodType)]),
      );
      return z.object(shape);
    }
    return s;
  };
  return loosen(schema) as T;
}

export function mergeParts(part1: Part1, part2: Part2): Draft {
  return DraftSchema.parse({ ...part1, ...part2 });
}
