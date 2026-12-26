import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { aDelegation } from '../testing/autoViewFixtures';
import { failoverLineOf } from '../../../store/runtime/auto/failover/failoverLineOf';
import { agentTriesOf } from './agentTriesOf';

type StepParams = {
  readonly key: string;
  readonly at: number;
  readonly outcome?: AutoDelegation['outcome'];
  readonly replaces?: string;
  readonly mountId?: string;
  readonly routing?: Readonly<Record<string, unknown>>;
};

const stepOf = ({
  key,
  at,
  outcome = null,
  replaces,
  mountId = 'mount-payments-api',
  routing = {},
}: StepParams): AutoDelegation => ({
  ...aDelegation({
    key,
    role: 'implementer',
    state: outcome === null ? 'running' : 'settled',
    outcome,
    reason: outcome === 'failed' ? 'process_error' : undefined,
    settledAt: outcome === null ? null : at + 10,
    replaces: replaces ?? null,
    routing,
  }),
  createdAt: at,
  target: { mountName: 'payments-api', mountId },
});

type TextsParams = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const textsOf = ({ delegation, delegations }: TextsParams) =>
  agentTriesOf({ delegation, delegations }).map((attempt) => attempt.text);

describe('agentTriesOf', () => {
  it('has none for a first run', () => {
    const only = stepOf({ key: 'a', at: 1 });

    expect(textsOf({ delegation: only, delegations: [only] })).toEqual([]);
  });

  it('tells a move to another provider, from the line the app stored', () => {
    const line = failoverLineOf({
      roleLabel: 'Implementer',
      from: 'codex',
      to: 'anthropic',
      failure: 'usage_limit',
    });
    const moved = stepOf({ key: 'a', at: 1, routing: { failovers: [line] } });

    expect(textsOf({ delegation: moved, delegations: [moved] })).toEqual([
      'Codex stopped: out of quota. The work went on with Claude, from the same files.',
    ]);
  });

  it('says a provider that came back in plain words', () => {
    const line = failoverLineOf({
      roleLabel: 'Implementer',
      from: 'codex',
      to: 'codex',
      failure: 'unreachable',
    });
    const resumed = stepOf({ key: 'a', at: 1, routing: { failovers: [line] } });

    expect(textsOf({ delegation: resumed, delegations: [resumed] })).toEqual([
      'It was started again.',
    ]);
  });

  it('follows a chain of replaced agents, oldest first, and keeps the way to each', () => {
    const first = stepOf({ key: 'a', at: 1, outcome: 'failed' });
    const second = stepOf({ key: 'b', at: 100, outcome: 'failed', replaces: 'delegation-a' });
    const third = stepOf({ key: 'c', at: 200, replaces: 'delegation-b' });

    expect(
      agentTriesOf({ delegation: third, delegations: [third, first, second] }).map(
        (attempt) => attempt.agentId,
      ),
    ).toEqual(['agent-a', 'agent-b']);
  });

  it('takes the next agent of the same role in the same project when nothing links them', () => {
    const failed = stepOf({ key: 'a', at: 1, outcome: 'failed' });
    const elsewhere = stepOf({ key: 'b', at: 100, mountId: 'mount-ledger-core' });
    const next = stepOf({ key: 'c', at: 200 });
    const later = stepOf({ key: 'd', at: 300 });
    const delegations = [failed, elsewhere, next, later];

    expect(textsOf({ delegation: elsewhere, delegations })).toEqual([]);
    expect(textsOf({ delegation: next, delegations })).toHaveLength(1);
    expect(textsOf({ delegation: later, delegations })).toEqual([]);
  });

  it('does not count finished work the Lead continued', () => {
    const done = stepOf({ key: 'a', at: 1, outcome: 'completed' });
    const more = stepOf({ key: 'b', at: 100, replaces: 'delegation-a' });

    expect(textsOf({ delegation: more, delegations: [done, more] })).toEqual([]);
  });
});
