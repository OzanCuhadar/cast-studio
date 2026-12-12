/**
 * The CAST report as a Word document (.docx), for teams that copy it into their own
 * report template. The content is first laid out as simple blocks (pure, unit-tested),
 * then turned into Word with the docx library.
 */
import {
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { linkedPassages } from '../model/evidence';
import { beliefGaps } from '../model/beliefGaps';
import { beliefText } from '../model/findingText';
import { findItem } from '../model/items';
import {
  COMPONENT_KIND_LABEL,
  CONTROL_LEVEL,
  FINDING_CATEGORY,
  LINK_KIND_LABEL,
  LINK_STATUS,
  PRIORITY_LABEL,
  STATUS_LABEL,
  SYSTEMIC_CATEGORY,
  UCA_LABEL,
} from '../model/labels';
import type { FindingCategory, Project } from '../model/schema';
import { checkProject } from '../rules/completeness';
import { CHAIN_COLUMNS, CHAIN_LABEL, lossChains } from '../model/trace';
import { STEP_NAMES } from '../model/labels';
import { APP_NAME_VERSION } from '../appVersion';
import { draftNote, draftSummary } from '../model/draftMarks';

export type Block =
  | { kind: 'h1' | 'h2' | 'h3'; text: string }
  | { kind: 'p'; text: string; muted?: boolean }
  | { kind: 'item'; code: string; text: string; extra?: string }
  | { kind: 'table'; header: string[]; rows: string[][] }
  | { kind: 'diagram' };

const CATEGORIES = Object.keys(FINDING_CATEGORY) as FindingCategory[];

/** The report as blocks: headings, paragraphs, items with codes, tables and the diagram. */
export function wordBlocks(project: Project, now = new Date()): Block[] {
  const out: Block[] = [];
  const codes = (ids: string[]) => ids.map((id) => findItem(project, id)?.code ?? '?').join(', ');
  const join = (...parts: string[]) => parts.filter(Boolean).join(' · ');
  const source = (id: string) => {
    const p = linkedPassages(project, id);
    const draft = draftNote(findItem(project, id) ?? {})
      .trim()
      .replace(/^\(|\)$/g, '');
    return join(p.length > 0 ? `report ${p.join(', ')}` : '', draft);
  };
  const none = () => out.push({ kind: 'p', text: 'None yet.', muted: true });
  const name = (id: string) => project.components.find((c) => c.id === id)?.name || '?';

  out.push(
    { kind: 'h1', text: project.name },
    {
      kind: 'p',
      text: `CAST analysis (Causal Analysis based on System Theory), exported from ${APP_NAME_VERSION} on ${now.toISOString().slice(0, 10)}.`,
      muted: true,
    },
    ...(draftSummary(project)
      ? [{ kind: 'p' as const, text: draftSummary(project), muted: true }]
      : []),
  );

  // ---- Step 1 ----
  const { system } = project;
  out.push({ kind: 'h2', text: `1 ${STEP_NAMES[1].full}` });
  if (system.name) out.push({ kind: 'p', text: `System: ${system.name}` });
  if (system.boundary) out.push({ kind: 'p', text: `Boundary: ${system.boundary}` });
  if (system.description) out.push({ kind: 'p', text: `What happened: ${system.description}` });

  out.push({ kind: 'h3', text: 'Losses' });
  for (const l of project.losses)
    out.push({ kind: 'item', code: l.code, text: l.text, extra: source(l.id) });
  if (project.losses.length === 0) none();

  out.push({ kind: 'h3', text: 'Hazards' });
  for (const h of project.hazards) {
    out.push({
      kind: 'item',
      code: h.code,
      text: h.text,
      extra: join(h.lossIds.length > 0 ? `leads to ${codes(h.lossIds)}` : '', source(h.id)),
    });
  }
  if (project.hazards.length === 0) none();

  out.push({ kind: 'h3', text: 'Safety constraints' });
  for (const c of project.constraints) {
    out.push({
      kind: 'item',
      code: c.code,
      text: c.text,
      extra: join(c.hazardIds.length > 0 ? `prevents ${codes(c.hazardIds)}` : '', source(c.id)),
    });
  }
  if (project.constraints.length === 0) none();

  out.push({ kind: 'h3', text: 'Timeline of events' });
  if (project.events.length > 0) {
    out.push({
      kind: 'table',
      header: ['Code', 'Time', 'Who or what', 'What happened'],
      rows: project.events.map((e) => [e.code, e.time, e.actor, e.description]),
    });
  } else none();

  if (project.questions.length > 0) {
    out.push({ kind: 'h3', text: 'Questions the analysis must answer' });
    for (const q of project.questions) {
      out.push({
        kind: 'item',
        code: q.code,
        text: q.text,
        extra: join(
          q.eventIds.length > 0 ? `raised by ${codes(q.eventIds)}` : '',
          q.answeredByIds.length > 0 ? `answered by ${codes(q.answeredByIds)}` : 'open',
        ),
      });
    }
  }

  // ---- Step 2 ----
  out.push({ kind: 'h2', text: `2 ${STEP_NAMES[2].full}` });
  if (project.components.length > 0) out.push({ kind: 'diagram' });
  if (project.links.length > 0) {
    out.push({
      kind: 'table',
      header: ['Code', 'Type', 'From', 'To', 'What is sent', 'At the time of the accident'],
      rows: project.links.map((l) => [
        l.code,
        LINK_KIND_LABEL[l.kind],
        name(l.sourceId),
        name(l.targetId),
        l.label,
        `${LINK_STATUS[l.status].short}${l.statusNote ? `: ${l.statusNote}` : ''}`,
      ]),
    });
  } else if (project.components.length === 0) none();

  // ---- Step 3 ----
  out.push({ kind: 'h2', text: `3 ${STEP_NAMES[3].full}` });
  for (const c of project.components) {
    out.push({
      kind: 'h3',
      text: `${c.code} ${c.name || 'Unnamed'} (${COMPONENT_KIND_LABEL[c.kind]})`,
    });
    const findings = project.findings.filter((f) => f.componentId === c.id);
    if (findings.length === 0) out.push({ kind: 'p', text: 'No findings yet.', muted: true });
    for (const category of CATEGORIES) {
      const items = findings.filter((f) => f.category === category);
      if (items.length === 0) continue;
      out.push({ kind: 'p', text: FINDING_CATEGORY[category].title, muted: true });
      for (const f of items) {
        const about = [...f.linkIds, ...f.eventIds];
        out.push({
          kind: 'item',
          code: f.code,
          text: f.text,
          extra: join(
            f.ucaType ? `unsafe control action: ${UCA_LABEL[f.ucaType].toLowerCase()}` : '',
            (f.believed || f.actually) && f.text !== beliefText(f.believed, f.actually)
              ? `believed: ${f.believed || '–'}; actually: ${f.actually || '–'}`
              : '',
            about.length > 0 ? `about ${codes(about)}` : '',
            source(f.id),
          ),
        });
      }
    }
  }
  if (project.components.length === 0) none();
  const gapsInBelief = beliefGaps(project);
  if (gapsInBelief.length > 0) {
    out.push({ kind: 'h3', text: 'Process model flaws: overview' });
    out.push({
      kind: 'table',
      header: [
        'Component',
        'Finding',
        'It believed',
        'But actually',
        'Feedback that should have told it',
      ],
      rows: gapsInBelief.map((g) => [
        `${g.boxCode} ${g.boxName}`,
        g.code,
        g.believed,
        g.actually,
        g.feedback.join(', '),
      ]),
    });
  }

  // ---- Step 4 ----
  out.push({ kind: 'h2', text: `4 ${STEP_NAMES[4].full}` });
  for (const s of project.systemicFactors) {
    out.push({
      kind: 'item',
      code: s.code,
      text: `(${SYSTEMIC_CATEGORY[s.category].title}) ${s.text}`,
      extra: join(
        s.findingIds.length > 0 ? `shown by ${codes(s.findingIds)}` : '',
        s.involvedIds.length > 0 ? `involves ${codes(s.involvedIds)}` : '',
        source(s.id),
      ),
    });
  }
  if (project.systemicFactors.length === 0) none();
  if (project.assumptions.length > 0) {
    out.push({ kind: 'h3', text: 'Assumptions that turned out false' });
    out.push({
      kind: 'table',
      header: ['Code', 'What was assumed', 'What showed it was false', 'What to watch', 'Held by'],
      rows: project.assumptions.map((a) => [
        a.code,
        a.text,
        a.evidence,
        a.indicator,
        codes([...a.componentIds, ...a.systemicFactorIds]),
      ]),
    });
  }

  // ---- Step 5 ----
  out.push({ kind: 'h2', text: `5 ${STEP_NAMES[5].full}` });
  if (project.recommendations.length > 0) {
    out.push({
      kind: 'table',
      header: [
        'Code',
        'Recommendation',
        'Addresses',
        'Strength',
        'Priority',
        'Owner',
        'Status',
        'Due',
        'New hazards?',
        'Leading indicator',
      ],
      rows: project.recommendations.map((r) => [
        r.code,
        join(
          r.text,
          project.constraints.find((c) => c.id === r.constraintId)
            ? `→ ${project.constraints.find((c) => c.id === r.constraintId)!.code}`
            : '',
        ),
        codes(r.addressesIds),
        r.controlLevel ? CONTROL_LEVEL[r.controlLevel].label : '',
        PRIORITY_LABEL[r.priority],
        r.owner,
        STATUS_LABEL[r.status],
        r.dueDate,
        r.sideEffects,
        r.leadingIndicator,
      ]),
    });
  } else none();

  // ---- Loss chain ----
  const chains = lossChains(project);
  if (chains.length > 0) {
    out.push({ kind: 'h2', text: 'Loss chain' });
    out.push({
      kind: 'p',
      text: 'Each row follows one loss to the safety constraint that was not enforced, the component and finding that show how, the systemic factor behind it and the recommendation.',
      muted: true,
    });
    out.push({
      kind: 'table',
      header: CHAIN_COLUMNS.map((c) => CHAIN_LABEL[c]),
      rows: chains.map((row) =>
        CHAIN_COLUMNS.map((c) =>
          row.cells[c].length > 0
            ? row.cells[c].map((i) => i.code).join(', ')
            : row.missing?.column === c
              ? '! Missing'
              : '',
        ),
      ),
    });
  }

  // ---- Gaps ----
  out.push({ kind: 'h2', text: 'Open gaps' });
  const gaps = checkProject(project);
  for (const g of gaps) {
    out.push({
      kind: 'p',
      text: `${g.severity === 'missing' ? '! Missing' : '? Check'} (step ${g.step}): ${g.message}`,
    });
  }
  if (gaps.length === 0) out.push({ kind: 'p', text: 'No gaps found.' });

  if (project.reports.length > 0) {
    out.push({ kind: 'h2', text: 'Sources' });
    for (const r of project.reports) {
      out.push({ kind: 'p', text: `${r.name} (${r.passages.length} numbered sentences)` });
    }
  }
  return out;
}

/** The diagram picture: PNG data URL and its size in pixels. */
export interface DiagramPicture {
  dataUrl: string;
  width: number;
  height: number;
}

const HEADING = { h1: HeadingLevel.TITLE, h2: HeadingLevel.HEADING_1, h3: HeadingLevel.HEADING_2 };
/** Widest picture that fits an A4 page with normal margins, in pixels at 96 dpi. */
const PAGE_WIDTH = 600;

function cell(text: string, header = false): TableCell {
  return new TableCell({
    children: [
      new Paragraph({ children: [new TextRun({ text: text || '–', bold: header, size: 18 })] }),
    ],
    shading: header ? { type: ShadingType.CLEAR, fill: 'EEF2FA', color: 'auto' } : undefined,
  });
}

/** Turns the blocks into a Word document. */
export function toDocument(blocks: Block[], diagram?: DiagramPicture): Document {
  const children: (Paragraph | Table)[] = [];
  for (const b of blocks) {
    switch (b.kind) {
      case 'h1':
      case 'h2':
      case 'h3':
        children.push(new Paragraph({ text: b.text, heading: HEADING[b.kind] }));
        break;
      case 'p':
        children.push(
          new Paragraph({
            children: [new TextRun({ text: b.text, color: b.muted ? '5D6272' : undefined })],
          }),
        );
        break;
      case 'item':
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({ text: `${b.code} `, bold: true }),
              new TextRun(b.text || '–'),
              ...(b.extra ? [new TextRun({ text: ` (${b.extra})`, color: '5D6272' })] : []),
            ],
          }),
        );
        break;
      case 'table':
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ tableHeader: true, children: b.header.map((h) => cell(h, true)) }),
              ...b.rows.map((r) => new TableRow({ children: r.map((c) => cell(c)) })),
            ],
          }),
          new Paragraph(''),
        );
        break;
      case 'diagram':
        if (diagram) {
          const scale = Math.min(1, PAGE_WIDTH / diagram.width);
          children.push(
            new Paragraph({
              children: [
                new ImageRun({
                  type: 'png',
                  data: diagram.dataUrl,
                  transformation: {
                    width: Math.round(diagram.width * scale),
                    height: Math.round(diagram.height * scale),
                  },
                  altText: {
                    name: 'Control structure',
                    description: 'Safety control structure diagram',
                    title: 'Control structure',
                  },
                }),
              ],
            }),
          );
        }
        break;
    }
  }
  return new Document({
    creator: 'CAST Studio',
    title: blocks[0]?.kind === 'h1' ? blocks[0].text : 'CAST analysis',
    sections: [{ children }],
  });
}

export async function buildWordReport(project: Project, diagram?: DiagramPicture): Promise<Blob> {
  return Packer.toBlob(toDocument(wordBlocks(project), diagram));
}
