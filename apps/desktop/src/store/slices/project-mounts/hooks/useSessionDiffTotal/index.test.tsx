// @vitest-environment happy-dom

import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type IsoDateTime, type SessionId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../storyHarness')).tauriEventModuleMock(),
);
const { changedFiles } = vi.hoisted(() => ({ changedFiles: vi.fn() }));

vi.mock('../../../../../features/worktree/worktree', async () => ({
  ...(await import('../../../../storyHarness')).worktreeModuleMock(),
  worktreeChangedFiles: changedFiles,
}));

import { useSessionDiffTotal } from './index';

const SESSION_ID = brandId<SessionId>({ value: 'session-ledger' });

type FolderParams = {
  readonly name: string;
};

const folderOf = ({ name }: FolderParams) => ({
  id: `worktree-${name}`,
  sessionId: SESSION_ID,
  worktreePath: `/tmp/${name}`,
  branch: `hl/${name}`,
  parallelIndex: 0,
  createdAt: 1,
});

type TurnParams = {
  readonly at: string;
};

const endTurn = ({ at }: TurnParams): void => {
  useAppStore.setState({
    sessionPhaseRuns: {
      [SESSION_ID]: [
        anAgent({ sessionId: SESSION_ID, lastFinishedAt: brandId<IsoDateTime>({ value: at }) }),
      ],
    },
  });
};

type ReadParams = {
  readonly worktreePath: string;
};

let useAppStore: StoryStore;
let unreadable: string | null = null;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  unreadable = null;
  changedFiles.mockImplementation(async ({ worktreePath }: ReadParams) => {
    if (worktreePath === unreadable) {
      throw new Error('cannot resolve base branch');
    }
    return { paths: ['a.ts'], additions: 71, deletions: 18, numstat: '' };
  });
  useAppStore.setState({
    sessionWorktreeRecords: {
      [SESSION_ID]: [folderOf({ name: 'payments-api' }), folderOf({ name: 'ledger-core' })],
    },
  });
  endTurn({ at: '2026-10-05T09:00:00.000Z' });
});

afterEach(cleanup);

describe('useSessionDiffTotal', () => {
  it('adds up every folder, and shows no size once one of them cannot be read', async () => {
    const { result } = renderHook(() => useSessionDiffTotal({ sessionId: SESSION_ID }));
    await waitFor(() => expect(result.current).toEqual({ additions: 142, deletions: 36 }));

    unreadable = '/tmp/ledger-core';
    act(() => endTurn({ at: '2026-10-05T10:00:00.000Z' }));

    await waitFor(() => expect(result.current).toBeNull());
  });
});
