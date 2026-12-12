// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MountId, ProjectId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import type { ActionEnv } from '../types';
import { MOUNT_KIND } from './mount';
import type { MountFacts } from './mountFacts';

const { requestRunMenu } = vi.hoisted(() => ({ requestRunMenu: vi.fn() }));

vi.mock('../../terminal/runMenuRequest', () => ({ requestRunMenu }));

const env: ActionEnv = {
  getState: () => useAppStore.getState(),
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'palette',
  anchorKey: null,
  viewing: null,
};

const facts: MountFacts = {
  sessionId: 'session-harborline' as SessionId,
  mountId: 'mount-payments' as MountId,
  projectId: 'project-payments' as ProjectId,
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

beforeEach(() => {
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
