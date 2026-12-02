import { describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import type { BranchPushResult } from '../../../store/slices/github/branchPushResult';
import { stopCancellable } from '../../../shared/lib/processCancel/stopCancellable';
import { pushActions } from './pushActions';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-ledger-core' });

type ActionsParams = {
  readonly result: BranchPushResult;
};

const actionsOf = ({ result }: ActionsParams) => {
  const pushBranch = vi.fn(async () => result);
  return {
    pushBranch,
    actions: pushActions({ sessionId: SESSION_ID, mountId: MOUNT_ID, pushBranch }),
  };
};

describe('pushActions', () => {
  it('names the mount and the cancel key of the push it starts', async () => {
    const { pushBranch, actions } = actionsOf({ result: { ok: true } });

    await actions.primary?.run();

    expect(pushBranch).toHaveBeenCalledExactlyOnceWith({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      mode: 'plain',
      cancelKey: `push:${MOUNT_ID}`,
    });
  });

  it('offers a Stop that shows only while the push runs', () => {
    const { actions } = actionsOf({ result: { ok: true } });

    expect(actions.stop?.label).toBe('Stop');
    expect(actions.stop?.ariaLabel).toBe('Stop pushing the branch');
    expect(actions.stop?.isWhileBusy).toBe(true);
  });

  it('is not a failure when the push was stopped', async () => {
    const { actions } = actionsOf({
      result: { ok: false, error: 'The push was stopped.', reason: 'cancelled' },
    });

    await expect(actions.primary?.run()).resolves.toBeUndefined();
  });

  it('is a failure when the push was refused', async () => {
    const { actions } = actionsOf({
      result: { ok: false, error: 'rejected: non-fast-forward', reason: 'failed' },
    });

    await expect(actions.primary?.run()).rejects.toThrow('rejected: non-fast-forward');
  });

  it('forgets the cancel key once the push ended, so a late Stop reaches nothing', async () => {
    const { actions } = actionsOf({ result: { ok: true } });

    await actions.primary?.run();

    expect(await stopCancellable({ key: `push:${MOUNT_ID}` })).toBe(false);
    await expect(actions.stop?.run()).resolves.toBeUndefined();
  });
});
