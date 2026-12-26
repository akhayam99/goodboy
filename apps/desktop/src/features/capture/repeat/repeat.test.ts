import { describe, expect, it } from 'vitest';
import { pinTimeZone } from '../../../test/pinTimeZone';
import { missedRepeatsOf } from './missedRepeatsOf';
import { nextRepeatAt } from './nextRepeatAt';
import type { RepeatRule } from './repeatRule';
import { repeatRuleOf } from './repeatRuleOf';
import { repeatValueOf } from './repeatValueOf';
import { repeatWordsOf } from './repeatWordsOf';

pinTimeZone({ timeZone: 'Europe/Rome' });

type DateParams = {
  readonly text: string;
};

type RunParams = {
  readonly value: string;
  readonly from: string;
  readonly count: number;
};

const at = ({ text }: DateParams): number => new Date(text).getTime();

const shown = (time: number | null): string => {
  if (time === null) {
    return 'none';
  }
  const date = new Date(time);
  const part = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())} ${part(date.getHours())}:${part(date.getMinutes())}`;
};

const ruleOf = (value: string): RepeatRule => {
  const rule = repeatRuleOf({ value });
  if (rule === null) {
    throw new Error(`no rule in ${value}`);
  }
  return rule;
};

const runOf = ({ value, from, count }: RunParams): ReadonlyArray<string> => {
  const rule = ruleOf(value);
  let dueAt = at({ text: from });
  return Array.from({ length: count }, () => {
    dueAt = nextRepeatAt({ rule, dueAt, after: dueAt }) ?? 0;
    return shown(dueAt);
  });
};

describe('what is stored', () => {
  it.each(['day@540', 'weekday@0', 'week:1@540', 'weeks:2@1439', 'month:31@600', 'year:2-29@540'])(
    'reads %s and writes it back the same',
    (value) => {
      expect(repeatValueOf({ rule: ruleOf(value) })).toBe(value);
    },
  );

  it.each([
    'hour@5',
    'day',
    'day@1440',
    'day:1@5',
    'week:7@5',
    'weeks:1@5',
    'month:0@5',
    'year:13-1@5',
    'day@5@6',
    '',
  ])('knows no rule in "%s", and only says it repeats', (value) => {
    expect(repeatRuleOf({ value })).toBeNull();
    expect(repeatWordsOf({ value })).toBe('Repeats');
  });

  it.each([
    ['day@540', 'Every day'],
    ['weekday@540', 'Every weekday'],
    ['week:1@540', 'Every Monday'],
    ['week:0@540', 'Every Sunday'],
    ['weeks:2@540', 'Every 2 weeks'],
    ['month:1@540', 'Every first of the month'],
    ['month:2@540', 'Every 2nd of the month'],
    ['month:12@540', 'Every 12th of the month'],
    ['month:23@540', 'Every 23rd of the month'],
    ['month:31@540', 'Last day of every month'],
    ['year:2-29@540', 'Every year on Feb 29'],
  ])('says %s as "%s"', (value, words) => {
    expect(repeatWordsOf({ value })).toBe(words);
  });
});

describe('the next time', () => {
  it.each([
    [
      'the 31st on the last day of a short month, and on the 31st after it',
      { value: 'month:31@540', from: '2027-12-31T09:00', count: 4 },
      ['2028-01-31 09:00', '2028-02-29 09:00', '2028-03-31 09:00', '2028-04-30 09:00'],
    ],
    [
      '29 February on the 28th, and back on the 29th in a leap year',
      { value: 'year:2-29@540', from: '2026-02-28T09:00', count: 3 },
      ['2027-02-28 09:00', '2028-02-29 09:00', '2029-02-28 09:00'],
    ],
    [
      'a weekday over the weekend',
      { value: 'weekday@540', from: '2026-12-24T09:00', count: 3 },
      ['2026-12-25 09:00', '2026-12-28 09:00', '2026-12-29 09:00'],
    ],
    [
      'every two weeks from its first day',
      { value: 'weeks:2@540', from: '2026-12-18T09:00', count: 2 },
      ['2027-01-01 09:00', '2027-01-15 09:00'],
    ],
    [
      'nine in the morning over the change to summer time',
      { value: 'day@540', from: '2027-03-27T09:00', count: 2 },
      ['2027-03-28 09:00', '2027-03-29 09:00'],
    ],
    [
      'nine in the morning over the change to winter time',
      { value: 'day@540', from: '2026-10-24T09:00', count: 2 },
      ['2026-10-25 09:00', '2026-10-26 09:00'],
    ],
    [
      'an hour at night that is skipped once, and is itself again the day after',
      { value: 'day@150', from: '2027-03-27T02:30', count: 2 },
      ['2027-03-28 03:30', '2027-03-29 02:30'],
    ],
  ])('puts %s', (_, run, expected) => {
    expect(runOf(run)).toEqual(expected);
  });

  it('is after now, not after the one that was missed', () => {
    const dueAt = at({ text: '2026-12-07T09:00' });

    expect(
      shown(
        nextRepeatAt({
          rule: ruleOf('week:1@540'),
          dueAt,
          after: at({ text: '2026-12-26T16:40' }),
        }),
      ),
    ).toBe('2026-12-28 09:00');
  });

  it('counts the two weeks from the first day also after three missed ones', () => {
    const dueAt = at({ text: '2026-11-13T09:00' });

    expect(
      shown(
        nextRepeatAt({
          rule: ruleOf('weeks:2@540'),
          dueAt,
          after: at({ text: '2026-12-26T10:00' }),
        }),
      ),
    ).toBe('2027-01-08 09:00');
  });
});

describe('what was missed', () => {
  it.each([
    ['one, on its own day', 'week:1@540', '2026-12-21T09:00', '2026-12-21 09:00', 1],
    ['three weeks', 'week:1@540', '2026-12-07T09:00', '2026-12-21 09:00', 3],
    ['today counts once its hour has come', 'day@540', '2026-12-24T09:00', '2026-12-26 09:00', 3],
    ['today is still ahead', 'day@1080', '2026-12-24T18:00', '2026-12-25 18:00', 2],
    ['a year of days stops at 100', 'day@540', '2025-12-24T09:00', '2026-12-26 09:00', 100],
  ])('is one line for %s', (_, value, from, newest, count) => {
    const missed = missedRepeatsOf({
      rule: ruleOf(value),
      dueAt: at({ text: from }),
      now: at({ text: '2026-12-26T16:40' }),
    });

    expect([shown(missed.newestAt), missed.count]).toEqual([newest, count]);
  });
});
