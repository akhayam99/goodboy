import { describe, expect, it } from 'vitest';
import {
  ADA,
  ME,
  OMAR,
  channelOf,
  nowAt,
  rowsAt,
  said,
  threadOf,
  tsAt,
} from './testing/teamFixtures';
import { TEAM_TALK } from './TEAM_TALK';
import { teamStartTsOf } from './teamStartTsOf';
import type { TeamChannel } from './teamSnapshot';

const DAY = 86_400;

const talkOf = (channel: Partial<TeamChannel> = {}): TeamChannel =>
  channelOf({ kind: 'direct', name: '', withUserIds: [ADA], ...channel });

describe('a direct message', () => {
  it('is one row that waits for me, however many messages it holds', () => {
    const rows = rowsAt({
      now: 100,
      channels: [
        talkOf({
          messages: [
            said({ at: 30, by: ADA, text: 'any news?' }),
            said({ at: 20, by: ADA }),
            said({ at: 10, by: ME }),
          ],
        }),
      ],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      threadTs: TEAM_TALK,
      kind: 'direct',
      why: 'direct',
      place: 'forYou',
      reasonTs: tsAt({ at: 30 }),
      title: 'any news?',
      repliesCount: 0,
    });
  });

  it('goes when I answer, and says the last words were mine', () => {
    const [row] = rowsAt({
      now: 100,
      channels: [talkOf({ messages: [said({ at: 40, by: ME }), said({ at: 30, by: ADA })] })],
    });

    expect(row).toMatchObject({ place: 'channel', isTitleMine: true, person: { userId: ADA } });
  });

  it('does not wait for me when a robot wrote it', () => {
    const [row] = rowsAt({
      now: 100,
      channels: [talkOf({ messages: [said({ at: 40, by: null })] })],
    });

    expect(row).toMatchObject({ place: 'channel' });
  });

  it('names the person who waits, not the robot that wrote after them', () => {
    const [row] = rowsAt({
      now: 100,
      channels: [talkOf({ messages: [said({ at: 40, by: null }), said({ at: 30, by: ADA })] })],
    });

    expect(row).toMatchObject({
      place: 'forYou',
      reasonTs: tsAt({ at: 30 }),
      person: { userId: ADA, isRobot: false },
    });
  });

  it('gives a thread inside it a row of its own', () => {
    const head = said({ at: 10, by: ADA, replyCount: 1, latestReply: 50 });
    const answer = said({ at: 50, by: ADA, thread: 10 });
    const rows = rowsAt({
      now: 100,
      channels: [talkOf({ messages: [head], threads: [threadOf({ messages: [head, answer] })] })],
    });

    expect(rows.map(({ threadTs }) => threadTs).sort()).toEqual([TEAM_TALK, head.ts].sort());
  });

  it('starts quiet when it is old and at its first word when it is young', () => {
    const messages = [said({ at: 0, by: ADA })];
    const now = nowAt({ at: 60 });
    const old = talkOf({ messages, createdTs: tsAt({ at: -90 * DAY }) });
    const young = talkOf({ messages, createdTs: tsAt({ at: -DAY }) });

    expect(teamStartTsOf({ channel: old, now })).toBe(tsAt({ at: 0 }));
    expect(teamStartTsOf({ channel: young, now })).toBe('0');
  });
});

describe('my groups', () => {
  const calls = (text: string) =>
    rowsAt({
      now: 100,
      myGroupIds: ['S1'],
      channels: [channelOf({ messages: [said({ at: 10, by: OMAR, text })] })],
    })[0];

  it.each(['<!subteam^S1> look', '<!subteam^S1|@payments> look'])('wait for me: %s', (text) => {
    expect(calls(text)).toMatchObject({ why: 'group', place: 'forYou' });
  });

  it('are not the groups of others', () => {
    expect(calls('<!subteam^S12> look')).toMatchObject({ place: 'channel' });
  });
});
