import { describe, expect, it } from 'vitest';
import { brandId, type CalendarEvent, type CalendarSourceId } from '@goodboy/types';
import { usePinnedTimeZone } from '../../../test/usePinnedTimeZone';
import { MAIL_NOW, mailMessageOf } from '../view/testing/mailMessageOf';
import { mailFreeTimeOf } from './mailFreeTimeOf';

usePinnedTimeZone({ timeZone: 'Europe/Rome' });

type EventParams = {
  readonly day: number;
  readonly from: number;
  readonly to: number;
  readonly rest?: Partial<CalendarEvent>;
};

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();

const eventOf = ({ day, from, to, rest = {} }: EventParams): CalendarEvent => ({
  id: `event-${day}-${from}`,
  sourceId: brandId<CalendarSourceId>({ value: 'src-northwind' }),
  calendarId: 'team',
  uid: `uid-${day}-${from}`,
  title: 'Harborline sync',
  start: at(day, from),
  end: at(day, to),
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
  ...rest,
});

const ask = (text: string, events: ReadonlyArray<CalendarEvent> = []) =>
  mailFreeTimeOf({ message: mailMessageOf({ text, hoursAgo: 1 }), events, now: MAIL_NOW });

describe('mailFreeTimeOf', () => {
  it.each([
    ['Can we talk Thursday at 15:00?', at(31, 15)],
    ['Ci sentiamo giovedì alle 15?', at(31, 15)],
    ['Does tomorrow at 3pm work?', at(26, 15)],
    ['Call on 29 December at 10:30?', at(29, 10, 30)],
    ['Call on December 29, 10:30 am?', at(29, 10, 30)],
    ['Ci vediamo il 29/12 alle 11', at(29, 11)],
    ['Meet on 2026-12-30 at 09:00', at(30, 9)],
    ['Thursday 31 December at 15:00', at(31, 15)],
  ])('reads %s', (text, from) => {
    expect(ask(text)?.from).toBe(from);
  });

  it.each([
    'Can we talk Thursday?',
    'Is 15:00 ok?',
    'Thursday or Friday at 15:00?',
    'Thursday at 15:00 or at 17:00?',
    'Call on 12 or 19 January at 15:00',
    'Friday 31 December at 15:00',
    'Call on 05/06 at 15:00',
    'Thursday at 3',
    'Thursday at 15:00 CET',
    'The invoice of Thursday is 340.00 €',
    'Today at 09:00',
  ])('answers nothing for %s', (text) => {
    expect(ask(text)).toBeNull();
  });

  it('says how long the time stays free', () => {
    const result = ask('Thursday at 15:00?', [eventOf({ day: 31, from: 17, to: 18 })]);

    expect(result).toMatchObject({ isFree: true, to: at(31, 17) });
    expect(result?.label).toContain('free until 17:00');
  });

  it('says when a busy time ends, over meetings back to back', () => {
    const result = ask('Thursday at 15:00?', [
      eventOf({ day: 31, from: 14, to: 16 }),
      eventOf({ day: 31, from: 16, to: 17 }),
    ]);

    expect(result).toMatchObject({ isFree: false, to: at(31, 17) });
    expect(result?.label).toContain('busy until 17:00');
  });

  it('wants the whole range of the mail free', () => {
    const result = ask('Thursday from 15:00-17:00?', [eventOf({ day: 31, from: 16, to: 18 })]);

    expect(result).toMatchObject({ isFree: false });
    expect(result?.label).toContain('free only until 16:00');
  });

  it('ignores cancelled, declined and all day events', () => {
    const result = ask('Thursday at 15:00?', [
      eventOf({ day: 31, from: 15, to: 16, rest: { status: 'cancelled' } }),
      eventOf({ day: 31, from: 15, to: 16, rest: { isAllDay: true } }),
      eventOf({
        day: 31,
        from: 15,
        to: 16,
        rest: { attendees: [{ name: 'me', status: 'declined', isOrganizer: false, isYou: true }] },
      }),
    ]);

    expect(result?.isFree).toBe(true);
  });

  it('answers nothing for a private mail', () => {
    expect(
      mailFreeTimeOf({
        message: mailMessageOf({
          subject: 'Your verification code',
          text: 'Your code is 914220, Thursday at 15:00',
        }),
        events: [],
        now: MAIL_NOW,
      }),
    ).toBeNull();
  });
});
