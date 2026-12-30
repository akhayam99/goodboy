// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { teamChannelsOf } from './teamChannelsOf';
import { teamStartTsOf } from './teamStartTsOf';
import { teamWaitingOf } from './teamWaitingOf';
import {
  ADA,
  ME,
  OMAR,
  channelOf,
  markOf,
  nowAt,
  rowsAt,
  said,
  threadOf,
  tsAt,
} from './testing/teamFixtures';

const HOUR = 3600;
const DAY = 24 * HOUR;
const NAMED = `can you look <@${ME}>?`;

describe('the first start', () => {
  const old = Array.from({ length: 1068 }, (_, index) => said({ at: -index * HOUR, by: ADA }));
  const channel = channelOf({
    messages: [
      said({ at: -DAY + 1, by: ADA, text: NAMED }),
      said({ at: -30 * DAY + 1, by: ADA, text: NAMED }),
      ...old,
    ],
  });
  const rows = rowsAt({ channels: [channel], reads: [], now: 60 });

  it('has no dot at all', () => {
    expect(rows).toHaveLength(1070);
    expect(rows.filter((row) => row.isNew)).toEqual([]);
  });

  it('puts the mention of yesterday in For you and the one of last month in its channel', () => {
    expect(teamWaitingOf({ rows })).toEqual({ count: 1, hasNew: false });
    expect(rows[0]).toMatchObject({ place: 'forYou', threadTs: tsAt({ at: -DAY + 1 }) });
  });

  it('calls new what comes a minute later, on a Mac five minutes ahead', () => {
    const start =
      Number(teamStartTsOf({ channel, now: nowAt({ at: 0 }) })) - Number(tsAt({ at: 0 }));
    const next = said({ at: 60, by: OMAR });
    const later = rowsAt({
      channels: [{ ...channel, messages: [next, ...channel.messages] }],
      start,
      now: 60 + 300,
    });
    expect(later.filter((row) => row.isNew).map((row) => row.threadTs)).toEqual([next.ts]);
  });

  it('starts a channel at its newest answer, and an empty one at zero', () => {
    const answered = channelOf({
      messages: [
        said({ at: 5, by: ADA, replyCount: 2, latestReply: 900 }),
        said({ at: 7, by: ADA }),
      ],
      threads: [
        threadOf({ messages: [said({ at: 5, by: ADA }), said({ at: 901, by: ADA, thread: 5 })] }),
      ],
    });
    expect(teamStartTsOf({ channel: answered, now: nowAt({ at: 0 }) })).toBe(tsAt({ at: 901 }));
    expect(teamStartTsOf({ channel: channelOf({}), now: nowAt({ at: 0 }) })).toBe('0');
  });

  it('is quiet when I follow a channel again after three months', () => {
    const missed = Array.from({ length: 80 }, (_, index) => said({ at: index * DAY, by: ADA }));
    const again = rowsAt({
      channels: [channelOf({ messages: missed })],
      marks: [markOf({ kind: 'seen', at: 0 })],
      reads: [],
      now: 80 * DAY,
    });
    expect(again.some((row) => row.isNew)).toBe(false);
  });
});

