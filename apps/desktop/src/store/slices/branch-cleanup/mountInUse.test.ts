// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { isMountInUse } from './mountInUse';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const LEDGER = brandId<MountId>({ value: 'mount-ledger-core' });
const NOTIFY = brandId<MountId>({ value: 'mount-notify-relay' });

type Phase = 'waiting' | 'blocked' | 'answering' | 'done' | 'finished' | 'stopped';

type StateParams = {
  readonly phase: Phase;
  readonly settledAt?: number | null;
};

const stateOf = ({ phase, settledAt = null }: StateParams) => ({
  sessionPhaseRuns: {},
  agentTurnDestination: {},
  autoTreeViews: {
    [SESSION]: [
      {
        tree: { phase, stopState: 'none' as const, primaryMountId: LEDGER },
        delegations: [{ target: { mountId: NOTIFY }, settledAt }],
      },
    ],
  },
});

describe('a mount a live Auto tree holds', () => {
  it('is in use while the tree is not over', () => {
    const state = stateOf({ phase: 'waiting' });

    expect(isMountInUse({ state: state, sessionId: SESSION, mountId: LEDGER })).toBe(true);
    expect(isMountInUse({ state: state, sessionId: SESSION, mountId: NOTIFY })).toBe(true);
  });

  it('is in use while the tree is blocked', () => {
    const state = stateOf({ phase: 'blocked' });

    expect(isMountInUse({ state: state, sessionId: SESSION, mountId: LEDGER })).toBe(true);
  });

  it('is free once the tree finished', () => {
    const state = stateOf({ phase: 'finished' });

    expect(isMountInUse({ state: state, sessionId: SESSION, mountId: LEDGER })).toBe(false);
  });

  it('is free while the Lead has answered and waits for the user, or is done', () => {
    for (const phase of ['answering', 'done', 'stopped'] as const) {
      const state = stateOf({ phase });

      expect(isMountInUse({ state: state, sessionId: SESSION, mountId: LEDGER })).toBe(false);
      expect(isMountInUse({ state: state, sessionId: SESSION, mountId: NOTIFY })).toBe(false);
    }
  });

  it('is free of a delegation that settled, while the tree still holds its own mount', () => {
    const state = stateOf({ phase: 'waiting', settledAt: 1_700_000_000_000 });

    expect(isMountInUse({ state: state, sessionId: SESSION, mountId: NOTIFY })).toBe(false);
    expect(isMountInUse({ state: state, sessionId: SESSION, mountId: LEDGER })).toBe(true);
  });
});
