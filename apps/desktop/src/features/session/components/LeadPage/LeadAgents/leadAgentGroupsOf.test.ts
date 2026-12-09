import { describe, expect, it } from 'vitest';
import { anAgent } from '@goodboy/types/testing';
import { leadAgentGroupsOf } from './leadAgentGroupsOf';

describe('leadAgentGroupsOf', () => {
  it('splits agents still at work from agents that ended, keeping the order', () => {
    const running = anAgent({ name: 'Fix payments-api CI', status: 'running' });
    const pending = anAgent({ name: 'Review ledger-core', status: 'pending' });
    const completed = anAgent({ name: 'Plan notify-relay', status: 'completed' });
    const failed = anAgent({ name: 'Check Northwind', status: 'failed' });

    const groups = leadAgentGroupsOf({ agents: [completed, running, failed, pending] });

    expect(groups.active.map((agent) => agent.name)).toEqual([
      'Fix payments-api CI',
      'Review ledger-core',
    ]);
    expect(groups.finished.map((agent) => agent.name)).toEqual([
      'Plan notify-relay',
      'Check Northwind',
    ]);
  });
});
