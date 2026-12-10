import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { leadAgentGroupsOf } from './leadAgentGroupsOf';

type AtParams = {
  readonly time: string;
};

const at = ({ time }: AtParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: `2026-10-13T${time}:00.000Z` });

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
  it('puts the agent that ended last first, whatever order they started in', () => {
    const early = anAgent({
      name: 'Plan notify-relay',
      status: 'completed',
      startedAt: at({ time: '09:00' }),
      completedAt: at({ time: '09:10' }),
    });
    const slow = anAgent({
      name: 'Review ledger-core',
      status: 'completed',
      startedAt: at({ time: '09:05' }),
      completedAt: at({ time: '11:00' }),
    });
    const stopped = anAgent({
      name: 'Check Northwind',
      status: 'stopped',
      startedAt: at({ time: '09:20' }),
      stoppedAt: at({ time: '10:00' }),
    });

    const groups = leadAgentGroupsOf({ agents: [early, slow, stopped] });

    expect(groups.finished.map((agent) => agent.name)).toEqual([
      'Review ledger-core',
      'Check Northwind',
      'Plan notify-relay',
    ]);
  });
});
