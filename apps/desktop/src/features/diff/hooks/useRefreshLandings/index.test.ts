// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { brandId, type SessionId, type WorktreeStatus } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { ResolveCandidateWithItems } from '../../../../store/slices/resolve/state';
import { useRefreshLandings } from '.';

const sessionId = brandId<SessionId>({ value: 'session' });

const BEFORE: WorktreeStatus = {
  branch: 'hl/retry-cap',
  head: '7c41e0a',
  headSubject: 'Cap the retries',
  upstreamDistance: { kind: 'known', ahead: 1, behind: 0 },
  mainDistance: { kind: 'known', ahead: 1, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: 'origin/hl/retry-cap',
  inProgress: null,
};

const PUSHED: WorktreeStatus = {
  ...BEFORE,
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
};

const LANDED: ResolveCandidateWithItems = {
  candidate: {
    id: 'candidate',
    sessionId,
    revision: 1,
    baseSha: 'base',
    candidateSha: '90b1d57',
    worktreePath: '/repo/payments-api',
    mountTarget: null,
    state: 'integrated',
    integratedSha: '7c41e0a',
    createdAt: 1,
    updatedAt: 1,
  },
  items: [],
  undo: 'commit',
};

let useAppStore: StoryStore;
const refresh = vi.fn(async () => undefined);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  refresh.mockClear();
  useAppStore.setState({
    refreshFixLandings: refresh,
    sessionResolveCandidates: { [sessionId]: [LANDED] },
  });
});

afterEach(cleanup);

type StatusProps = {
  readonly status: WorktreeStatus;
};

const watch = () =>
  renderHook(({ status }: StatusProps) => useRefreshLandings({ sessionId, status }), {
    initialProps: { status: BEFORE },
  });

describe('useRefreshLandings', () => {
  it('asks again what can be taken back once the branch was pushed', () => {
    const { rerender } = watch();
    rerender({ status: { ...BEFORE } });
    expect(refresh).not.toHaveBeenCalled();

    rerender({ status: PUSHED });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith({ sessionId });
  });

  it('reads nothing while no fix can be taken back', () => {
    useAppStore.setState({ sessionResolveCandidates: { [sessionId]: [] } });
    const { rerender } = watch();
    rerender({ status: PUSHED });
    expect(refresh).not.toHaveBeenCalled();
  });
});
