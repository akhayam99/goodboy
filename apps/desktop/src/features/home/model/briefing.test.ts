// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { formatClock } from '../../../shared/utils/time/formatClock';
import type { NextMeeting } from '../reads/nextMeetingsOf';
import type { AheadRow } from './aheadOf';
import type { BriefPart } from './briefPart';
import { dayFactOf } from './dayFactOf';
import { restSentenceOf, SENTENCE_ROOMS } from './restSentenceOf';
import { waitingSentenceOf } from './waitingSentenceOf';

type PartsParams = {
  readonly parts: ReadonlyArray<BriefPart>;
};

type RestParams = Parameters<typeof restSentenceOf>[0];

const AT = new Date(2026, 11, 26, 10, 30).getTime();

const textOf = ({ parts }: PartsParams): string =>
  parts
    .map((part) => part.text)
    .join('')
    .trim();

const NOTHING_DONE = { merged: 0, stopped: 0, unwritten: 0, other: 0 };

const REST: RestParams = {
  workingCount: 0,
  readyCount: 0,
  limit: null,
  done: { status: 'known', value: NOTHING_DONE },
  since: 'since yesterday',
  day: { status: 'known', value: null },
};

const meetingOf = (patch: Partial<NextMeeting>): AheadRow => ({
  kind: 'meeting',
  id: 'meeting:sync',
  atMs: AT,
  meeting: {
    id: 'sync',
    title: 'Northwind and Harborline, weekly sync on every open question of the rollout',
    startAt: AT,
    when: '10:30',
    day: AT,
    isToday: true,
    isNow: false,
    call: null,
    ...patch,
  },
});

describe('waitingSentenceOf', () => {
  it.each([
    [{ count: 1 }, 'One thing waits for you.'],
    [{ count: 7 }, 'Seven things wait for you.'],
    [{ count: 12 }, '12 things wait for you.'],
    [{ count: 0 }, 'Nothing needs you now.'],
    [{ count: 0, hasSessions: false }, 'Nothing runs yet. What should get done first?'],
    [{ count: 0, isKnown: false }, "What needs you can't be read."],
    [{ count: 2, isKnown: false }, 'Two things wait for you.'],
  ])('reads %j', (patch, text) => {
    expect(
      textOf({ parts: waitingSentenceOf({ isKnown: true, hasSessions: true, ...patch }) }),
    ).toBe(text);
  });
});

describe('restSentenceOf', () => {
  it('says which reminders are late and which are for today, and drops today last', () => {
    const saidOf = (params: Partial<RestParams>): string =>
      textOf({ parts: restSentenceOf({ ...REST, ...params }) }).trim();

    expect(saidOf({ notes: { late: 10, today: 2 } })).toBe(
      'Ten reminders are late, two more for today.',
    );
    expect(saidOf({ notes: { late: 1, today: 0 } })).toBe('One reminder is late.');
    expect(saidOf({ notes: { late: 0, today: 1 } })).toBe('One reminder is for today.');
    expect(saidOf({ notes: { late: 10, today: 2 }, room: 'least' })).toBe(
      'Ten reminders are late.',
    );
    expect(
      saidOf({
        notes: { late: 0, today: 1 },
        day: { status: 'known', value: { kind: 'reminder', atMs: Date.now() } },
      }),
    ).toBe('One reminder is for today.');
  });

  it('tells what works, what can merge, what happened and the day, in this order', () => {
    const parts = restSentenceOf({
      ...REST,
      workingCount: 3,
      readyCount: 1,
      done: { status: 'known', value: { merged: 2, stopped: 1, unwritten: 0, other: 4 } },
      day: { status: 'known', value: { kind: 'free-until', atMs: AT } },
    });

    expect(textOf({ parts })).toBe(
      `Three sessions are at work. One pull request is ready to merge. Two pull requests were merged and one run stopped since yesterday. You are free until ${formatClock({ at: AT })}.`,
    );
  });

  it('counts what has no word of its own, and names a meeting that was not transcribed', () => {
    expect(
      textOf({
        parts: restSentenceOf({
          ...REST,
          since: 'today',
          done: { status: 'known', value: { ...NOTHING_DONE, other: 2 } },
        }),
      }),
    ).toBe('Two things got done today.');
    expect(
      textOf({
        parts: restSentenceOf({
          ...REST,
          since: 'today',
          done: { status: 'known', value: { merged: 1, stopped: 2, unwritten: 1, other: 0 } },
        }),
      }),
    ).toBe(
      'One pull request was merged, two runs stopped and one meeting was not transcribed today.',
    );
  });

  it('holds the day back until it knows what happened, so a late read only adds at the end', () => {
    const early = restSentenceOf({
      ...REST,
      workingCount: 1,
      done: { status: 'reading' },
      day: { status: 'known', value: { kind: 'free-until', atMs: AT } },
    });
    const late = restSentenceOf({
      ...REST,
      workingCount: 1,
      done: { status: 'known', value: { ...NOTHING_DONE, merged: 1 } },
      day: { status: 'known', value: { kind: 'free-until', atMs: AT } },
    });

    expect(textOf({ parts: early })).toBe('One session is at work.');
    expect(late.slice(0, early.length)).toEqual(early);
  });

  it('says until when no agent can work, and still counts who is at work', () => {
    expect(
      textOf({ parts: restSentenceOf({ ...REST, workingCount: 2, limit: { until: '21:00' } }) }),
    ).toBe('No agent can work until 21:00. Two sessions are at work.');
    expect(textOf({ parts: restSentenceOf({ ...REST, limit: { until: null } }) })).toBe(
      'No agent can work now.',
    );
  });

  it('drops words first, then what merged, then the day, and never what stopped or runs', () => {
    const facts: RestParams = {
      ...REST,
      workingCount: 2,
      readyCount: 1,
      since: 'today',
      limit: { until: '21:00' },
      done: { status: 'known', value: { merged: 3, stopped: 1, unwritten: 0, other: 0 } },
      day: { status: 'known', value: { kind: 'free-until', atMs: AT } },
    };
    const until = `You are free until ${formatClock({ at: AT })}.`;
    const start = 'No agent can work until 21:00. Two sessions are at work. One is ready to merge.';
    const texts = SENTENCE_ROOMS.map((room) =>
      textOf({ parts: restSentenceOf({ ...facts, room }) }),
    );

    expect(texts.slice(1)).toEqual([
      `${start} Three were merged and one stopped today. ${until}`,
      `${start} One stopped today. ${until}`,
      `${start} One stopped today.`,
    ]);
    expect(texts.map((text) => text.length)).toEqual(
      [...texts.map((text) => text.length)].sort((left, right) => right - left),
    );
  });

  it('never puts the name of a meeting in the sentence', () => {
    const now = dayFactOf({ ahead: { day: 'today', rows: [meetingOf({ isNow: true })] } });
    const parts = restSentenceOf({ ...REST, day: { status: 'known', value: now } });

    expect(textOf({ parts })).toBe('You have a meeting now.');
  });
});

describe('dayFactOf', () => {
  it('takes the first meeting before a reminder that comes sooner', () => {
    expect(
      dayFactOf({
        ahead: {
          day: 'today',
          rows: [
            { kind: 'provider', id: 'provider:codex', atMs: AT - 1, providerId: 'codex' },
            meetingOf({}),
          ],
        },
      }),
    ).toEqual({ kind: 'free-until', atMs: AT });
  });

  it('says nothing about tomorrow', () => {
    expect(dayFactOf({ ahead: { day: 'tomorrow', rows: [meetingOf({})] } })).toBeNull();
  });
});
