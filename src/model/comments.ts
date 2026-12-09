/**
 * Review comments on CAST items. They are kept in the analysis file, so a team can
 * discuss an analysis by passing the file around (e.g. in GitLab) without a server.
 * Pure functions, unit-tested.
 */
import { newId } from './ids';
import type { Comment, Project } from './schema';

export function addComment(
  project: Project,
  itemId: string,
  author: string,
  text: string,
  now = new Date(),
): Project {
  const body = text.trim();
  if (!body) return project;
  const comment: Comment = {
    id: newId(),
    itemId,
    author: author.trim() || 'Anonymous',
    text: body,
    resolved: false,
    createdAt: now.toISOString(),
  };
  return { ...project, comments: [...project.comments, comment] };
}

export function setCommentResolved(project: Project, id: string, resolved: boolean): Project {
  return {
    ...project,
    comments: project.comments.map((c) => (c.id === id ? { ...c, resolved } : c)),
  };
}

export function deleteComment(project: Project, id: string): Project {
  return { ...project, comments: project.comments.filter((c) => c.id !== id) };
}

export const commentsOn = (project: Project, itemId: string) =>
  project.comments.filter((c) => c.itemId === itemId);

export const openComments = (project: Project) => project.comments.filter((c) => !c.resolved);
