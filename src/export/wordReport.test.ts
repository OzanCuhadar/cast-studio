import { Packer } from 'docx';
import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { updateItem } from '../model/operations';
import { toDocument, wordBlocks } from './wordReport';

describe('wordBlocks', () => {
  const project = createWaterTankExample();
  const blocks = wordBlocks(project, new Date('2026-12-01T10:00:00Z'));
  const headings = blocks.filter((b) => b.kind === 'h2').map((b) => ('text' in b ? b.text : ''));

  it('has a section for every CAST step and the gaps', () => {
    expect(headings).toEqual([
      '1 Assemble basic information',
      '2 Model the safety control structure',
      '3 Analyze each component in the loss',
      '4 Identify control structure flaws',
      '5 Create an improvement program',
      'Loss chain',
      'Open gaps',
    ]);
  });

  it('has the loss chain as a table, with the first break marked', () => {
    const i = blocks.findIndex((x) => x.kind === 'h2' && x.text === 'Loss chain');
    const table = blocks.slice(i).find((b) => b.kind === 'table');
    expect(table?.kind === 'table' && table.rows[0]).toEqual([
      'L-1',
      'H-1',
      'SC-1',
      'C-2',
      'F-1',
      'S-1',
      'R-1',
    ]);
    expect(table?.kind === 'table' && table.rows.some((r) => r.includes('! Missing'))).toBe(true);
  });

  it('has a belief gaps table under component analysis', () => {
    const i = blocks.findIndex(
      (x) => x.kind === 'h3' && x.text === 'Process model flaws: overview',
    );
    expect(i).toBeGreaterThan(0);
    const table = blocks[i + 1];
    expect(table?.kind === 'table' && table.rows[0]?.[4]).toBe('FB-2');
  });

  it('places the diagram in step 2', () => {
    const i = blocks.findIndex((b) => b.kind === 'diagram');
    const step2 = blocks.findIndex((b) => b.kind === 'h2' && b.text.startsWith('2 '));
    expect(i).toBe(step2 + 1);
  });

  it('lists recommendations with strength and new hazards', () => {
    const r = project.recommendations[0]!;
    const changed = updateItem(project, 'recommendations', r.id, {
      controlLevel: 'engineering',
      sideEffects: 'May stop the pump',
    });
    const table = wordBlocks(changed).find(
      (b) => b.kind === 'table' && b.header.includes('Strength'),
    );
    expect(table && table.kind === 'table' && table.rows[0]).toContain('Engineering control');
    expect(table && table.kind === 'table' && table.rows[0]).toContain('May stop the pump');
  });

  it('becomes a Word file', async () => {
    const buffer = await Packer.toBuffer(toDocument(blocks));
    // A .docx is a zip file: it starts with "PK".
    expect(buffer.subarray(0, 2).toString()).toBe('PK');
  });
});
