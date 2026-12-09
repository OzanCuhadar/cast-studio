import { describe, expect, it } from 'vitest';
import { createImportedReportDemo } from '../examples/sampleReport';
import {
  createItemFromPassage,
  markImportant,
  markNotRelevant,
  unlinkPassage,
} from '../model/engineerDecisions';
import { addItem } from '../model/operations';
import { rankPassages, stem, tokenize } from './relevance';

const project = createImportedReportDemo();
const reportId = project.reports[0]!.id;
const idOf = (code: string) =>
  [...project.components, ...project.hazards, ...project.events].find((i) => i.code === code)!.id;
const levelOf = (ranked: ReturnType<typeof rankPassages>, passageId: string) =>
  ranked.find((r) => r.passage.id === passageId)?.level;

describe('tokenize', () => {
  it('drops small and common words and stems the rest', () => {
    expect(tokenize('The sensors were filling the tanks')).toEqual(['sensor', 'fill', 'tank']);
    expect(stem('readings')).toBe('read');
  });
});

describe('rankPassages', () => {
  it('ranks linked sentences green, then strong matches orange, then weaker ones grey', () => {
    const ranked = rankPassages(project, idOf('C-2'));
    expect(levelOf(ranked, '2.3')).toBe('important');
    expect(ranked[0]?.level).toBe('important');
    const levels = ranked.map((r) => r.level);
    expect(levels.indexOf('maybe')).toBeLessThan(levels.lastIndexOf('mentioned'));
  });

  it('finds sentences about a box that nothing links yet', () => {
    const withSensor = addItem(project, 'components', {
      name: 'Level sensor',
      kind: 'process',
      position: { x: 0, y: 0 },
    });
    const ranked = rankPassages(withSensor.project, withSensor.item.id);
    expect(ranked.map((r) => r.passage.id)).toEqual(expect.arrayContaining(['2.1', '2.2', '3.1']));
    expect(ranked.every((r) => r.level !== 'important')).toBe(true);
  });

  it('learns: marking a sentence important moves similar sentences up', () => {
    const hazard = idOf('H-2'); // "Water reaches electrical equipment."
    const before = rankPassages(project, hazard).find((r) => r.passage.id === '2.6');
    const after = rankPassages(
      markImportant(project, { itemId: hazard, reportId, passageId: '2.5' }),
      hazard,
    ).find((r) => r.passage.id === '2.6');
    expect(after?.score ?? 0).toBeGreaterThan(before?.score ?? 0);
  });

  it('puts sentences marked not relevant at the bottom, and Undo brings them back', () => {
    const box = idOf('C-2');
    const ref = { itemId: box, reportId, passageId: '2.5' };
    const hidden = rankPassages(markNotRelevant(project, ref), box);
    expect(hidden.at(-1)?.passage.id).toBe('2.5');
    expect(hidden.at(-1)?.level).toBe('notRelevant');

    const undone = rankPassages(unlinkPassage(markNotRelevant(project, ref), ref), box);
    expect(levelOf(undone, '2.5')).not.toBe('notRelevant');
  });
});

describe('createItemFromPassage', () => {
  it('creates an event from a sentence and links it', () => {
    const passage = project.reports[0]!.passages.find((p) => p.id === '2.2')!;
    const result = createItemFromPassage(project, 'events', {
      reportId,
      passageId: '2.2',
      text: passage.text,
    });
    const event = result?.project.events.find((e) => e.id === result.itemId);
    expect(event?.description).toBe(passage.text);
    expect(levelOf(rankPassages(result!.project, result!.itemId), '2.2')).toBe('important');
  });

  it('needs a box for a finding', () => {
    expect(
      createItemFromPassage(project, 'findings', { reportId, passageId: '2.2', text: 'x' }),
    ).toBeNull();
  });
});
