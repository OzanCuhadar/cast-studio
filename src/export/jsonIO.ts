/** Saving a project to a JSON file and opening it again. */
import { ProjectSchema } from '../model/schema';
import type { Project } from '../model/schema';
import { APP_NAME_VERSION } from '../appVersion';

export function serializeProject(project: Project): string {
  // savedWith is for people reading the file; opening it ignores the field.
  return JSON.stringify({ savedWith: APP_NAME_VERSION, ...project }, null, 2);
}

export type ParseResult = { ok: true; project: Project } | { ok: false; error: string };

/** Reads a saved project file. Returns a readable error instead of throwing. */
export function parseProject(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' };
  }
  const result = ProjectSchema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join('.') || '(file)'}: ${issue.message}`)
      .join('; ');
    return { ok: false, error: `This is not a CAST Studio project file. ${details}` };
  }
  return { ok: true, project: result.data };
}

/** "Water tank overflow" → "water-tank-overflow.cast.json" */
export function projectFileName(project: Project): string {
  const slug = project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug || 'cast-project'}.cast.json`;
}
