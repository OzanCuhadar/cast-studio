import { describe, expect, it } from 'vitest';
import { createImportedReportDemo } from '../examples/sampleReport';
import { createWaterTankExample } from '../examples/waterTank';
import { addItem, createEmptyProject, updateItem } from '../model/operations';
import { buildMarkdownReport, mermaidDiagram } from './markdownReport';

const date = new Date('2026-12-01T10:00:00Z');

describe('buildMarkdownReport', () => {
  const md = buildMarkdownReport(createWaterTankExample(), date);

  it('has a section for every CAST step', () => {
    for (const heading of [
      '## 1 Assemble basic information',
      '## 2 Model the safety control structure',
      '## 3 Analyze each component in the loss',
      '## 4 Identify control structure flaws',
      '## 5 Create an improvement program',
      '## Open gaps',
    ]) {
      expect(md).toContain(heading);
    }
    expect(md).toMatch(/exported from CAST Studio \d+\.\d+\.\d+ on 2026-12-01/);
  });

  it('contains the items with their links', () => {
    expect(md).toContain('- **H-1** Tank level exceeds the safe maximum. → leads to L-1');
    expect(md).toContain('### C-2 Tank controller (Controller)');
    expect(md).toContain('answered by F-3');
    expect(md).toContain(
      '| R-1 | Show a warning when new level data stops arriving. | S-1 | – | High |',
    );
  });

  it('has the belief gaps table, the leading indicator and the constraint made from a fix', () => {
    expect(md).toContain('### Process model flaws: overview');
    expect(md).toContain(
      '| C-2 Tank controller | F-3 | The level was 62 %, so filling could continue. | The tank was almost full and still rising. | FB-2 |',
    );
    let project = createWaterTankExample();
    const r1 = project.recommendations[0]!;
    const added = addItem(project, 'constraints', { text: 'Warn on old data.', hazardIds: [] });
    project = updateItem(added.project, 'recommendations', r1.id, {
      leadingIndicator: 'Warnings per month',
      constraintId: added.item.id,
    });
    const out = buildMarkdownReport(project, date);
    expect(out).toContain('stops arriving. (→ SC-2) |');
    expect(out).toContain('| Warnings per month |');
  });

  it('lists the open gaps', () => {
    expect(md).toContain(
      '! Missing (step 1): H-2 · Water reaches electrical equipment has no safety constraint.',
    );
  });

  it('cites report sentences when the analysis is backed by a report', () => {
    expect(buildMarkdownReport(createImportedReportDemo(), date)).toContain('_(report 2.3)_');
  });

  it('still works for an empty analysis', () => {
    expect(buildMarkdownReport(createEmptyProject('Empty'), date)).toContain('_None yet._');
  });
});

describe('mermaidDiagram', () => {
  it('draws boxes, control actions (solid) and feedback (dotted)', () => {
    const graph = mermaidDiagram(createWaterTankExample());
    expect(graph.split('\n')[0]).toBe('graph TD');
    expect(graph).toContain('n2["C-2 Tank controller"]');
    expect(graph).toContain('n1 -->|"CA-1 Stop filling"| n2');
    expect(graph).toContain('n2 -.->|"FB-1 Displayed level"| n1');
  });
});

describe('new CAST fields in the export', () => {
  it('shows the unsafe control action type, fix strength and new hazards', () => {
    let project = createWaterTankExample();
    const f = project.findings.find((x) => x.category === 'contribution')!;
    project = updateItem(project, 'findings', f.id, { ucaType: 'wrongTiming' });
    const r = project.recommendations[0]!;
    project = updateItem(project, 'recommendations', r.id, {
      controlLevel: 'eliminate',
      sideEffects: 'Tank may run dry',
    });
    const md = buildMarkdownReport(project, date);
    expect(md).toContain('[unsafe control action: too early, too late or wrong order]');
    expect(md).toContain('Eliminate the hazard');
    expect(md).toContain('Tank may run dry');
  });

  it('draws coordination and disturbance arrows in Mermaid', () => {
    let project = createWaterTankExample();
    const [a, b] = project.components;
    project = addItem(project, 'links', {
      kind: 'coordination',
      sourceId: a!.id,
      targetId: b!.id,
      label: 'Handover',
    }).project;
    project = addItem(project, 'links', {
      kind: 'disturbance',
      sourceId: a!.id,
      targetId: b!.id,
      label: 'Rain',
    }).project;
    const graph = mermaidDiagram(project);
    expect(graph).toContain('<-.->|"CO-1 Handover"|');
    expect(graph).toContain('==>|"D-1 Rain"|');
  });
});
