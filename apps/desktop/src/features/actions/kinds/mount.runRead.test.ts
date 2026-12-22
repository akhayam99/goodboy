// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
  type SessionId,
  type SessionMountView,
  type WorktreeStatus,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { runObjectActionWithOutcome } from '../registry';
import type { ActionEnv, MountActionTarget } from '../types';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments' });
const PROJECT_ID = brandId<ProjectId>({ value: 'project-payments' });
const NOW = brandId<IsoDateTime>({ value: '2026-12-22T10:00:00.000Z' });

const STATUS: WorktreeStatus = {
  branch: 'hl/fix-duplicate-credit',
  head: 'abc123',
  headSubject: 'Fix duplicate credit',
  upstreamDistance: { kind: 'known', ahead: 3, behind: 0 },
  mainDistance: { kind: 'known', ahead: 3, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: 'origin/hl/fix-duplicate-credit',
  inProgress: null,
};

const VIEW: SessionMountView = {
  id: MOUNT_ID,
  sessionId: SESSION_ID,
  projectId: PROJECT_ID,
  worktreePath: '/work/payments-api',
  lastWorktreePath: null,
  branch: 'hl/fix-duplicate-credit',
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: 'payments-api',
  repoSlug: 'harborline/payments-api',
  repoRoot: '/work/payments-api',
  isAttached: true,
  diskState: 'present',
  revision: 1,
  createdAt: NOW,
  updatedAt: NOW,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ worktree_status: null });
  useAppStore.setState({ sessionMounts: { [SESSION_ID]: [VIEW] } });
});

const env = (): ActionEnv => ({
  getState: () => useAppStore.getState(),
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'palette',
  anchorKey: null,
  viewing: null,
});

const targetOf = ({ status }: { readonly status: WorktreeStatus | null }): MountActionTarget => ({
  kind: 'mount',
  sessionId: SESSION_ID,
  mountId: MOUNT_ID,
  status,
  remoteKind: 'github',
});

describe('running a mount action by command or voice', () => {
  it('pushes when git is read and nobody ever asked the host', async () => {
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    useAppStore.setState({ pushBranch });

    const outcome = await runObjectActionWithOutcome({
      target: targetOf({ status: STATUS }),
      actionId: 'mount.push',
      env: env(),
    });

    expect(outcome).toBe('done');
    expect(pushBranch).toHaveBeenCalledExactlyOnceWith({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      mode: 'plain',
    });
  });

  it('refuses when git is not read yet', async () => {
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    useAppStore.setState({ pushBranch });

    const outcome = await runObjectActionWithOutcome({
      target: targetOf({ status: null }),
      actionId: 'mount.push',
      env: env(),
    });

    expect(outcome).toBe('unchanged');
    expect(pushBranch).not.toHaveBeenCalled();
  });
});
