import { describe, expect, it } from 'vitest';
import { createWaterTankExample } from '../examples/waterTank';
import { addComment, deleteComment, openComments, setCommentResolved } from './comments';
import { removeItem } from './operations';

describe('comments', () => {
  const base = createWaterTankExample();
  const hazard = base.hazards[0]!;

  it('adds a comment with author and time, and ignores empty text', () => {
    const p = addComment(
      base,
      hazard.id,
      ' Ozan ',
      'Is this really a hazard?',
      new Date('2026-12-06T09:00:00Z'),
    );
    expect(p.comments).toHaveLength(1);
    expect(p.comments[0]).toMatchObject({ itemId: hazard.id, author: 'Ozan', resolved: false });
    expect(p.comments[0]!.createdAt).toBe('2026-12-06T09:00:00.000Z');
    expect(addComment(base, hazard.id, 'Ozan', '   ').comments).toHaveLength(0);
  });

  it('resolves, reopens and deletes', () => {
    let p = addComment(base, hazard.id, '', 'Check wording');
    const id = p.comments[0]!.id;
    expect(p.comments[0]!.author).toBe('Anonymous');
    p = setCommentResolved(p, id, true);
    expect(openComments(p)).toHaveLength(0);
    p = setCommentResolved(p, id, false);
    expect(openComments(p)).toHaveLength(1);
    expect(deleteComment(p, id).comments).toHaveLength(0);
  });

  it('removes the comments of a deleted item', () => {
    const p = addComment(base, hazard.id, 'A', 'Note');
    expect(removeItem(p, 'hazards', hazard.id).comments).toHaveLength(0);
  });
});
