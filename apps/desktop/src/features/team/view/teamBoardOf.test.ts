// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ADA, ME, channelOf, nowAt, rowsAt, said, threadOf } from '../rows/testing/teamFixtures';
import { teamBoardOf } from './teamBoardOf';
import type { TeamWords } from './teamWordsTypes';

const DAY = 86_400;
const now = nowAt({ at: DAY });

const words: TeamWords = {
  people: new Map([[ADA, { name: 'Ada', avatarUrl: null }]]),
  userNames: new Map(),
  channelNames: new Map([
    ['C1', 'payments-api'],
    ['C2', 'ledger-core'],
  ]),
  channelWith: new Map(),
  emoji: new Map(),
};

const asked = said({ at: DAY - 60, by: ADA, text: `<@${ME}> look` });
const old = said({ at: -DAY, by: ADA, text: 'the export is done' });
const channels = [
  channelOf({ messages: [asked], threads: [threadOf({ messages: [asked] })] }),
  channelOf({ channelId: 'C2', name: 'ledger-core', messages: [old] }),
];
const rows = rowsAt({ channels, now: DAY, start: DAY });
const base = { channels, rows, words, isFollowed: () => true, search: '', now };

describe('teamBoardOf', () => {
  it('keeps what waits on top and folds a channel with nothing in a day', () => {
    const board = teamBoardOf(base);
    expect(board.forYou).toHaveLength(1);
    expect(board.busy.map(({ channel }) => channel.name)).toEqual(['payments-api']);
    expect(board.quiet.map(({ channel }) => channel.name)).toEqual(['ledger-core']);
  });

  it('never folds a channel that could not be read', () => {
    const failed = channels.map((channel) => ({ ...channel, failure: 'http' }));
    expect(teamBoardOf({ ...base, channels: failed }).quiet).toEqual([]);
  });

  it.each([
    ['ada', 1, 1],
    ['LEDGER', 0, 1],
    ['export', 0, 1],
    ['nobody', 0, 0],
  ])('finds %s by person, channel or word', (search, forYou, busy) => {
    const board = teamBoardOf({ ...base, search });
    expect(board.forYou).toHaveLength(forYou);
    expect(board.busy).toHaveLength(busy);
    expect(board.quiet).toEqual([]);
  });

  it('drops a channel as soon as it is not followed', () => {
    const board = teamBoardOf({ ...base, isFollowed: ({ channel }) => channel.channelId === 'C1' });
    expect(board.quiet).toEqual([]);
  });
});
