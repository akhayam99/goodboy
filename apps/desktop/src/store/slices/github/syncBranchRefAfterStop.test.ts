// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);

import { stubStoryInvoke } from '../../storyHarness';
import { syncBranchRefAfterStop } from './syncBranchRefAfterStop';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });

type Call = Record<string, unknown>;

const calls: Array<Call> = [];

const argsOf = ({ value }: { readonly value: unknown }): Call =>
  typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value)) : {};

const syncOf = ({ sha }: { readonly sha?: string } = {}) =>
  syncBranchRefAfterStop({
    worktreePath: '/worktrees/ledger-core',
    branch: 'hl/feat-rates',
    workspaceId: WORKSPACE_ID,
    projectId: 'project-ledger-core',
    ...(sha === undefined ? {} : { sha }),
  });

beforeEach(() => {
  calls.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('syncBranchRefAfterStop', () => {
  it('asks Rust to fetch the branch ref, whatever the tracking ref says', async () => {
    stubStoryInvoke({
      worktree_sync_branch_ref: (args: unknown) => {
        calls.push(argsOf({ value: args }));
        return { kind: 'updated' };
      },
    });

    await syncOf();

    expect(calls).toEqual([
      {
        worktreePath: '/worktrees/ledger-core',
        branch: 'hl/feat-rates',
        expectedSha: 'HEAD',
        workspaceId: WORKSPACE_ID,
        projectId: 'project-ledger-core',
      },
    ]);
  });

  it('expects the commit that was being pushed when the push named one', async () => {
    stubStoryInvoke({
      worktree_sync_branch_ref: (args: unknown) => {
        calls.push(argsOf({ value: args }));
        return { kind: 'unchanged' };
      },
    });

    await syncOf({ sha: 'b2c3d4e' });

    expect(calls[0]).toMatchObject({ expectedSha: 'b2c3d4e' });
  });

  it('does nothing for a detached worktree with no branch', async () => {
    stubStoryInvoke({
      worktree_sync_branch_ref: (args: unknown) => {
        calls.push(argsOf({ value: args }));
        return { kind: 'unchanged' };
      },
    });

    await syncBranchRefAfterStop({
      worktreePath: '/worktrees/ledger-core',
      branch: null,
      workspaceId: WORKSPACE_ID,
      projectId: 'project-ledger-core',
    });

    expect(calls).toHaveLength(0);
  });

  it('hands back the failure of the fetch, so the caller can report it', async () => {
    stubStoryInvoke({
      worktree_sync_branch_ref: () => Promise.reject({ kind: 'io', message: 'offline' }),
    });

    await expect(syncOf()).resolves.toMatchObject({ kind: 'failed' });
  });

  it('stops waiting for a fetch that hangs, so a stopped push never hangs the card', async () => {
    vi.useFakeTimers();
    stubStoryInvoke({
      worktree_sync_branch_ref: () => new Promise(() => undefined),
    });
    const isSettled = { value: false };

    const waiting = syncOf().then((outcome) => {
      isSettled.value = true;
      return outcome;
    });
    await vi.advanceTimersByTimeAsync(9_000);
    expect(isSettled.value).toBe(false);
    await vi.advanceTimersByTimeAsync(2_000);

    expect(await waiting).toEqual({ kind: 'unchanged' });
    expect(isSettled.value).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});
