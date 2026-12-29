import { afterEach, describe, expect, it } from 'vitest';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { readTaskListView, writeTaskListView } from './taskListViewStorage';

const DEFAULT_TASK_LIST_VIEW = { scope: 'all', groupBy: 'people' };

const workspaceId = nextWorkspaceId();
const otherWorkspaceId = nextWorkspaceId();
const KEY = `goodboy:task-list-view:v1:${workspaceId}`;

const SCOPES_OF_0_70_0 = ['for-me', 'all'] as const;
const GROUPINGS_OF_0_70_0 = ['source', 'status', 'project', 'none'] as const;

const SAVED_IN_0_70_0 = SCOPES_OF_0_70_0.flatMap((scope) =>
  GROUPINGS_OF_0_70_0.map((groupBy) => ({ scope, groupBy })),
);

afterEach(() => {
  localStorage.clear();
});

describe('task list view storage', () => {
  it('opens on every task, yours first, when nothing was saved', () => {
    expect(readTaskListView({ workspaceId })).toEqual(DEFAULT_TASK_LIST_VIEW);
  });

  it('round-trips the scope and the grouping per workspace', () => {
    writeTaskListView({ workspaceId, view: { scope: 'all', groupBy: 'status' } });

    expect(readTaskListView({ workspaceId })).toEqual({ scope: 'all', groupBy: 'status' });
    expect(readTaskListView({ workspaceId: otherWorkspaceId })).toEqual(DEFAULT_TASK_LIST_VIEW);
  });

  it.each(SAVED_IN_0_70_0)('keeps a view saved in 0.70.0: $scope by $groupBy', (view) => {
    localStorage.setItem(KEY, JSON.stringify(view));

    expect(readTaskListView({ workspaceId })).toEqual(view);
  });

  it.each(SCOPES_OF_0_70_0)('keeps %s with the new grouping, in words 0.70.0 reads', (scope) => {
    writeTaskListView({ workspaceId, view: { scope, groupBy: 'people' } });

    expect(readTaskListView({ workspaceId })).toEqual({ scope, groupBy: 'people' });
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    expect(stored).toMatchObject({ scope, groupBy: 'source' });
  });

  it('falls back on a corrupted value instead of throwing', () => {
    localStorage.setItem(KEY, JSON.stringify({ scope: 'mine', groupBy: 'color' }));

    expect(readTaskListView({ workspaceId })).toEqual(DEFAULT_TASK_LIST_VIEW);
  });
});
