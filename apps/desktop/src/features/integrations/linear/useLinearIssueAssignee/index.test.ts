import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { linearUpdateIssueAssignee, type LinearIssue } from '../client';
import { useLinearIssueAssignee } from './index';

vi.mock('../client', () => ({ linearUpdateIssueAssignee: vi.fn() }));

const updateAssignee = vi.mocked(linearUpdateIssueAssignee);
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-northwind' });

const ISSUE: LinearIssue = {
  id: 'issue-1',
  identifier: 'NW-42',
  title: 'Round half to even in exportTotals',
  description: 'Body',
  url: 'https://linear.app/northwind/issue/NW-42',
  state: { name: 'In Progress', type: 'started' },
  assignee: { name: 'Ada Harbor' },
  team: { key: 'NW' },
  updatedAt: '2026-07-23T10:00:00Z',
};

const MIRA = { assigneeId: 'user-mira', name: 'Mira Cascadia' };
const NOBODY = { assigneeId: null, name: null };

beforeEach(() => {
  updateAssignee.mockReset();
});

describe('useLinearIssueAssignee', () => {
  it('runs saves of one issue in order and keeps the newest choice on screen', async () => {
    const resolvers: Array<(value: { name: string } | null) => void> = [];
    updateAssignee.mockImplementation(
      () =>
        new Promise((done) => {
          resolvers.push(done);
        }),
    );
    const { result } = renderHook(() =>
      useLinearIssueAssignee({ issue: ISSUE, workspaceId: WORKSPACE_ID }),
    );

    let first: Promise<void> | undefined;
    let second: Promise<void> | undefined;
    act(() => {
      first = result.current.change?.(MIRA);
      second = result.current.change?.(NOBODY);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(updateAssignee).toHaveBeenCalledTimes(1);
    expect(result.current.assignee).toBeNull();

    await act(async () => {
      resolvers[0]?.({ name: 'Mira Cascadia' });
      await first;
    });
    expect(result.current.assignee).toBeNull();
    expect(updateAssignee).toHaveBeenCalledTimes(2);
    expect(updateAssignee.mock.calls[1]?.[0].assigneeId).toBeNull();

    await act(async () => {
      resolvers[1]?.(null);
      await second;
    });
    expect(result.current.assignee).toBeNull();
  });

  it('keeps a newer choice when an older save fails, and rolls back to the last confirmed one', async () => {
    let refuse: (reason: Error) => void = () => undefined;
    updateAssignee.mockRejectedValueOnce(new Error('first refused'));
    updateAssignee.mockReturnValueOnce(
      new Promise((_done, fail) => {
        refuse = fail;
      }),
    );
    const { result } = renderHook(() =>
      useLinearIssueAssignee({ issue: ISSUE, workspaceId: WORKSPACE_ID }),
    );

    let first: Promise<void> | undefined;
    let second: Promise<void> | undefined;
    act(() => {
      first = result.current.change?.(MIRA);
      second = result.current.change?.(NOBODY);
    });
    await act(async () => {
      await first?.catch(() => undefined);
    });
    expect(result.current.assignee).toBeNull();

    await act(async () => {
      refuse(new Error('second refused'));
      await second?.catch(() => undefined);
    });
    expect(result.current.assignee).toEqual({ name: 'Ada Harbor' });
  });

  it('keeps writes in order when the view is closed and reopened', async () => {
    const resolvers: Array<(value: { name: string } | null) => void> = [];
    updateAssignee.mockImplementation(
      () =>
        new Promise((done) => {
          resolvers.push(done);
        }),
    );
    const closed = renderHook(() =>
      useLinearIssueAssignee({ issue: ISSUE, workspaceId: WORKSPACE_ID }),
    );
    let first: Promise<void> | undefined;
    act(() => {
      first = closed.result.current.change?.(MIRA);
    });
    closed.unmount();

    const reopened = renderHook(() =>
      useLinearIssueAssignee({ issue: ISSUE, workspaceId: WORKSPACE_ID }),
    );
    let second: Promise<void> | undefined;
    act(() => {
      second = reopened.result.current.change?.(NOBODY);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(updateAssignee).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolvers[0]?.({ name: 'Mira Cascadia' });
      await first;
    });
    expect(updateAssignee).toHaveBeenCalledTimes(2);
    expect(updateAssignee.mock.calls[1]?.[0].assigneeId).toBeNull();

    await act(async () => {
      resolvers[1]?.(null);
      await second;
    });
    expect(reopened.result.current.assignee).toBeNull();
  });
});
