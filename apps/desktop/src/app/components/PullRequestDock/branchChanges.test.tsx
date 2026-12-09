// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/diff/hooks/useSessionDiff', () => ({
  useSessionDiff: () => diffNow,
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { FileDiff, MountId, SessionId, SessionProjectMount } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { SessionDiff } from '../../../features/diff/hooks/useSessionDiff';
import { PullRequestDock } from '.';

const SESSION_ID = 'session-harborline' as SessionId;
const MOUNT_ID = 'mount-ledger-core' as MountId;

const FILE: FileDiff = {
  path: 'src/ledger/balance.ts',
  status: 'modified',
  additions: 4,
  deletions: 1,
  binary: false,
  hunks: [],
};

const diffOf = (patch: Partial<SessionDiff>): SessionDiff =>
  ({
    files: [],
    patch: '',
    loading: false,
    isRefreshing: false,
    bodies: null,
    error: null,
    refresh: vi.fn(),
    ...patch,
  }) as unknown as SessionDiff;

let diffNow: SessionDiff = diffOf({});
let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  diffNow = diffOf({});
  useAppStore.setState({
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          mountId: MOUNT_ID,
          sessionId: SESSION_ID,
          mountName: 'ledger-core',
          worktreePath: '/repos/ledger-core',
          branch: 'ak/ledger-balance',
        } as unknown as SessionProjectMount,
      ],
    },
  });
});

afterEach(cleanup);

const mountDock = () =>
  render(<PullRequestDock sessionId={SESSION_ID} mountId={MOUNT_ID} onClose={vi.fn()} />);

describe('the dock card of a branch without a pull request', () => {
  it('shows the changed files under the branch name instead of an empty state', () => {
    diffNow = diffOf({ files: [FILE] });
    mountDock();

    expect(screen.getByText('ak/ledger-balance')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open src/ledger/balance.ts' })).toBeTruthy();
    expect(screen.queryByText('No pull request here')).toBeNull();
  });

  it('says when the branch has no changed files', () => {
    mountDock();

    expect(screen.getByText('No changed files.')).toBeTruthy();
  });

  it('shows the read error with a retry that reads the files again', () => {
    const refresh = vi.fn();
    diffNow = diffOf({ error: 'git is busy', refresh });
    mountDock();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
