// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aProject, nextSessionId } from '@goodboy/types/testing';
import { aMountView } from '../testing/aMountView';
import { startRunMountIdOf } from './startRunMountIdOf';

const SESSION = nextSessionId();
const LEDGER = aProject({ name: 'ledger-core' });
const NOTIFY = aProject({ name: 'notify-relay' });
const RETRY = aMountView({
  key: 'retry',
  sessionId: SESSION,
  projectId: LEDGER.id,
  projectName: 'ledger-core',
  branch: 'feat/retry',
});
const DIGEST = aMountView({
  key: 'digest',
  sessionId: SESSION,
  projectId: NOTIFY.id,
  projectName: 'notify-relay',
  branch: 'feat/digest',
});
const LEDGER_MAIN = aMountView({
  key: 'ledger-main',
  sessionId: SESSION,
  projectId: LEDGER.id,
  projectName: 'ledger-core',
  branch: 'main',
});
const NOTIFY_MAIN = aMountView({
  key: 'notify-main',
  sessionId: SESSION,
  projectId: NOTIFY.id,
  projectName: 'notify-relay',
  branch: 'main',
});

describe('startRunMountIdOf', () => {
  it('names the mount the run was started from', () => {
    expect(startRunMountIdOf({ mounts: [RETRY, DIGEST], mountId: DIGEST.id })).toBe(DIGEST.id);
  });

  it('names no mount for Any branch', () => {
    expect(startRunMountIdOf({ mounts: [RETRY, DIGEST], mountId: null })).toBeNull();
  });

  it('names no mount for a mount the session no longer holds or has detached', () => {
    const detached = { ...DIGEST, isAttached: false };

    expect(startRunMountIdOf({ mounts: [RETRY, detached], mountId: DIGEST.id })).toBeNull();
    expect(startRunMountIdOf({ mounts: [RETRY], mountId: DIGEST.id })).toBeNull();
  });

  it('keeps the second project when two projects are both on main', () => {
    const mounts = [LEDGER_MAIN, NOTIFY_MAIN];

    expect(startRunMountIdOf({ mounts, mountId: NOTIFY_MAIN.id })).toBe(NOTIFY_MAIN.id);
    expect(startRunMountIdOf({ mounts, mountId: LEDGER_MAIN.id })).toBe(LEDGER_MAIN.id);
  });
});
