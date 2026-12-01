import { describe, expect, it } from 'vitest';
import type { AutoLedgerEntry } from './ledger';
import { waitingPlanOf } from './waitingPlanOf';

type EntryParams = {
  readonly patch?: Partial<AutoLedgerEntry>;
};

const entryOf = ({ patch = {} }: EntryParams): AutoLedgerEntry => ({
  artifactId: 'plan-1',
  kind: 'plan',
  title: 'Plan for notify-relay',
  revision: 1,
  status: 'active',
  producerAgentId: 'agent-planner',
  producerDelegationId: 'delegation-plan',
  producerRole: 'planner',
  lastAuthor: 'agent',
  lastAsk: null,
  approval: 'needs_approval',
  openReviseDelegationId: null,
  consumerDelegationIds: [],
  contentHash: 'hash',
  updatedAt: 1,
  outline: '',
  ...patch,
});

describe('waitingPlanOf', () => {
  it('names the plan and the version that waits for approval', () => {
    expect(
      waitingPlanOf({ entries: [entryOf({ patch: { revision: 2 } })], level: 'plan' }),
    ).toEqual({ artifactId: 'plan-1', revision: 2 });
  });

  it('names the plan while a revise is open, since approving it is allowed then', () => {
    const entry = entryOf({
      patch: { approval: 'revising', openReviseDelegationId: 'd-2', revision: 3 },
    });
    expect(waitingPlanOf({ entries: [entry], level: 'plan' })).toEqual({
      artifactId: 'plan-1',
      revision: 3,
    });
  });

  it('names nothing when two plans wait, so the Lead asks which one', () => {
    const entries = [
      entryOf({ patch: { artifactId: 'plan-old' } }),
      entryOf({ patch: { artifactId: 'plan-new' } }),
    ];
    expect(waitingPlanOf({ entries, level: 'step' })).toBeNull();
  });

  it('names the one plan that waits beside an approved one', () => {
    const entries = [
      entryOf({ patch: { artifactId: 'plan-done', approval: 'approved' } }),
      entryOf({ patch: { artifactId: 'plan-new' } }),
    ];
    expect(waitingPlanOf({ entries, level: 'step' })?.artifactId).toBe('plan-new');
  });

  it.each([
    ['an approved plan', entryOf({ patch: { approval: 'approved' } })],
    ['a used plan', entryOf({ patch: { status: 'consumed' } })],
    ['another kind', entryOf({ patch: { kind: 'report' } })],
  ])('names nothing for %s', (_name, entry) => {
    expect(waitingPlanOf({ entries: [entry], level: 'plan' })).toBeNull();
  });

  it('names nothing when the run never stops for a plan', () => {
    expect(waitingPlanOf({ entries: [entryOf({})], level: 'run' })).toBeNull();
  });
});
