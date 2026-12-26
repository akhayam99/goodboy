// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { usePinnedTimeZone } from '../../../test/usePinnedTimeZone';
import { snoozeTimesOf } from './snoozeTimesOf';

usePinnedTimeZone({ timeZone: 'Europe/Rome' });

type AtParams = {
  readonly day: number;
  readonly hour: number;
};

const at = ({ day, hour }: AtParams): number => new Date(2026, 11, day, hour).getTime();

describe('snoozeTimesOf', () => {
  it.each([
    ['Thursday', 24, 25, 'tomorrow'],
    ['Friday', 25, 28, 'Monday'],
    ['Saturday', 26, 28, 'Monday'],
    ['Sunday', 27, 28, 'tomorrow'],
  ])('on a %s rings at nine on the next working morning', (_name, day, expected, name) => {
    expect(snoozeTimesOf({ now: at({ day, hour: 16 }) })).toMatchObject({
      nextMorning: at({ day: expected, hour: 9 }),
      nextMorningName: name,
      tomorrowMorning: at({ day: day + 1, hour: 9 }),
    });
  });
});