describe('teamRowsOf', () => {
  it('draws a single message, a thread and an answer sent to the channel once', () => {
    const answer = said({ at: 30, by: ADA, thread: 10, subtype: 'thread_broadcast' });
    const rows = rowsAt({
      channels: [
        channelOf({
          messages: [answer, said({ at: 20, by: OMAR }), said({ at: 10, by: OMAR, replyCount: 1 })],
          threads: [threadOf({ messages: [said({ at: 10, by: OMAR, replyCount: 1 }), answer] })],
        }),
      ],
      now: HOUR,
    });
    expect(rows.map(({ kind, threadTs, repliesCount }) => [kind, threadTs, repliesCount])).toEqual([
      ['thread', tsAt({ at: 10 }), 1],
      ['message', tsAt({ at: 20 }), 0],
    ]);
  });

  it('gives no row to people who join, leave or change the topic', () => {
    const rows = rowsAt({
      channels: [
        channelOf({
          messages: ['channel_join', 'channel_leave', 'channel_topic', 'pinned_item'].map(
            (subtype, index) => said({ at: index, by: ADA, subtype, text: NAMED }),
          ),
        }),
      ],
      now: HOUR,
    });
    expect(rows).toEqual([]);
  });

  it('keeps the thread under a deleted message', () => {
    const [row] = rowsAt({
      channels: [
        channelOf({
          threads: [
            threadOf({
              messages: [
                said({ at: 0, by: 'USLACKBOT', subtype: 'tombstone', text: NAMED }),
                said({ at: 9, by: ADA, thread: 0 }),
              ],
            }),
          ],
        }),
      ],
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'channel', repliesCount: 1, isNew: true });
  });

  it('calls new an answer it only knows the time of', () => {
    const [row] = rowsAt({
      channels: [
        channelOf({ messages: [said({ at: 0, by: ADA, replyCount: 3, latestReply: 50 })] }),
      ],
      start: 10,
      now: HOUR,
    });
    expect(row).toMatchObject({ isNew: true, repliesCount: 3, lastTs: tsAt({ at: 50 }) });
  });

  it('takes nothing as mine when nobody knows who I am', () => {
    const rows = rowsAt({
      channels: [
        channelOf({
          messages: [
            said({ at: 0, by: '', text: 'hello <@>', isRobot: false }),
            said({ at: 5, by: null }),
          ],
        }),
      ],
      userId: '',
      now: HOUR,
    });
    expect(rows.map((row) => [row.place, row.ownTs])).toEqual([
      ['channel', null],
      ['channel', null],
    ]);
  });

  it('puts For you by the newest call, Later by the nearest hour, then the new ones', () => {
    const rows = rowsAt({
      channels: [
        channelOf({
          messages: [
            said({ at: 1, by: ADA, text: NAMED }),
            said({ at: 2, by: ADA, text: NAMED }),
            said({ at: 3, by: ADA }),
            said({ at: 4, by: ADA }),
            said({ at: 5, by: ADA }),
            said({ at: 6, by: ME }),
          ],
        }),
      ],
      marks: [
        markOf({ kind: 'later', at: 3, thread: 3, until: nowAt({ at: 3 * DAY }) }),
        markOf({ kind: 'later', at: 4, thread: 4, until: nowAt({ at: DAY }) }),
      ],
      now: HOUR,
    });
    expect(rows.map((row) => row.threadTs)).toEqual([2, 1, 4, 3, 5, 6].map((at) => tsAt({ at })));
  });
});

describe('teamWaitingOf', () => {
  it('counts nobody without rows and gives a number without a dot once all is read', () => {
    expect(teamWaitingOf({ rows: [] })).toEqual({ count: 0, hasNew: false });
    const channels = [channelOf({ messages: [said({ at: 1, by: ADA, text: NAMED })] })];
    expect(teamWaitingOf({ rows: rowsAt({ channels, now: HOUR }) })).toEqual({
      count: 1,
      hasNew: true,
    });
    expect(teamWaitingOf({ rows: rowsAt({ channels, start: 1, now: HOUR }) })).toEqual({
      count: 1,
      hasNew: false,
    });
  });
});

describe('teamChannelsOf', () => {
  it.each([0, 1, 12, 50])('gives %i channels as many entries', (length) => {
    const channels = Array.from({ length }, (_, index) =>
      channelOf({ channelId: `C${index}`, messages: [said({ at: index, by: ADA })] }),
    );
    expect(teamChannelsOf({ channels, rows: rowsAt({ channels, now: HOUR }) })).toHaveLength(
      length,
    );
  });

  it('puts the new first, then the latest, the silent and the robots last', () => {
    const channels = [
      channelOf({ channelId: 'robots', messages: [said({ at: 900, by: null })] }),
      channelOf({ channelId: 'silent' }),
      channelOf({ channelId: 'mine', messages: [said({ at: 800, by: ME })] }),
      channelOf({ channelId: 'older', messages: [said({ at: 100, by: ADA })] }),
      channelOf({ channelId: 'newer', messages: [said({ at: 200, by: ADA })] }),
    ];
    const entries = teamChannelsOf({ channels, rows: rowsAt({ channels, now: HOUR }) });
    expect(entries.map((entry) => entry.channel.channelId)).toEqual([
      'newer',
      'older',
      'mine',
      'silent',
      'robots',
    ]);
    expect(entries.at(-1)).toMatchObject({ isRobotsOnly: true, hasNew: true });
    expect(entries[3]).toMatchObject({ lastTs: null, isRobotsOnly: false, rows: [] });
  });

  it('says how many of its rows are in For you and does not repeat them', () => {
    const channels = [
      channelOf({ messages: [said({ at: 1, by: ADA, text: NAMED }), said({ at: 2, by: ME })] }),
    ];
    const [entry] = teamChannelsOf({ channels, rows: rowsAt({ channels, now: HOUR }) });
    expect(entry).toMatchObject({ forYouCount: 1, laterCount: 0, hasNew: false });
    expect(entry?.rows.map((row) => row.threadTs)).toEqual([tsAt({ at: 2 })]);
  });
});
