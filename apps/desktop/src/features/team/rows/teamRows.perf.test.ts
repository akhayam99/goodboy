// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { teamChannelsOf } from './teamChannelsOf';
import { ADA, ME, OMAR, channelOf, rowsAt, said, threadOf } from './testing/teamFixtures';

const CHANNELS = 50;
const MESSAGES = 200;
const THREADS = 20;
const REPLIES = 10;
const RUNS = 9;
const COPIES = 3;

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

type FastestParams = {
  readonly work: () => void;
};

const fastestOf = ({ work }: FastestParams): number =>
  Math.min(
    ...Array.from({ length: RUNS }, () => {
      const started = performance.now();
      work();
      return performance.now() - started;
    }),
  );

describe('fifty channels of two hundred messages', () => {
  it('become rows for less work than a few copies of the same messages', () => {
    const copy = fastestOf({ work: () => void structuredClone(channels) });
    const rows = fastestOf({
      work: () => {
        const found = rowsAt({ channels, now: 30_000 });
        teamChannelsOf({ channels, rows: found });
        expect(found).toHaveLength(CHANNELS * MESSAGES);
      },
    });

    expect(rows).toBeLessThan(copy * COPIES);
  });
});
