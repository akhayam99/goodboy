import { beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import {
  clearOnlyOnline,
  rememberOnlyOnline,
} from '../../../store/runtime/worktreeStatuses/onlyOnline';
import type { BranchPushResult } from '../../../store/slices/github/branchPushResult';
import { actionIntentOf } from '../../actions/actionIntentOf';
import { pushOverOriginAction, PUSH_OVER_ORIGIN_LABEL } from './pushOverOriginAction';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-ledger-core' });
const BRANCH = 'ak/ledger-export';
const REMOTE_SHA = 'c81e5aa0f3d2';

type ActionParams = {
  readonly result: BranchPushResult;
};

const actionOf = ({ result }: ActionParams) => {
  const pushBranch = vi.fn(async () => result);
  const checkBranchOrigin = vi.fn(async () => null);
  return {
    pushBranch,
    checkBranchOrigin,
    action: pushOverOriginAction({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      branch: BRANCH,
      worktreePath: '/work/ledger-core',
      ahead: 10,
      behind: 3,
      pushBranch,
      checkBranchOrigin,
    }),
  };
};

const readOrigin = () =>
  rememberOnlyOnline({
    mountId: MOUNT_ID,
    branch: BRANCH,
    knownRemoteSha: REMOTE_SHA,
    commits: [{ sha: 'a1b2c3d4e5f6', subject: 'Add the export retry' }],
  });

describe('Push over origin', () => {
  beforeEach(() => {
    clearOnlyOnline({ mountId: MOUNT_ID });
  });

  it('says what gets replaced before it acts and asks for a confirm', () => {
    const { action, pushBranch } = actionOf({ result: { ok: true } });

    expect(action.label).toBe('Push over origin');
    expect(action.requiresConfirm).toBe(true);
    expect(action.confirm.title).toBe('Replace 3 commits on origin?');
    expect(action.confirm.description).toContain('3 commits on origin are replaced by the 10 here');
    expect(pushBranch).not.toHaveBeenCalled();
  });

  it('takes the caution intent like every action that rewrites origin', () => {
    expect(actionIntentOf({ verb: PUSH_OVER_ORIGIN_LABEL })).toBe('caution');
  });

  it('pushes with a lease on the origin sha it last read, for the mount it names', async () => {
    readOrigin();
    const { action, pushBranch } = actionOf({ result: { ok: true } });

    await action.run();

    expect(pushBranch).toHaveBeenCalledExactlyOnceWith({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      mode: 'lease',
      guard: {
        kind: 'confirmed',
        confirmedOnlyOnline: ['a1b2c3d4e5f6'],
        confirmedRemoteSha: REMOTE_SHA,
      },
    });
  });

  it('never pushes without an origin sha: it reads origin and asks again', async () => {
    const { action, pushBranch, checkBranchOrigin } = actionOf({ result: { ok: true } });

    await expect(action.run()).rejects.toThrow('Origin was not read yet');

    expect(pushBranch).not.toHaveBeenCalled();
    expect(checkBranchOrigin).toHaveBeenCalledExactlyOnceWith({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
    });
  });

  it('shows the error and reads origin again when origin moved, and never forces', async () => {
    readOrigin();
    const { action, pushBranch, checkBranchOrigin } = actionOf({
      result: { ok: false, reason: 'moved', error: 'Origin moved since Goodboy last read it.' },
    });

    await expect(action.run()).rejects.toThrow('Origin moved since Goodboy last read it.');

    expect(pushBranch).toHaveBeenCalledTimes(1);
    expect(checkBranchOrigin).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(pushBranch.mock.calls)).not.toContain('force');
    expect(JSON.stringify(pushBranch.mock.calls)).not.toContain('plain');
  });

  it('shows a refusal that is not a move and still reads origin again', async () => {
    readOrigin();
    const { action, pushBranch, checkBranchOrigin } = actionOf({
      result: { ok: false, reason: 'failed', error: 'The hook rejected the push.' },
    });

    await expect(action.run()).rejects.toThrow('The hook rejected the push.');

    expect(pushBranch).toHaveBeenCalledTimes(1);
    expect(checkBranchOrigin).toHaveBeenCalledTimes(1);
  });

  it('is a fresh run each time: a second press reads the origin sha again, not the first run', async () => {
    readOrigin();
    const { action, pushBranch } = actionOf({
      result: { ok: false, reason: 'moved', error: 'Origin moved.' },
    });
    await expect(action.run()).rejects.toThrow('Origin moved.');
    clearOnlyOnline({ mountId: MOUNT_ID });

    await expect(action.run()).rejects.toThrow('Origin was not read yet');

    expect(pushBranch).toHaveBeenCalledTimes(1);
  });
});
