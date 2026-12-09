import { describe, expect, it } from 'vitest';
import { applyDraft } from '../engine/applyDraft';
import { createImportedReportDemo } from '../examples/sampleReport';
import { createEmptyProject } from '../model/operations';
import { ChatAnswerError, chatPrompt, mergeParts, parseChatAnswer } from './chatDraft';

const { reports } = createImportedReportDemo();
const report = reports[0]!;
const [p1, p2] = report.passages;

const PART1 = {
  system: { name: 'Water tank', description: 'A tank with a pump.', boundary: 'The plant' },
  losses: [{ ref: 'L1', text: 'Water damage', passageIds: [p1!.id] }],
  hazards: [{ ref: 'H1', text: 'Tank overflows', lossRefs: ['L1'], passageIds: [p1!.id] }],
  constraints: [],
  events: [{ time: '10:00', actor: 'Operator', description: 'Pump started' }],
  components: [
    { name: 'Operator', kind: 'human', responsibilities: 'Watch the level', passageIds: [p2!.id] },
    { name: 'Tank', kind: 'process', passageIds: [] },
  ],
  links: [
    {
      kind: 'control',
      from: 'Operator',
      to: 'Tank',
      label: 'Start pump',
      status: 'inadequate',
      statusNote: '',
      passageIds: [p2!.id],
    },
  ],
};
const PART2 = {
  findings: [
    {
      ref: 'F1',
      component: 'Operator',
      category: 'processModelFlaw',
      text: 'Believed the tank was empty.',
      believed: 'Tank empty',
      actually: 'Tank full',
      hazardRefs: ['H1'],
      passageIds: [p2!.id],
    },
  ],
  systemicFactors: [],
  recommendations: [],
  critique: [{ passageId: p1!.id, title: 'Blame', question: 'Why did it make sense?', why: '' }],
};

describe('the Claude chat (copy & paste) draft', () => {
  it('writes one prompt with both answer formats and the numbered report', () => {
    const prompt = chatPrompt(reports);
    expect(prompt).toContain('PART 1 matches this JSON schema');
    expect(prompt).toContain('PART 2 matches this JSON schema');
    expect(prompt).toContain(`[${p1!.id}] `);
  });

  it('reads answers in ```json fences with text around them', () => {
    const answer = `Here is part 1:\n\`\`\`json\n${JSON.stringify(PART1)}\n\`\`\`\nTell me when.`;
    const part1 = parseChatAnswer(answer, 1);
    expect(part1.components.map((c) => c.name)).toEqual(['Operator', 'Tank']);
    // Left out by Claude: filled in.
    expect(part1.events[0]!.passageIds).toEqual([]);
    expect(part1.components[1]!.responsibilities).toBe('');
  });

  it('says plainly when an answer is cut off or does not fit', () => {
    const cut = JSON.stringify(PART1).slice(0, 200);
    expect(() => parseChatAnswer(cut, 1)).toThrow(ChatAnswerError);
    expect(() => parseChatAnswer(cut, 1)).toThrow(/cut off/);
    expect(() => parseChatAnswer('no json here', 2)).toThrow(/no JSON/);
    const wrongKind = { ...PART1, components: [{ name: 'X', kind: 'robot' }] };
    expect(() => parseChatAnswer(JSON.stringify(wrongKind), 1)).toThrow(/components\.0\.kind/);
  });

  it('builds the analysis from both parts', () => {
    const draft = mergeParts(
      parseChatAnswer(JSON.stringify(PART1), 1),
      parseChatAnswer(JSON.stringify(PART2), 2),
    );
    const project = applyDraft(createEmptyProject('Tank'), reports, draft, 'ai');
    expect(project.components).toHaveLength(2);
    expect(project.links).toHaveLength(1);
    expect(project.findings.some((f) => f.category === 'processModelFlaw')).toBe(true);
    expect(project.evidence.length).toBeGreaterThan(0);
    expect(project.suggestions[0]).toMatchObject({ source: 'ai', passageId: p1!.id });
  });
});
