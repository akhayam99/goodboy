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

const { requestRunMenu } = vi.hoisted(() => ({ requestRunMenu: vi.fn() }));

vi.mock('../../terminal/runMenuRequest', () => ({ requestRunMenu }));

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { ActionEnv } from '../types';
import { MOUNT_KIND } from './mount';
import type { MountFacts } from './mountFacts';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const env: ActionEnv = {
  getState: () => useAppStore.getState(),
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'palette',
  anchorKey: null,
  viewing: null,
};

const facts: MountFacts = {
  sessionId: brandId<SessionId>({ value: 'session-harborline' }),
  mountId: brandId<MountId>({ value: 'mount-payments' }),
  projectId: brandId<ProjectId>({ value: 'project-payments' }),
  label: 'hl/fix-duplicate-credit',
  branch: 'hl/fix-duplicate-credit',
  baseBranch: 'main',
  mountBaseBranch: null,
  worktreePath: '/work/payments-api',
  keptPath: '/work/payments-api',
  isRepo: true,
  isClosed: false,
  isBranchGone: false,
  canRestoreBranch: false,
  pr: 'open',
  requestLabel: 'PR #318',
  requestNumber: 318,
  requestProvider: 'github',
  createProvider: 'github',
  ahead: 5,
  unpushed: 0,
  behind: 0,
  dirty: 0,
  isDiverged: false,
  onlyOnline: null,
  isRebasing: false,
  rebaseConflict: null,
  autoBlockedReason: null,
  comments: 0,
  isScribeWriting: false,
  blockers: [],
  editors: [],
};

const definition = MOUNT_KIND.actions.find((action) => action.id === 'mount.scripts');

beforeEach(async () => {
  await resetStoryStore();
  requestRunMenu.mockClear();
});

describe('the Run a script action of a worktree', () => {
  it('asks for the Run menu of the worktree it was opened on', async () => {
    await definition?.run({ facts, env, choice: null });

    expect(requestRunMenu).toHaveBeenCalledWith({
      target: { sessionId: facts.sessionId, worktreePath: '/work/payments-api' },
    });
  });

  it('asks for nothing when the worktree has no folder', async () => {
    await definition?.run({ facts: { ...facts, worktreePath: null }, env, choice: null });

    expect(requestRunMenu).not.toHaveBeenCalled();
  });
});
