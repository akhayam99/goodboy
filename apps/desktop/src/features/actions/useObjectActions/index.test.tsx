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

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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
  type StoryStore,
} from '../../../store/storyHarness';
import { MOUNT_READ_DEADLINE_MS } from '../../../shared/hooks/useMountReads';
import type { ActionEnv, MountActionTarget } from '../types';
import { useObjectActions } from '.';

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

const TARGET: MountActionTarget = {
  kind: 'mount',
  sessionId: SESSION_ID,
  mountId: MOUNT_ID,
  status: STATUS,
  remoteKind: 'github',
};

const ENV: ActionEnv = {
  getState: () => useAppStore.getState(),
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'menu',
  anchorKey: null,
  viewing: null,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers();
  await resetStoryStore();
  useAppStore.setState({ sessionMounts: { [SESSION_ID]: [VIEW] } });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const idsOf = ({ actions }: { readonly actions: ReadonlyArray<{ readonly id: string }> }) =>
  actions.map((action) => action.id);

describe('useObjectActions on a mount nobody asked the host about', () => {
  it('holds a skeleton, then draws Push once the deadline passes', () => {
    const { result } = renderHook(() => useObjectActions({ target: TARGET, env: ENV }));

    expect(result.current.reading.map((slot) => slot.id)).toContain('mount.push');
    expect(idsOf(result.current)).not.toContain('mount.push');

    act(() => {
      vi.advanceTimersByTime(MOUNT_READ_DEADLINE_MS - 1);
    });
    expect(result.current.reading.map((slot) => slot.id)).toContain('mount.push');

    act(() => {
      vi.advanceTimersByTime(2);
    });
    expect(result.current.reading).toEqual([]);
    expect(idsOf(result.current)).toContain('mount.push');
  });

  it('keeps Create pull request hidden once the deadline passes, since a request may exist', () => {
    const { result } = renderHook(() => useObjectActions({ target: TARGET, env: ENV }));

    act(() => {
      vi.advanceTimersByTime(MOUNT_READ_DEADLINE_MS + 1);
    });

    expect(idsOf(result.current)).not.toContain('mount.createPullRequest');
    expect(result.current.reading).toEqual([]);
  });

  it('reaches the deadline while the screen keeps redrawing with a fresh target', () => {
    const { result, rerender } = renderHook(() =>
      useObjectActions({ target: { ...TARGET }, env: ENV }),
    );

    for (let step = 0; step < 4; step += 1) {
      act(() => {
        vi.advanceTimersByTime(MOUNT_READ_DEADLINE_MS / 4 + 1);
      });
      rerender();
    }

    expect(result.current.reading).toEqual([]);
    expect(idsOf(result.current)).toContain('mount.push');
  });
});
