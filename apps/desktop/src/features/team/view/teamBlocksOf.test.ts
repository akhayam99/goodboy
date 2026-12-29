// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { TeamAuthor, TeamThreadMessage } from '../rows/teamRowTypes';
import { ADA, OMAR, said, tsAt } from '../rows/testing/teamFixtures';
import { teamBlocksOf } from './teamBlocksOf';

type MessageParams = {
  readonly at: number;
  readonly by?: string;
  readonly author?: TeamAuthor;
};

type LongParams = {
  readonly count: number;
};

const message = ({ at, by = ADA, author = 'person' }: MessageParams): TeamThreadMessage => ({
  ...said({ at, by }),
  author,
  hasMyReaction: false,
  hasMyAnswer: false,
});

const long = ({ count }: LongParams): ReadonlyArray<TeamThreadMessage> =>
  Array.from({ length: count }, (_, index) =>
    message({ at: index * 1000, by: index % 2 === 0 ? ADA : OMAR }),
  );

const NOTHING = { reasonTs: null, readUpToTs: null, isWhole: false } as const;

describe('teamBlocksOf', () => {
  it('joins what one person writes within five minutes', () => {
    const blocks = teamBlocksOf({
      ...NOTHING,
      messages: [message({ at: 0 }), message({ at: 200 }), message({ at: 900 })],
    });
    expect(blocks.map((block) => block.kind === 'message' && block.isJoined)).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('shows a short thread whole and folds the middle of a long one', () => {
    expect(teamBlocksOf({ ...NOTHING, messages: long({ count: 8 }) })).toHaveLength(8);
    const blocks = teamBlocksOf({ ...NOTHING, messages: long({ count: 60 }) });
    expect(blocks.map(({ kind }) => kind)).toEqual([
      'message',
      'earlier',
      'message',
      'message',
      'message',
    ]);
    expect(blocks[1]).toMatchObject({ count: 56 });
  });

  it('never folds the message that waits for me', () => {
    const blocks = teamBlocksOf({
      ...NOTHING,
      messages: long({ count: 60 }),
      reasonTs: tsAt({ at: 20_000 }),
    });
    expect(blocks.filter(({ kind }) => kind === 'earlier')).toHaveLength(2);
    expect(
      blocks.some((block) => block.kind === 'message' && block.message.ts === tsAt({ at: 20_000 })),
    ).toBe(true);
  });

  it('draws the whole thread when asked', () => {
    expect(teamBlocksOf({ ...NOTHING, isWhole: true, messages: long({ count: 60 }) })).toHaveLength(
      60,
    );
  });

  it('puts the line before the first new message of someone else', () => {
    const blocks = teamBlocksOf({
      ...NOTHING,
      messages: [
        message({ at: 0 }),
        message({ at: 1000, by: OMAR, author: 'me' }),
        message({ at: 2000 }),
      ],
      readUpToTs: tsAt({ at: 0 }),
    });
    expect(blocks.map(({ kind }) => kind)).toEqual(['message', 'message', 'new', 'message']);
  });
});
