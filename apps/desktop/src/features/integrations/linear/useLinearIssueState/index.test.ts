import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { linearUpdateIssueState, type LinearIssue } from '../client';
import { useLinearIssueState } from './index';

vi.mock('../client', () => ({ linearUpdateIssueState: vi.fn() }));

const updateState = vi.mocked(linearUpdateIssueState);
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-northwind' });

const ISSUE: LinearIssue = {
  id: 'issue-1',
  identifier: 'NW-42',
  title: 'Round half to even in exportTotals',
  description: 'Body',
  url: 'https://linear.app/northwind/issue/NW-42',
  state: { name: 'In Progress', type: 'started' },
  team: { key: 'NW' },
  updatedAt: '2026-07-23T10:00:00Z',
};

const DONE = { stateId: 'state-done', name: 'Done', type: 'completed' } as const;

beforeEach(() => {
  updateState.mockReset();
});

describe('useLinearIssueState', () => {
  it('shows the picked status at once and keeps it when the host agrees', async () => {
    let resolve: (value: { name: string; type: string }) => void = () => undefined;
    updateState.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const { result } = renderHook(() =>
      useLinearIssueState({ issue: ISSUE, workspaceId: WORKSPACE_ID }),
    );

    let pending: Promise<void> | undefined;
    act(() => {
      pending = result.current.change?.(DONE);
    });
    expect(result.current.state).toEqual({ name: 'Done', type: 'completed' });

    await act(async () => {
      resolve({ name: 'Done', type: 'completed' });
      await pending;
    });
    expect(result.current.state).toEqual({ name: 'Done', type: 'completed' });
  });

  it('puts the old status back and rethrows when the host refuses', async () => {
    updateState.mockRejectedValueOnce(new Error('Linear is unreachable'));
    const { result } = renderHook(() =>
      useLinearIssueState({ issue: ISSUE, workspaceId: WORKSPACE_ID }),
    );

    let failure: unknown = null;
    await act(async () => {
      await result.current.change?.(DONE).catch((error: unknown) => {
        failure = error;
      });
    });

    expect(failure).toBeInstanceOf(Error);
    expect(result.current.state).toEqual({ name: 'In Progress', type: 'started' });
  });

  it('runs saves of one issue in order and keeps the newest choice on screen', async () => {
    const resolvers: Array<(value: { name: string; type: string }) => void> = [];
    updateState.mockImplementation(
      () =>
        new Promise((done) => {
          resolvers.push(done);
        }),
    );
    const { result } = renderHook(() =>
      useLinearIssueState({ issue: ISSUE, workspaceId: WORKSPACE_ID }),
    );

    let first: Promise<void> | undefined;
    let second: Promise<void> | undefined;
    act(() => {
      first = result.current.change?.(DONE);
      second = result.current.change?.({ stateId: 'state-todo', name: 'Todo', type: 'unstarted' });
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(updateState).toHaveBeenCalledTimes(1);
    expect(result.current.state).toEqual({ name: 'Todo', type: 'unstarted' });

    await act(async () => {
      resolvers[0]?.({ name: 'Done', type: 'completed' });
      await first;
    });
    expect(result.current.state).toEqual({ name: 'Todo', type: 'unstarted' });
    expect(updateState).toHaveBeenCalledTimes(2);
    expect(updateState.mock.calls[1]?.[0].stateId).toBe('state-todo');

    await act(async () => {
      resolvers[1]?.({ name: 'Todo', type: 'unstarted' });
      await second;
    });
    expect(result.current.state).toEqual({ name: 'Todo', type: 'unstarted' });
  });

  it('keeps a newer choice when an older save fails, and rolls back to the last confirmed one', async () => {
    let refuse: (reason: Error) => void = () => undefined;
    updateState.mockRejectedValueOnce(new Error('first refused'));
    updateState.mockReturnValueOnce(
      new Promise((_done, fail) => {
        refuse = fail;
      }),
    );
    const { result } = renderHook(() =>
      useLinearIssueState({ issue: ISSUE, workspaceId: WORKSPACE_ID }),
    );

    let first: Promise<void> | undefined;
    let second: Promise<void> | undefined;
    act(() => {
      first = result.current.change?.(DONE);
      second = result.current.change?.({ stateId: 'state-todo', name: 'Todo', type: 'unstarted' });
    });
    await act(async () => {
      await first?.catch(() => undefined);
    });
    expect(result.current.state).toEqual({ name: 'Todo', type: 'unstarted' });

    await act(async () => {
      refuse(new Error('second refused'));
      await second?.catch(() => undefined);
    });
    expect(result.current.state).toEqual({ name: 'In Progress', type: 'started' });
  });

  it('keeps writes in order when the view is closed and reopened', async () => {
    const resolvers: Array<(value: { name: string; type: string }) => void> = [];
    updateState.mockImplementation(
      () =>
        new Promise((done) => {
          resolvers.push(done);
        }),
    );
    const closed = renderHook(() =>
      useLinearIssueState({ issue: ISSUE, workspaceId: WORKSPACE_ID }),
    );
    let first: Promise<void> | undefined;
    act(() => {
      first = closed.result.current.change?.(DONE);
    });
    closed.unmount();

    const reopened = renderHook(() =>
      useLinearIssueState({ issue: ISSUE, workspaceId: WORKSPACE_ID }),
    );
    let second: Promise<void> | undefined;
    act(() => {
      second = reopened.result.current.change?.({
        stateId: 'state-todo',
        name: 'Todo',
        type: 'unstarted',
      });
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(updateState).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolvers[0]?.({ name: 'Done', type: 'completed' });
      await first;
    });
    expect(updateState).toHaveBeenCalledTimes(2);
    expect(updateState.mock.calls[1]?.[0].stateId).toBe('state-todo');

    await act(async () => {
      resolvers[1]?.({ name: 'Todo', type: 'unstarted' });
      await second;
    });
    expect(reopened.result.current.state).toEqual({ name: 'Todo', type: 'unstarted' });
  });
});
