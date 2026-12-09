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
import {
  brandId,
  type FileDiff,
  type MountId,
  type ProjectId,
  type SessionId,
  type SessionProjectMount,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { PullRequestDock } from '.';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-ledger-core' });

const FILE: FileDiff = {
  path: 'src/ledger/balance.ts',
  status: 'modified',
  additions: 4,
  deletions: 1,
  binary: false,
  hunks: [],
};

type DiffMock = Readonly<Record<string, unknown>>;

const diffOf = (patch: DiffMock): DiffMock => ({
  files: [],
  patch: '',
  loading: false,
  isRefreshing: false,
  bodies: null,
  error: null,
  refresh: vi.fn(),
  ...patch,
});

let diffNow: DiffMock = diffOf({});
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
          projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
          lastWorktreePath: null,
          repoRoot: '/repos/ledger-core',
          baseBranch: 'main',
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 1,
        } satisfies SessionProjectMount,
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
