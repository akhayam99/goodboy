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

const creatingActions = () =>
  openPrActions({
    sessionId: SESSION_ID,
    mountId: MOUNT_ID,
    scribe: 'creating',
    requestScribe: vi.fn(async () => ''),
    openScribePullRequest: vi.fn(async () => undefined),
    stopScribe: vi.fn(async () => undefined),
  });

describe('openPrActions while the pull request is being created', () => {
  it('offers Stop and no other verb while this window holds the create', () => {
    const running = beginCancellable({ key: KEY });

    const actions = creatingActions();

    expect(actions.primary).toBeNull();
    expect(actions.stop?.label).toBe('Stop');
    expect(actions.stop?.ariaLabel).toBe('Stop opening the pull request');
    running.end();
  });

  it('stops the create this window runs', async () => {
    stubStoryInvoke({ proc_cancel: () => true });
    const running = beginCancellable({ key: KEY });

    await expect(creatingActions().stop?.run()).resolves.toBeUndefined();

    running.end();
  });

  it('offers no verb at all when nothing runs here, as while the text of a live pull request is edited', () => {
    const actions = creatingActions();

    expect(actions.primary).toBeNull();
    expect(actions.stop).toBeUndefined();
    expect(actions.onDismiss).toBeNull();
  });

  it('is a quiet no-op when the create ended before the click', async () => {
    const running = beginCancellable({ key: KEY });
    const { stop } = creatingActions();
    running.end();

    await expect(stop?.run()).resolves.toBeUndefined();
  });
});
