import type { CollectionKey, Project } from './schema';

/** The screen where an item is edited, e.g. a finding opens its box in step 3. */
export function itemPath(project: Project, key: CollectionKey, id: string): string {
  switch (key) {
    case 'losses':
    case 'hazards':
    case 'constraints':
    case 'events':
    case 'questions':
      return '/step/1';
    case 'components':
      return `/step/3?component=${id}`;
    case 'links':
      return '/step/2';
    case 'findings': {
      const finding = project.findings.find((f) => f.id === id);
      return finding ? `/step/3?component=${finding.componentId}` : '/step/3';
    }
    case 'systemicFactors':
      return '/step/4';
    case 'recommendations':
      return '/step/5';
  }
}

/**
 * Where to go after a project is opened: the AI check if it has suggestions (sample demo),
 * the report if it has one, otherwise step 1.
 */
export function startPage(project: { reports: unknown[]; suggestions?: unknown[] } | null): string {
  if (!project) return '/';
  if (project.reports.length > 0 && (project.suggestions?.length ?? 0) > 0) return '/check';
  if (project.reports.length > 0) return '/report';
  return '/step/1';
}
