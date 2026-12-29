// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  ADA,
  ME,
  OMAR,
  markOf,
  nowAt,
  reacted,
  rowOfThread,
  said,
  tsAt,
} from './testing/teamFixtures';

const HOUR = 3600;
const DAY = 24 * HOUR;
const NAMED = `can you look <@${ME}>?`;

const ask = said({ at: 0, by: OMAR, replyCount: 1 });
const mention = said({ at: 100, by: ADA, text: NAMED, thread: 0 });

describe('teamPlaceOf, who waits for me', () => {
  it('finds a mention deep in an old thread', () => {
    const row = rowOfThread({
      said: [
        said({ at: -80 * DAY, by: OMAR }),
        said({ at: -79 * DAY, by: OMAR, thread: -80 * DAY }),
        said({ at: 0, by: ADA, text: NAMED, thread: -80 * DAY }),
        said({ at: 5, by: OMAR, thread: -80 * DAY }),
      ],
      now: HOUR,
    });
    expect(row).toMatchObject({
      place: 'forYou',
      why: 'named',
      reasonTs: tsAt({ at: 0 }),
      reasonText: NAMED,
      person: { userId: ADA, isRobot: false },
      isNew: true,
    });
  });

  it('counts the first answer after mine and not the tenth', () => {
    const answers = Array.from({ length: 10 }, (_, index) =>
      said({ at: 10 + index, by: ADA, thread: 0 }),
    );
    const row = rowOfThread({ said: [said({ at: 0, by: ME }), ...answers], now: HOUR });
    expect(row).toMatchObject({ place: 'forYou', why: 'answered', reasonTs: tsAt({ at: 10 }) });
  });

  it('leaves a thread I never spoke in to its channel', () => {
    const row = rowOfThread({
      said: [ask, said({ at: 10, by: ADA, thread: 0 })],
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'channel', why: null, reasonTs: null, isNew: true });
  });

  it('is over once I reply', () => {
    const row = rowOfThread({
      said: [ask, mention, said({ at: 200, by: ME, thread: 0 })],
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'channel', isNew: false });
  });

  it('is over once I react, and only seen with my eyes', () => {
    const withReaction = (name: 'tada' | 'eyes') =>
      rowOfThread({
        said: [ask, { ...mention, reactions: [reacted({ name, by: ME })] }],
        now: HOUR,
      });
    expect(withReaction('tada')).toMatchObject({ place: 'channel', isNew: false });
    expect(withReaction('eyes')).toMatchObject({ place: 'forYou', isNew: false });
  });

  it('comes back with a new mention after my reaction', () => {
    const row = rowOfThread({
      said: [
        ask,
        { ...mention, reactions: [reacted({ name: 'tada', by: ME })] },
        said({ at: 300, by: ADA, text: NAMED, thread: 0 }),
      ],
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'forYou', reasonTs: tsAt({ at: 300 }), isNew: true });
  });

  it('is not called by a robot, by @here or by a group', () => {
    const quiet = [
      said({ at: 100, by: null, text: NAMED, thread: 0 }),
      said({ at: 100, by: 'UBOT', isRobot: true, text: NAMED, thread: 0 }),
      said({ at: 100, by: ADA, text: '<!here> look', thread: 0 }),
      said({ at: 100, by: ADA, text: '<!subteam^S1|@eng> look', thread: 0 }),
    ];
    quiet.forEach((message) => {
      expect(rowOfThread({ said: [ask, message], now: HOUR }).place).toBe('channel');
    });
    expect(
      rowOfThread({ said: [said({ at: 0, by: ADA, text: '<!here> look' })], now: HOUR }),
    ).toMatchObject({ place: 'channel', hasGroupCall: true });
  });

  it.each([
    ['six', 6, 'forYou'],
    ['eight', 8, 'channel'],
  ])('puts a mention I read %s days ago in its place', (_word, days, place) => {
    const row = rowOfThread({ said: [ask, mention], lastRead: 100, now: 100 + days * DAY });
    expect(row).toMatchObject({ place, isNew: false });
  });

  it('keeps a mention I did not read until it is ninety days old', () => {
    expect(rowOfThread({ said: [ask, mention], now: 100 + 89 * DAY })).toMatchObject({
      place: 'forYou',
      isNew: true,
    });
    expect(rowOfThread({ said: [ask, mention], now: 101 + 90 * DAY })).toMatchObject({
      place: 'channel',
      isNew: false,
    });
  });
});

