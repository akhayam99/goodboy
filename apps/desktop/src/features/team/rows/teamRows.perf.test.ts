// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ratioToReference } from '@goodboy/types/testing';
import { teamChannelsOf } from './teamChannelsOf';
import { ADA, ME, OMAR, channelOf, rowsAt, said, threadOf } from './testing/teamFixtures';

const CHANNELS = 50;
const MESSAGES = 200;
const THREADS = 20;
const REPLIES = 10;
const MOST_TIMES_THE_PLAIN_WALK = 7;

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

const plainWalk = (): ReadonlyArray<unknown> =>
  channels
    .flatMap(({ channelId, messages, threads }) => {
      const byHead = new Map(threads.map((thread) => [thread.messages[0]?.ts, thread.messages]));
      return messages.map((head) => {
        const said = byHead.get(head.ts) ?? [head];
        const mine = said.filter((message) => message.userId === ME);
        const caller = said.find((message) => message.text.includes(`<@${ME}>`));
        return {
          channelId,
          text: caller?.text ?? head.text,
          last:
            said
              .map((message) => message.ts)
              .sort()
              .at(-1) ?? head.ts,
          readTo: Math.max(0, ...mine.map((message) => Number(message.ts))),
          hasPeople: said.some((message) => !message.isRobot),
          people: [...new Set(said.map((message) => message.userId))],
        };
      });
    })
    .sort((left, right) => {
      if (left.last === right.last) {
        return left.channelId.localeCompare(right.channelId, 'en');
      }
      return left.last > right.last ? -1 : 1;
    });

describe('fifty channels of two hundred messages', () => {
  it('become rows in a few times the cost of one plain walk', async () => {
    const { ratio, detail } = await ratioToReference({
      subject: () => {
        const rows = rowsAt({ channels, now: 30_000 });
        teamChannelsOf({ channels, rows });
        expect(rows).toHaveLength(CHANNELS * MESSAGES);
      },
      reference: plainWalk,
    });

    expect(ratio, detail).toBeLessThan(MOST_TIMES_THE_PLAIN_WALK);
  });
});
