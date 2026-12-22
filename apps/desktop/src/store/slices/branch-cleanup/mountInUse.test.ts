// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type AgentId, type MountId, type SessionId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { isMountInUse } from './mountInUse';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const LEDGER = brandId<MountId>({ value: 'mount-ledger-core' });
const NOTIFY = brandId<MountId>({ value: 'mount-notify-relay' });
const PAYMENTS = brandId<MountId>({ value: 'mount-payments-api' });
const LEAD = brandId<AgentId>({ value: 'agent-lead' });

type Phase = 'waiting' | 'blocked' | 'answering' | 'done' | 'finished' | 'stopped';

type DelegationParams = {
  readonly mountId: MountId;
  readonly generation?: number;
  readonly state?: 'running' | 'settled';
};

const delegationOf = ({ mountId, generation = 1, state = 'settled' }: DelegationParams) => ({
  generation,
  target: { mountId },
  state,
  settledAt: state === 'settled' ? 1_700_000_000_000 : null,
});

type StateParams = {
  readonly phase?: Phase;
  readonly delegations?: ReadonlyArray<ReturnType<typeof delegationOf>>;
  readonly rootMountId?: MountId | null;
  readonly isRootKnown?: boolean;
  readonly generation?: number;
  readonly primaryMountId?: MountId | null;
  readonly activeRunId?: string | null;
};

const stateOf = ({
  phase = 'waiting',
  delegations = [],
  rootMountId = null,
  isRootKnown = true,
  generation = 1,
  primaryMountId = null,
  activeRunId = null,
}: StateParams) => ({
  sessionPhaseRuns: {
    [SESSION]: isRootKnown
      ? [anAgent({ id: LEAD, sessionId: SESSION, mountId: rootMountId ?? undefined })]
      : [],
  },
  agentTurnDestination: {},
  autoTreeViews: {
    [SESSION]: [
      {
        tree: {
          phase,
          stopState: 'none' as const,
          generation,
          rootAgentId: LEAD,
          primaryMountId,
          activeRunId,
        },
        delegations,
      },
    ],
  },
});

const inUse = (state: ReturnType<typeof stateOf>, mountId: MountId) =>
  isMountInUse({ state, sessionId: SESSION, mountId });

describe('a mount a live Auto tree holds', () => {
  it('holds every folder a child of the current generation worked on, settled or not', () => {
    const state = stateOf({
      delegations: [
        delegationOf({ mountId: NOTIFY }),
        delegationOf({ mountId: PAYMENTS, state: 'running' }),
      ],
    });

    expect(inUse(state, NOTIFY)).toBe(true);
    expect(inUse(state, PAYMENTS)).toBe(true);
    expect(inUse(state, LEDGER)).toBe(false);
  });

  it('holds between two delegations and while the tree is blocked', () => {
    for (const phase of ['waiting', 'blocked'] as const) {
      const state = stateOf({ phase, delegations: [delegationOf({ mountId: LEDGER })] });

      expect(inUse(state, LEDGER)).toBe(true);
    }
  });

  it('holds the folder the Lead itself works in', () => {
    const state = stateOf({ rootMountId: LEDGER });

    expect(inUse(state, LEDGER)).toBe(true);
    expect(inUse(state, NOTIFY)).toBe(false);
  });

  it('never reads the primary mount of the tree', () => {
    const state = stateOf({ primaryMountId: LEDGER });

    expect(inUse(state, LEDGER)).toBe(false);
  });

  it('holds nothing for a Lead that only talked', () => {
    const state = stateOf({});

    for (const mountId of [LEDGER, NOTIFY, PAYMENTS]) {
      expect(inUse(state, mountId)).toBe(false);
    }
  });

  it('does not hold the folders of an earlier generation', () => {
    const state = stateOf({
      generation: 2,
      delegations: [delegationOf({ mountId: NOTIFY, generation: 1 })],
    });

    expect(inUse(state, NOTIFY)).toBe(false);
  });

  it('is free once the tree answered, is done or stopped, unless a child still works', () => {
    for (const phase of ['answering', 'done', 'finished', 'stopped'] as const) {
      const state = stateOf({
        phase,
        rootMountId: LEDGER,
        delegations: [
          delegationOf({ mountId: NOTIFY }),
          delegationOf({ mountId: PAYMENTS, state: 'running' }),
        ],
      });

      expect(inUse(state, LEDGER)).toBe(false);
      expect(inUse(state, NOTIFY)).toBe(false);
      expect(inUse(state, PAYMENTS)).toBe(true);
    }
  });

  it('holds every folder when the Lead agent is not loaded', () => {
    const state = stateOf({ isRootKnown: false });

    expect(inUse(state, LEDGER)).toBe(true);
    expect(inUse(state, NOTIFY)).toBe(true);
  });
});

describe('a removal the user asks for', () => {
  const byHand = (state: ReturnType<typeof stateOf>) =>
    isMountInUse({ state, sessionId: SESSION, mountId: LEDGER, isByHand: true });

  it('goes through while the Lead only waits for the user', () => {
    const state = stateOf({ phase: 'blocked', rootMountId: LEDGER });

    expect(byHand(state)).toBe(false);
    expect(inUse(state, LEDGER)).toBe(true);
  });

  it('is refused while a run of that Lead is going', () => {
    expect(
      byHand(stateOf({ phase: 'blocked', rootMountId: LEDGER, activeRunId: 'run-ledger' })),
    ).toBe(true);
  });

  it('is refused while a child still works there', () => {
    expect(
      byHand(
        stateOf({
          phase: 'blocked',
          delegations: [delegationOf({ mountId: LEDGER, state: 'running' })],
        }),
      ),
    ).toBe(true);
  });

  it('is refused between two delegations of a Lead at work', () => {
    expect(
      byHand(stateOf({ phase: 'waiting', delegations: [delegationOf({ mountId: LEDGER })] })),
    ).toBe(true);
  });
});
