import { describe, expect, it } from 'vitest';
import { laterTimesOf } from './laterTimesOf';

type AtParams = {
  readonly day: number;
  readonly hour: number;
  readonly minute?: number;
};

const at = ({ day, hour, minute = 0 }: AtParams): number =>
  new Date(2026, 11, day, hour, minute).getTime();

describe('laterTimesOf', () => {
  it('offers an hour, tonight, tomorrow and Monday on a Saturday', () => {
    expect(laterTimesOf({ now: at({ day: 26, hour: 16, minute: 40 }) })).toEqual([
      { label: 'In an hour', at: at({ day: 26, hour: 17, minute: 40 }) },
      { label: 'Tonight', at: at({ day: 26, hour: 20 }) },
      { label: 'Tomorrow', at: at({ day: 27, hour: 9 }) },
      { label: 'Monday', at: at({ day: 28, hour: 9 }) },
    ]);
  });

  it('never offers a tonight that is past or no later than an hour', () => {
    for (const hour of [19, 20, 23]) {
      expect(laterTimesOf({ now: at({ day: 26, hour }) }).map(({ label }) => label)).toEqual([
        'In an hour',
        'Tomorrow',
        'Monday',
      ]);
    }
  });

  it('says Monday once: tomorrow on a Sunday, a week ahead on a Monday', () => {
    const sunday = laterTimesOf({ now: at({ day: 27, hour: 9 }) });
    expect(sunday.map(({ label }) => label)).toEqual(['In an hour', 'Tonight', 'Tomorrow']);
    const monday = laterTimesOf({ now: at({ day: 28, hour: 9 }) }).at(-1);
    expect(monday).toEqual({ label: 'Monday', at: new Date(2027, 0, 4, 9).getTime() });
  });
});