describe('teamPlaceOf, done', () => {
  it('stays away through chatter and comes back with a mention', () => {
    const chatter = said({ at: 200, by: ADA, thread: 0 });
    const done = [markOf({ kind: 'done', at: 100 })];
    expect(rowOfThread({ said: [ask, mention, chatter], marks: done, now: HOUR }).place).toBe(
      'channel',
    );
    const again = said({ at: 300, by: ADA, text: NAMED, thread: 0 });
    expect(
      rowOfThread({ said: [ask, mention, chatter, again], marks: done, now: HOUR }).place,
    ).toBe('forYou');
  });

  it('stays away on day 91 with chatter every day', () => {
    const chatter = Array.from({ length: 91 }, (_, index) =>
      said({ at: 100 + (index + 1) * DAY, by: ADA, thread: 0 }),
    );
    const now = 101 + 91 * DAY;
    const thread = [ask, mention, ...chatter];
    expect(
      rowOfThread({ said: thread, marks: [markOf({ kind: 'done', at: 100 })], now }).place,
    ).toBe('channel');
    expect(rowOfThread({ said: thread, now }).place).toBe('channel');
  });

  it('comes back when another person answers after "looking"', () => {
    const thread = [
      said({ at: 0, by: ME }),
      said({ at: 10, by: ADA, text: 'looking', thread: 0 }),
      said({ at: 20, by: ADA, text: 'still looking', thread: 0 }),
    ];
    const marks = [markOf({ kind: 'done', at: 10 })];
    expect(rowOfThread({ said: thread, marks, now: HOUR }).place).toBe('channel');
    expect(
      rowOfThread({
        said: [...thread, said({ at: 30, by: OMAR, text: 'found it', thread: 0 })],
        marks,
        now: HOUR,
      }),
    ).toMatchObject({ place: 'forYou', why: 'answered', person: { userId: OMAR } });
  });

  it('takes the dot of a row I never opened', () => {
    const row = rowOfThread({
      said: [ask, mention],
      marks: [markOf({ kind: 'done', at: 100 })],
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'channel', isNew: false });
  });

  it('does not close a mention that landed a moment before the press', () => {
    const row = rowOfThread({
      said: [ask, mention, said({ at: 101, by: OMAR, text: NAMED, thread: 0 })],
      marks: [markOf({ kind: 'done', at: 100 })],
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'forYou', reasonTs: tsAt({ at: 101 }) });
  });
});

describe('teamPlaceOf, later', () => {
  const until = nowAt({ at: DAY });
  const later = [markOf({ kind: 'later', at: 100, until })];

  it('waits until its hour', () => {
    expect(rowOfThread({ said: [ask, mention], marks: later, now: HOUR })).toMatchObject({
      place: 'later',
      until,
    });
    expect(rowOfThread({ said: [ask, mention], marks: later, now: DAY })).toMatchObject({
      place: 'forYou',
      why: 'back',
      until: null,
    });
  });

  it('ends early for a person and not for a robot', () => {
    const person = said({ at: 200, by: OMAR, thread: 0 });
    const robot = said({ at: 200, by: null, thread: 0 });
    expect(rowOfThread({ said: [ask, mention, person], marks: later, now: HOUR })).toMatchObject({
      place: 'forYou',
      why: 'back',
      person: { userId: OMAR },
    });
    expect(rowOfThread({ said: [ask, mention, robot], marks: later, now: HOUR }).place).toBe(
      'later',
    );
  });

  it('comes back on day 90 of a quiet thread', () => {
    const marks = [markOf({ kind: 'later', at: 100, until: nowAt({ at: 90 * DAY }) })];
    expect(rowOfThread({ said: [ask, mention], marks, now: 91 * DAY })).toMatchObject({
      place: 'forYou',
      why: 'back',
    });
  });

  it('is still there eleven days after its hour', () => {
    expect(
      rowOfThread({ said: [ask, mention], lastRead: 100, marks: later, now: 12 * DAY }).place,
    ).toBe('forYou');
  });

  it('is over when I answered or reacted after it', () => {
    const answered = said({ at: 200, by: ME, thread: 0 });
    expect(rowOfThread({ said: [ask, mention, answered], marks: later, now: DAY }).place).toBe(
      'channel',
    );
  });

  it('waits again when I put it off again', () => {
    const marks = [markOf({ kind: 'later', at: 100, until: nowAt({ at: 3 * DAY }) })];
    expect(rowOfThread({ said: [ask, mention], marks, now: 2 * DAY }).place).toBe('later');
  });

  it('comes back without a reason, on a thread nobody called me in', () => {
    const marks = [markOf({ kind: 'later', at: 0, until })];
    expect(rowOfThread({ said: [ask], marks, now: DAY })).toMatchObject({
      place: 'forYou',
      why: 'back',
      reasonTs: tsAt({ at: 0 }),
    });
  });
});
