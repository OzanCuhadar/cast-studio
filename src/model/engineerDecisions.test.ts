import { describe, expect, it } from 'vitest';
import {
  createItemFromPassage,
  createItemFromPassages,
  linkPassages,
  markNotRelevant,
} from './engineerDecisions';
import { createEmptyProject, addItem } from './operations';
import { ProjectSchema } from './schema';
import type { Project } from './schema';

function base(): { project: Project; hazardId: string } {
  const { project, item } = addItem(createEmptyProject('Test'), 'hazards', {
    text: 'Vehicle does not brake for a pedestrian',
    lossIds: [],
  });
  return { project, hazardId: item.id };
}

describe('linkPassages', () => {
  it('links every selected sentence to the item as accepted manual links', () => {
    const { project, hazardId } = base();
    const next = linkPassages(project, hazardId, 'r1', ['2.1', '2.2']);
    expect(next.evidence).toHaveLength(2);
    expect(next.evidence.every((e) => e.source === 'manual' && e.status === 'accepted')).toBe(true);
    expect(next.evidence.map((e) => e.passageId)).toEqual(['2.1', '2.2']);
  });

  it('does not add a second link for a sentence that is already linked', () => {
    const { project, hazardId } = base();
    const once = linkPassages(project, hazardId, 'r1', ['2.1']);
    const twice = linkPassages(once, hazardId, 'r1', ['2.1', '2.1']);
    expect(twice.evidence).toHaveLength(1);
  });

  it('keeps the selected words as the quote', () => {
    const { project, hazardId } = base();
    const next = linkPassages(project, hazardId, 'r1', ['2.1'], '  safety driver  ');
    expect(next.evidence[0]?.quote).toBe('safety driver');
  });

  it('turns a "not relevant" decision into a link', () => {
    const { project, hazardId } = base();
    const dismissed = markNotRelevant(project, {
      itemId: hazardId,
      reportId: 'r1',
      passageId: '2.1',
    });
    const next = linkPassages(dismissed, hazardId, 'r1', ['2.1']);
    expect(next.evidence).toHaveLength(1);
    expect(next.evidence[0]?.status).toBe('accepted');
  });
});

describe('linking over an AI link', () => {
  it('turns the AI link into the engineer’s own and keeps its note', () => {
    const { project, hazardId } = base();
    const withAi: Project = {
      ...project,
      evidence: [
        {
          id: 'e1',
          itemId: hazardId,
          reportId: 'r1',
          passageId: '2.1',
          source: 'ai',
          status: 'accepted',
          note: 'Drafted by Claude',
        },
      ],
    };
    const next = linkPassages(withAi, hazardId, 'r1', ['2.1'], 'no braking');
    expect(next.evidence).toHaveLength(1);
    expect(next.evidence[0]).toMatchObject({
      source: 'manual',
      note: 'Drafted by Claude',
      quote: 'no braking',
    });
  });
});

describe('new items from sentences', () => {
  it('keeps every letter of a box name (whitespace is squashed, nothing else)', () => {
    const result = createItemFromPassage(createEmptyProject('T'), 'components', {
      reportId: 'r1',
      passageId: '1.1',
      text: 'Radar  sensors',
    });
    expect(result!.project.components[0]!.name).toBe('Radar sensors');
  });

  it('creates a box next to the existing boxes, named after the selected words', () => {
    let project = createEmptyProject('Test');
    project = addItem(project, 'components', {
      name: 'Uber ATG',
      kind: 'organization',
      position: { x: 100, y: 50 },
    }).project;
    const result = createItemFromPassages(project, 'components', {
      reportId: 'r1',
      passageIds: ['3.4', '3.5'],
      text: 'Vehicle operator',
      quote: 'Vehicle operator',
    });
    expect(result).not.toBeNull();
    const box = result!.project.components.find((c) => c.id === result!.itemId)!;
    expect(box.name).toBe('Vehicle operator');
    expect(box.position).toEqual({ x: 340, y: 50 });
    const links = result!.project.evidence.filter((e) => e.itemId === box.id);
    expect(links.map((e) => e.passageId)).toEqual(['3.4', '3.5']);
    expect(links.every((e) => e.quote === 'Vehicle operator')).toBe(true);
  });

  it('shortens a long sentence when it becomes a box name', () => {
    const text = 'The automated driving system did not correctly classify the pedestrian in time';
    const result = createItemFromPassage(createEmptyProject('T'), 'components', {
      reportId: 'r1',
      passageId: '1.1',
      text,
    });
    const name = result!.project.components[0]!.name;
    expect(name.length).toBeLessThanOrEqual(60);
    expect(name.endsWith('…')).toBe(true);
  });

  it('creates safety constraints and recommendations from a sentence', () => {
    const passage = { reportId: 'r1', passageId: '5.2', text: 'Monitor the operator.' };
    const c = createItemFromPassage(createEmptyProject('T'), 'constraints', passage);
    expect(c!.project.constraints[0]?.text).toBe('Monitor the operator.');
    const r = createItemFromPassage(createEmptyProject('T'), 'recommendations', passage);
    expect(r!.project.recommendations[0]?.text).toBe('Monitor the operator.');
  });

  it('needs at least one sentence', () => {
    expect(
      createItemFromPassages(createEmptyProject('T'), 'losses', {
        reportId: 'r1',
        passageIds: [],
        text: 'x',
      }),
    ).toBeNull();
  });
});

describe('saved files', () => {
  it('opens links without a quote (files saved before quotes existed)', () => {
    const { project, hazardId } = base();
    const old = {
      ...project,
      evidence: [
        {
          id: 'e1',
          itemId: hazardId,
          reportId: 'r1',
          passageId: '1.1',
          source: 'ai',
          status: 'accepted',
        },
      ],
    };
    expect(ProjectSchema.safeParse(JSON.parse(JSON.stringify(old))).success).toBe(true);
  });
});
