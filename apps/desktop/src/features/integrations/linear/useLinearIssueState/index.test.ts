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
});
