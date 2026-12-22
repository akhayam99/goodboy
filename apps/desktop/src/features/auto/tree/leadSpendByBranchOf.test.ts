import { describe, expect, it } from 'vitest';
import { leadSpendByBranchOf } from './leadSpendByBranchOf';

describe('leadSpendByBranchOf', () => {
  it('counts an agent listed twice once', () => {
    const rows = leadSpendByBranchOf({
      agents: [
        { agentId: 'a', mountId: 'm1', spendUsd: 2 },
        { agentId: 'a', mountId: 'm1', spendUsd: 2 },
      ],
      leadSpendUsd: 0,
      leadMountIds: ['m1'],
    });
    expect(rows).toEqual([{ mountId: 'm1', spendUsd: 2 }]);
  });

  it('puts the Lead turns on its one branch', () => {
    const rows = leadSpendByBranchOf({
      agents: [{ agentId: 'a', mountId: 'm2', spendUsd: 1 }],
      leadSpendUsd: 3,
      leadMountIds: ['m1'],
    });
    expect(rows).toEqual([
      { mountId: 'm2', spendUsd: 1 },
      { mountId: 'm1', spendUsd: 3 },
    ]);
  });

  it('keeps the Lead turns off every branch when it worked on several', () => {
    const rows = leadSpendByBranchOf({
      agents: [{ agentId: 'a', mountId: 'm2', spendUsd: 1 }],
      leadSpendUsd: 3,
      leadMountIds: ['m1', 'm2'],
    });
    expect(rows).toEqual([
      { mountId: 'm2', spendUsd: 1 },
      { mountId: null, spendUsd: 3 },
    ]);
  });

  it('keeps the Lead turns off every branch when it worked on none', () => {
    const rows = leadSpendByBranchOf({ agents: [], leadSpendUsd: 3, leadMountIds: [] });
    expect(rows).toEqual([{ mountId: null, spendUsd: 3 }]);
  });
});
