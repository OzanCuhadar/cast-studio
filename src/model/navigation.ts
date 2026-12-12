import { allItems } from './items';
import type { CollectionKey, Project } from './schema';

/** The screen where an item is edited, e.g. a finding opens its box in step 3. */
export function itemPath(project: Project, key: CollectionKey, id: string): string {
  switch (key) {
    case 'losses':
    case 'hazards':
    case 'constraints':
    case 'events':
    case 'questions':
      return `/step/1?item=${id}`;
    case 'components':
      return `/step/3?component=${id}`;
    case 'links':
      return '/step/2';
    case 'findings': {
      const finding = project.findings.find((f) => f.id === id);
      return finding ? `/step/3?component=${finding.componentId}&item=${id}` : '/step/3';
    }
    case 'systemicFactors':
    case 'assumptions':
      return `/step/4?item=${id}`;
    case 'recommendations':
      return `/step/5?item=${id}`;
  }
}

/** Whether the analysis has any CAST item yet (a draft or the engineer's own work). */
export function hasItems(project: Project): boolean {
  return allItems(project).length > 0;
}

/**
 * Where to go after a project is opened: the check if a draft made suggestions, the report
 * if it has one but nothing is analysed yet, otherwise step 1.
 */
export function startPage(project: Project | null): string {
  if (!project) return '/';
  if (project.reports.length > 0 && project.suggestions.length > 0) return '/check';
  if (project.reports.length > 0 && !hasItems(project)) return '/report';
  return '/step/1';
}
