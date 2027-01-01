// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { countedReads } from '@goodboy/types/testing';
import { teamChannelsOf } from './teamChannelsOf';
import { ADA, ME, OMAR, channelOf, rowsAt, said, threadOf } from './testing/teamFixtures';

const REPLIES = 10;
const MOST_FOR_TWICE_THE_SIZE = 2.3;

type SizeParams = {
  readonly channels: number;
  readonly messages: number;
};

const channelsOf = ({ channels, messages }: SizeParams) =>
  Array.from({ length: channels }, (_, channelIndex) => {
    const threads = messages / 10;
    const posts = Array.from({ length: messages }, (_unused, index) =>
      said({
        at: index * 100,
        by: index % 7 === 0 ? ME : ADA,
        text: index % 11 === 0 ? `ping <@${ME}> about ledger-core` : 'the build is green',
        replyCount: index < threads ? REPLIES : 0,
      }),
    );
    return channelOf({
      channelId: `C${channelIndex}`,
      messages: posts,
      threads: posts.slice(0, threads).map((head, index) =>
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

const readsFor = ({ channels: count, messages }: SizeParams): number => {
  const { value: channels, reads } = countedReads({
    value: channelsOf({ channels: count, messages }),
  });
  const rows = rowsAt({ channels, now: 30_000 });
  teamChannelsOf({ channels, rows });
  expect(rows).toHaveLength(count * messages);
  return reads();
};

describe('the rows of a busy team', () => {
  it.each([
    {
      name: 'channels',
      size: { channels: 5, messages: 100 },
      twice: { channels: 10, messages: 100 },
    },
    {
      name: 'messages in a channel',
      size: { channels: 2, messages: 200 },
      twice: { channels: 2, messages: 400 },
    },
  ])('reads about twice as much for twice the $name', ({ size, twice }) => {
    expect(readsFor(twice) / readsFor(size)).toBeLessThan(MOST_FOR_TWICE_THE_SIZE);
  });
});
