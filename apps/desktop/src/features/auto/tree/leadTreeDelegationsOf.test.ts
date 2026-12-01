import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { aDelegation, FIXTURE_ROOT } from '../testing/autoViewFixtures';
import { leadTreeDelegationsOf } from './leadTreeDelegationsOf';

const factsOf = (delegations: ReadonlyArray<AutoDelegation>) =>
  leadTreeDelegationsOf({
    delegations,
    agents: [],
    ownSpendByAgentId: new Map(),
    leadAgentId: FIXTURE_ROOT,
  });

describe('leadTreeDelegationsOf', () => {
  it('draws one row for a failed implementer replaced by a second one', () => {
    const failed = aDelegation({
      key: 'impl-1',
      role: 'implementer',
      state: 'settled',
      outcome: 'failed',
    });
    const second = aDelegation({
      key: 'impl-2',
      role: 'implementer',
      state: 'settled',
      outcome: 'completed',
      replaces: failed.id,
    });

    const facts = factsOf([failed, second]);

    expect(facts.delegations.map((delegation) => delegation.id)).toEqual([second.id]);
    expect([...facts.agentsById.values()].map((fact) => fact.word)).toEqual(['Done']);
  });

  it('keeps a failed task that nothing replaced', () => {
    const failed = aDelegation({
      key: 'impl-1',
      role: 'implementer',
      state: 'settled',
      outcome: 'failed',
    });

    expect(factsOf([failed]).delegations).toHaveLength(1);
  });

  it('keeps a completed task even when a later one names it', () => {
    const done = aDelegation({
      key: 'scout-1',
      role: 'scout',
      state: 'settled',
      outcome: 'completed',
    });
    const later = aDelegation({
      key: 'scout-2',
      role: 'scout',
      state: 'running',
      replaces: done.id,
    });

    expect(factsOf([done, later]).delegations).toHaveLength(2);
  });
});
