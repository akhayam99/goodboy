import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { aDelegation } from '../testing/autoViewFixtures';
import { folderWaitTextOf } from './folderWaitTextOf';

const LEDGER = { mountId: 'mount-ledger-core', worktreePath: '/work/harborline/ledger-core' };
const RELAY = { mountId: 'mount-notify-relay', worktreePath: '/work/harborline/notify-relay' };

const writer = (key: string, state: AutoDelegation['state'], target = LEDGER): AutoDelegation => ({
  ...aDelegation({ key, role: 'implementer', state }),
  target,
});

const QUEUED = writer('queued', 'accepted');

describe('what a queued writer says it waits for', () => {
  it('names who writes in its folder', () => {
    const view = { delegations: [writer('first', 'running'), QUEUED] };

    expect(folderWaitTextOf({ delegation: QUEUED, view })).toBe('Folder in use by the Implementer');
  });

  it('says that its new folder is not ready yet', () => {
    const view = { delegations: [QUEUED], preparingMountIds: [LEDGER.mountId] };

    expect(folderWaitTextOf({ delegation: QUEUED, view })).toBe('Preparing its folder');
  });

  it('says nothing for another folder, a reader, or a writer that ended', () => {
    const others = [
      writer('elsewhere', 'running', RELAY),
      { ...writer('reader', 'running'), role: 'scout' },
      writer('ended', 'settled'),
      QUEUED,
    ];

    expect(folderWaitTextOf({ delegation: QUEUED, view: { delegations: others } })).toBeNull();
  });

  it('says nothing for one that already works', () => {
    const running = writer('first', 'running');
    const view = { delegations: [running, writer('second', 'running')] };

    expect(folderWaitTextOf({ delegation: running, view })).toBeNull();
  });
});
