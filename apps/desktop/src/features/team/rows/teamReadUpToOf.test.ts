// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ADA, ME, OMAR, markOf, reacted, rowOfThread, said, tsAt } from './testing/teamFixtures';

const HOUR = 3600;
const thread = [
  said({ at: 0, by: OMAR }),
  said({ at: 10, by: ADA, thread: 0 }),
  said({ at: 20, by: ADA, thread: 0 }),
  said({ at: 90, by: ADA, thread: 0 }),
];

describe('teamReadUpToOf', () => {
  it.each([
    ['Slack, for the thread', { said: thread, lastRead: 20 }, 20],
    ['the thread I opened here', { said: thread, marks: [markOf({ kind: 'seen', at: 20 })] }, 20],
    ['Done', { said: thread, marks: [markOf({ kind: 'done', at: 20 })] }, 20],
    ['the start of the channel', { said: thread, start: 15 }, 15],
    ['the channel, for its first message only', { said: thread, channelRead: 95 }, 0],
  ])('knows it from %s', (_source, params, at) => {
    const row = rowOfThread({ ...params, now: HOUR });
    expect(row).toMatchObject({ readUpToTs: tsAt({ at }), isNew: true });
  });

  it.each([
    ['tada', 'my reaction'],
    ['eyes', 'my eyes'],
  ])('knows it from :%s:, %s', (name) => {
    const row = rowOfThread({
      said: thread.map((message) =>
        message.ts === tsAt({ at: 20 })
          ? { ...message, reactions: [reacted({ name, by: ME })] }
          : message,
      ),
      now: HOUR,
    });
    expect(row.readUpToTs).toBe(tsAt({ at: 20 }));
  });

  it('knows it from my own answer', () => {
    const row = rowOfThread({ said: [...thread, said({ at: 95, by: ME, thread: 0 })], now: HOUR });
    expect(row).toMatchObject({ readUpToTs: tsAt({ at: 95 }), isNew: false });
  });

  it('takes the latest of all', () => {
    const row = rowOfThread({
      said: thread,
      lastRead: 10,
      channelRead: 5,
      start: 3,
      marks: [markOf({ kind: 'seen', at: 90 }), markOf({ kind: 'done', at: 20 })],
      now: HOUR,
    });
    expect(row).toMatchObject({ readUpToTs: tsAt({ at: 90 }), isNew: false });
  });

  it('knows nothing when nobody says anything', () => {
    expect(rowOfThread({ said: thread, now: HOUR })).toMatchObject({
      readUpToTs: '0',
      isNew: true,
    });
  });

  it('does not read a first message newer than what I read of the channel', () => {
    expect(
      rowOfThread({ said: [said({ at: 50, by: ADA })], channelRead: 40, now: HOUR }),
    ).toMatchObject({ readUpToTs: '0', isNew: true });
    expect(
      rowOfThread({ said: [said({ at: 50, by: ADA })], channelRead: 50, now: HOUR }),
    ).toMatchObject({ isNew: false });
  });
});
