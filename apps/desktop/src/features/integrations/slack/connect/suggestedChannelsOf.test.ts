import { describe, expect, it } from 'vitest';
import type { SlackChannel } from '../client';
import { suggestedChannelsOf } from './suggestedChannelsOf';

const channel = (name: string): SlackChannel => ({
  id: `C-${name}`,
  name,
  isMember: true,
  kind: 'public',
  topic: null,
  memberCount: 4,
});

describe('suggestedChannelsOf', () => {
  it('puts the names of projects first, then what a session is tied to, each once', () => {
    const channels = ['general', 'ledger-core', 'ops-alerts', 'payments-api'].map(channel);
    const suggested = suggestedChannelsOf({
      channels,
      projectNames: ['Payments-API', 'ledger-core', 'notify-relay'],
      tiedChannelIds: ['C-ops-alerts', 'C-ledger-core', 'C-gone'],
    });

    expect([...suggested]).toEqual([
      ['C-ledger-core', 'Same name as a project'],
      ['C-payments-api', 'Same name as a project'],
      ['C-ops-alerts', 'In one of your sessions'],
    ]);
  });

  it('suggests nothing when nothing matches', () => {
    expect(
      suggestedChannelsOf({ channels: [channel('general')], projectNames: [], tiedChannelIds: [] })
        .size,
    ).toBe(0);
  });
});
