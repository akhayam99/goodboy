// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ADA, said, tsAt } from '../rows/testing/teamFixtures';
import { teamLaunchSpecOf } from './teamLaunchSpecOf';

describe('teamLaunchSpecOf', () => {
  it('carries the thread, its channel and the names of people into the session', () => {
    const spec = teamLaunchSpecOf({
      thread: { channelId: 'C1', threadTs: tsAt({ at: 0 }) },
      channelName: 'payments-api',
      messages: [said({ at: 0, by: ADA, text: 'The refund is one cent short' })],
      words: {
        people: new Map([[ADA, { name: 'Ada', avatarUrl: null }]]),
        userNames: new Map([[ADA, 'Ada']]),
        channelNames: new Map([['C1', 'payments-api']]),
        channelWith: new Map(),
        emoji: new Map(),
      },
    });

    expect(spec.linkedSessionId).toBeNull();
    expect(spec.externalTask).toMatchObject({
      provider: 'slack',
      externalId: `C1:${tsAt({ at: 0 })}`,
      title: 'The refund is one cent short',
    });
    expect(spec.goalSeed).toContain('payments-api');
    expect(spec.goalSeed).toContain('Ada');
    expect(spec.goalSeed).not.toContain(ADA);
  });
});
