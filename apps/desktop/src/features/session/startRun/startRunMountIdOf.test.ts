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

describe('startRunMountIdOf', () => {
  it('names the mount of the branch the run was started on', () => {
    expect(startRunMountIdOf({ mounts: [RETRY, DIGEST], branch: 'feat/digest' })).toBe(DIGEST.id);
  });

  it('names no mount for Any branch', () => {
    expect(startRunMountIdOf({ mounts: [RETRY, DIGEST], branch: null })).toBeNull();
  });

  it('names no mount for a branch the session no longer holds or has detached', () => {
    const detached = { ...DIGEST, isAttached: false };

    expect(startRunMountIdOf({ mounts: [RETRY, detached], branch: 'feat/digest' })).toBeNull();
    expect(startRunMountIdOf({ mounts: [RETRY], branch: 'feat/gone' })).toBeNull();
  });
});
