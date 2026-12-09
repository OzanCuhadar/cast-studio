import { describe, expect, it } from 'vitest';
import { MAX_RECENT, addRecent, hasUnsavedChanges, removeRecent } from './recentFiles';
import type { CurrentFile, RecentFile } from './recentFiles';

const handle = {} as FileSystemFileHandle;
const entry = (fileName: string, projectId = 'p1'): RecentFile => ({
  fileName,
  projectId,
  projectName: 'Test',
  at: '2026-12-01T10:00:00Z',
  handle,
});

describe('addRecent', () => {
  it('puts the newest file first', () => {
    const list = addRecent([entry('a.json')], entry('b.json'));
    expect(list.map((r) => r.fileName)).toEqual(['b.json', 'a.json']);
  });

  it('moves a file to the top instead of listing it twice', () => {
    const list = addRecent([entry('a.json'), entry('b.json')], entry('b.json'));
    expect(list.map((r) => r.fileName)).toEqual(['b.json', 'a.json']);
  });

  it('keeps the same file name for different projects apart', () => {
    const list = addRecent([entry('a.json', 'p1')], entry('a.json', 'p2'));
    expect(list).toHaveLength(2);
  });

  it(`keeps at most ${MAX_RECENT} files`, () => {
    let list: RecentFile[] = [];
    for (let i = 0; i < MAX_RECENT + 3; i++) list = addRecent(list, entry(`${i}.json`));
    expect(list).toHaveLength(MAX_RECENT);
    expect(list[0]?.fileName).toBe(`${MAX_RECENT + 2}.json`);
  });
});

describe('removeRecent', () => {
  it('removes only that file from the list', () => {
    const list = removeRecent([entry('a.json'), entry('b.json')], entry('a.json'));
    expect(list.map((r) => r.fileName)).toEqual(['b.json']);
  });
});

describe('hasUnsavedChanges', () => {
  const current: CurrentFile = {
    projectId: 'p1',
    fileName: 'a.json',
    handle,
    savedVersion: 'v1',
  };

  it('is false right after saving', () => {
    expect(hasUnsavedChanges({ id: 'p1', updatedAt: 'v1' }, current)).toBe(false);
  });

  it('is true after a change', () => {
    expect(hasUnsavedChanges({ id: 'p1', updatedAt: 'v2' }, current)).toBe(true);
  });

  it('is true for a project that was never saved to a file', () => {
    expect(hasUnsavedChanges({ id: 'p2', updatedAt: 'v1' }, current)).toBe(true);
    expect(hasUnsavedChanges({ id: 'p1', updatedAt: 'v1' }, null)).toBe(true);
  });
});
