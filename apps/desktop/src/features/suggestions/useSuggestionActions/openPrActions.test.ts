import { describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { beginCancellable } from '../../../shared/lib/processCancel/beginCancellable';
import { scribeKeyOf } from '../../../store/slices/scribe/scribeKeyOf';
import { openPrActions } from './openPrActions';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { stubStoryInvoke } from '../../../store/storyHarness';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-ledger-core' });
const KEY = scribeKeyOf({ mountId: MOUNT_ID, kind: 'pr' });

type ActionsParams = {
  readonly isCreating: boolean;
};

const creatingActions = ({ isCreating }: ActionsParams) =>
  openPrActions({
    sessionId: SESSION_ID,
    mountId: MOUNT_ID,
    scribe: 'creating',
    requestScribe: vi.fn(async () => ''),
    openScribePullRequest: vi.fn(async () => undefined),
    stopScribe: vi.fn(async () => undefined),
    isScribeCreating: () => isCreating,
  });

describe('openPrActions while the pull request is being created', () => {
  it('offers Stop and no other verb', () => {
    const actions = creatingActions({ isCreating: true });

    expect(actions.primary).toBeNull();
    expect(actions.stop?.label).toBe('Stop');
    expect(actions.stop?.ariaLabel).toBe('Stop opening the pull request');
  });

  it('stops the create this window runs', async () => {
    stubStoryInvoke({ proc_cancel: () => true });
    const running = beginCancellable({ key: KEY });

    await expect(creatingActions({ isCreating: true }).stop?.run()).resolves.toBeUndefined();

    running.end();
  });

  it('says so when the create runs in another window and this one cannot stop it', async () => {
    await expect(creatingActions({ isCreating: true }).stop?.run()).rejects.toThrow(
      'It is running in another window.',
    );
  });

  it('is a quiet no-op when the create already ended', async () => {
    await expect(creatingActions({ isCreating: false }).stop?.run()).resolves.toBeUndefined();
  });
});
