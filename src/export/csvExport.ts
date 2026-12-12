/**
 * The improvement program as CSV, to paste into Excel or import into Jira.
 * One row per recommendation. Pure function, unit-tested.
 */
import { findItem } from '../model/items';
import { CONTROL_LEVEL, PRIORITY_LABEL, STATUS_LABEL } from '../model/labels';
import type { Project } from '../model/schema';
import { CHAIN_COLUMNS, CHAIN_LABEL, lossChains } from '../model/trace';

/** Quotes a value when it contains a comma, quote or line break (RFC 4180). */
export function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export const CSV_COLUMNS = [
  'Code',
  'Recommendation',
  'Addresses',
  'Strength',
  'Priority',
  'Owner',
  'Status',
  'Due date',
  'Could create new hazards',
  'Leading indicator',
];

export function recommendationsCsv(project: Project): string {
  const codes = (ids: string[]) => ids.map((id) => findItem(project, id)?.code ?? '?').join(', ');
  const rows = project.recommendations.map((r) => [
    r.code,
    r.text,
    codes(r.addressesIds),
    r.controlLevel ? CONTROL_LEVEL[r.controlLevel].label : '',
    PRIORITY_LABEL[r.priority],
    r.owner,
    STATUS_LABEL[r.status],
    r.dueDate,
    r.sideEffects,
    r.leadingIndicator,
  ]);
  // A byte order mark so Excel reads umlauts and other accents correctly.
  return `\uFEFF${[CSV_COLUMNS, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

/** The loss chain (Traceability → Chain) as CSV: one row per path, codes and texts per column. */
export function lossChainCsv(project: Project): string {
  const header = [...CHAIN_COLUMNS.map((c) => CHAIN_LABEL[c]), 'Missing'];
  const rows = lossChains(project).map((row) => [
    ...CHAIN_COLUMNS.map((c) => row.cells[c].map((i) => `${i.code} ${i.label}`).join('; ')),
    row.missing ? `${CHAIN_LABEL[row.missing.column]}: ${row.missing.text}` : '',
  ]);
  return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}
