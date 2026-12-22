import { afterEach, describe, expect, it } from 'vitest';
import type { AutoPhase } from '@goodboy/db';
import { aDelegation, aView } from '../../../features/auto/testing/autoViewFixtures';
import { knownLaunch } from '../../../shared/lib/knownLaunch';
import { isLeadPushingOf } from './isLeadPushingOf';
import { leadPushMomentOf } from './leadPushMomentOf';

const MOUNT_ID = 'mount-ledger-core';

type ViewParams = {
  readonly phase?: AutoPhase;
  readonly state: 'running' | 'settled' | 'awaiting_confirm';
  readonly publish?: unknown;
  readonly request?: Readonly<Record<string, unknown>>;
  readonly mountId?: string;
};

const viewOf = ({
  phase = 'waiting',
  state,
  publish = null,
  request = {},
  mountId = MOUNT_ID,
}: ViewParams) => {
  const base = aDelegation({
    key: 'writer',
    role: 'implementer',
    state,
    outcome: state === 'settled' ? 'completed' : null,
    result: publish === null ? null : { verified: { publish } },
  });
  return aView({
    phase,
    delegations: [{ ...base, target: { mountId }, request: { ...base.request, ...request } }],
  });
};

const recordOf = (state: string) => ({
  mode: 'push',
  state,
  branch: 'harborline/ledger-export',
  sha: 'abc1234',
  leaseSha: null,
  backupRef: null,
  message: null,
  isRetryable: false,
  isConfirmed: false,
  startedAt: null,
  tries: 0,
  reviewerReportId: null,
  differingFiles: null,
  unseenCommits: null,
});

describe('leadPushMomentOf', () => {
  it('says working while a writer with a publish runs, starts or pauses', () => {
    const views = [viewOf({ state: 'running', request: { publish: { mode: 'push' } } })];

    expect(leadPushMomentOf({ views, mountId: MOUNT_ID })).toBe('working');
  });

  it('says waiting while the publish asks for a confirm', () => {
    const views = [viewOf({ state: 'settled', publish: recordOf('awaiting_confirm') })];

    expect(leadPushMomentOf({ views, mountId: MOUNT_ID })).toBe('waiting');
  });

  it('says pushing while the push runs', () => {
    const views = [viewOf({ state: 'settled', publish: recordOf('pushing') })];

    expect(leadPushMomentOf({ views, mountId: MOUNT_ID })).toBe('pushing');
  });

  it('says nothing for a writer without a publish or a settled publish', () => {
    const idle = [viewOf({ state: 'running' })];
    const done = [viewOf({ state: 'settled', publish: recordOf('pushed') })];

    expect(leadPushMomentOf({ views: idle, mountId: MOUNT_ID })).toBeNull();
    expect(leadPushMomentOf({ views: done, mountId: MOUNT_ID })).toBeNull();
  });

  it('names the latest moment when several delegations hold the mount', () => {
    const views = [
      viewOf({ state: 'running', request: { publish: { mode: 'push' } } }),
      viewOf({ state: 'settled', publish: recordOf('awaiting_confirm') }),
    ];

    expect(leadPushMomentOf({ views, mountId: MOUNT_ID })).toBe('waiting');
  });
});

describe('isLeadPushingOf', () => {
  it('holds while a writer that carries a publish is running on the mount', () => {
    const views = [viewOf({ state: 'running', request: { publish: { mode: 'push' } } })];

    expect(isLeadPushingOf({ views, mountId: MOUNT_ID })).toBe(true);
  });

  it('does not hold for a running writer without a publish', () => {
    const views = [viewOf({ state: 'running' })];

    expect(isLeadPushingOf({ views, mountId: MOUNT_ID })).toBe(false);
  });

  it('holds while a settled publish is pushing or waiting for an answer', () => {
    for (const state of ['pushing', 'awaiting_confirm']) {
      const views = [viewOf({ state: 'settled', publish: recordOf(state) })];

      expect(isLeadPushingOf({ views, mountId: MOUNT_ID })).toBe(true);
    }
  });

  it('lets go once the publish settles', () => {
    for (const state of ['pushed', 'failed', 'declined', 'put_back']) {
      const views = [viewOf({ state: 'settled', publish: recordOf(state) })];

      expect(isLeadPushingOf({ views, mountId: MOUNT_ID })).toBe(false);
    }
  });

  it('lets go when the tree stops', () => {
    for (const phase of ['stopping', 'stopped'] as const) {
      const views = [viewOf({ phase, state: 'settled', publish: recordOf('awaiting_confirm') })];

      expect(isLeadPushingOf({ views, mountId: MOUNT_ID })).toBe(false);
    }
  });

  it('names its own mount only', () => {
    const views = [
      viewOf({ state: 'settled', publish: recordOf('pushing'), mountId: 'mount-notify-relay' }),
    ];

    expect(isLeadPushingOf({ views, mountId: MOUNT_ID })).toBe(false);
  });
});

describe('a push left pushing by the previous run of the app', () => {
  const LAUNCHED_AT = 1_800_000_000_000;

  afterEach(() => {
    knownLaunch.launchId = null;
  });

  const pushingAt = (startedAt: number) =>
    viewOf({ state: 'settled', publish: { ...recordOf('pushing'), isConfirmed: true, startedAt } });

  it('is not pushing any more once the app started after it', () => {
    knownLaunch.launchId = `${LAUNCHED_AT}-4242`;
    const views = [pushingAt(LAUNCHED_AT - 60_000)];

    expect(leadPushMomentOf({ views, mountId: MOUNT_ID })).toBeNull();
    expect(isLeadPushingOf({ views, mountId: MOUNT_ID })).toBe(false);
  });

  it('is still pushing when this run of the app started it, in any window', () => {
    knownLaunch.launchId = `${LAUNCHED_AT}-4242`;
    const views = [pushingAt(LAUNCHED_AT + 5_000)];

    expect(leadPushMomentOf({ views, mountId: MOUNT_ID })).toBe('pushing');
  });

  it('stays pushing while the launch time of the app is not known', () => {
    const views = [pushingAt(LAUNCHED_AT - 60_000)];

    expect(leadPushMomentOf({ views, mountId: MOUNT_ID })).toBe('pushing');
  });
});
