// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { teamChannelsOf } from './teamChannelsOf';
import { ADA, ME, OMAR, channelOf, rowsAt, said, threadOf } from './testing/teamFixtures';

const CHANNELS = 50;
const MESSAGES = 200;
const THREADS = 20;
const REPLIES = 10;
const RUNS = 9;

const channels = Array.from({ length: CHANNELS }, (_, channelIndex) => {
  const messages = Array.from({ length: MESSAGES }, (_unused, index) =>
    said({
      at: index * 100,
      by: index % 7 === 0 ? ME : ADA,
      text: index % 11 === 0 ? `ping <@${ME}> about ledger-core` : 'the build is green',
      replyCount: index < THREADS ? REPLIES : 0,
    }),
  );
  return channelOf({
    channelId: `C${channelIndex}`,
    messages,
    threads: messages.slice(0, THREADS).map((head, index) =>
      threadOf({
        messages: [
          head,
          ...Array.from({ length: REPLIES }, (_unused, reply) =>
            said({ at: index * 100 + reply + 1, by: OMAR, thread: index * 100 }),
          ),
        ],
      }),
    ),
  });
});

describe('fifty channels of two hundred messages', () => {
  it('become rows in less than 50 ms', () => {
    const times = Array.from({ length: RUNS }, () => {
      const started = performance.now();
      const rows = rowsAt({ channels, now: 30_000 });
      teamChannelsOf({ channels, rows });
      expect(rows).toHaveLength(CHANNELS * MESSAGES);
      return performance.now() - started;
    }).sort((left, right) => left - right);

    expect(times[Math.floor(RUNS / 2)]).toBeLessThan(50);
  });
});
