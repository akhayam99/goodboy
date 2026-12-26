import { describe, expect, it } from 'vitest';
import { NO_NOTE_CHOICE, type NoteChoice } from './noteChoice';
import { noteDueOf } from './noteDueOf';
import { noteDayOptionsOf } from './noteDayOptionsOf';
import { parseCapture } from './parse/parseCapture';

const NOW = new Date(2026, 11, 26, 16, 40).getTime();

type AtParams = {
  readonly day: number;
  readonly hour?: number;
  readonly minute?: number;
};

type DueParams = {
  readonly text: string;
  readonly choice?: Partial<NoteChoice>;
  readonly now?: number;
};

const at = ({ day, hour = 0, minute = 0 }: AtParams): number =>
  new Date(2026, 11, day, hour, minute).getTime();

const due = ({ text, choice = {}, now = NOW }: DueParams) =>
  noteDueOf({ parsed: parseCapture({ text, now }), choice: { ...NO_NOTE_CHOICE, ...choice }, now });

describe('what I press goes before what I wrote', () => {
  it('saves what the words say when nothing is pressed', () => {
    expect(due({ text: 'call the bank at 5' })).toEqual({
      at: at({ day: 26, hour: 17 }),
      isMoved: false,
      other: 5 * 60,
    });
  });

  it('takes the other hour, which has passed, to tomorrow', () => {
    expect(due({ text: 'call the bank at 5', choice: { minutes: 300 } })).toEqual({
      at: at({ day: 27, hour: 5 }),
      isMoved: true,
      other: null,
    });
  });

  it('comes back to today when the new hour is still ahead', () => {
    const text = 'standup at 08:00';
    expect(due({ text })?.at).toBe(at({ day: 27, hour: 8 }));
    expect(due({ text, choice: { minutes: 18 * 60 } })?.at).toBe(at({ day: 26, hour: 18 }));
  });

  it('keeps the day of the words with another hour, and the hour with another day', () => {
    const text = 'monday at 10:15 review';
    expect(due({ text, choice: { minutes: 840 } })?.at).toBe(at({ day: 28, hour: 14 }));
    expect(due({ text, choice: { day: at({ day: 30 }) } })?.at).toBe(
      at({ day: 30, hour: 10, minute: 15 }),
    );
  });

  it('is no date after Not a date, whatever the words say', () => {
    expect(due({ text: 'tomorrow at 9', choice: { isOff: true } })).toBeNull();
    expect(due({ text: 'no date at all' })).toBeNull();
  });

  it('keeps the hour on the wall over a clock change', () => {
    const now = new Date(2026, 9, 24, 12).getTime();
    const change = new Date(2026, 9, 25).getTime();
    expect(due({ text: 'today at 18:00 x', choice: { day: change }, now })?.at).toBe(
      new Date(2026, 9, 25, 18).getTime(),
    );
  });
});

describe('the days to press', () => {
  it('offers today only while an hour of it is left', () => {
    expect(noteDayOptionsOf({ now: NOW }).map(({ label }) => label)).toEqual([
      'Today',
      'Tomorrow',
      'Monday',
      'In a week',
    ]);
    expect(
      noteDayOptionsOf({ now: at({ day: 26, hour: 23, minute: 10 }) }).map(({ label }) => label),
    ).toEqual(['Tomorrow', 'Monday', 'In a week']);
  });

  it('never says Monday for tomorrow or for a week from now', () => {
    const labelsOn = (day: number) =>
      noteDayOptionsOf({ now: at({ day, hour: 9 }) }).map(({ label }) => label);
    expect(labelsOn(27)).toEqual(['Today', 'Tomorrow', 'In a week']);
    expect(labelsOn(28)).toEqual(['Today', 'Tomorrow', 'In a week']);
  });
});
