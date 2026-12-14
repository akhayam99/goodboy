import { describe, expect, it } from 'vitest';
import {
  brandId,
  type CalendarEvent,
  type CalendarRoleEntry,
  type CalendarSourceId,
} from '@goodboy/types';
import { formatClock } from '../../shared/utils/time/formatClock';
import { chipLinesOf } from './chip/chipLinesOf';
import { nowNextOf } from './nowNextOf';

const SOURCE = brandId<CalendarSourceId>({ value: 'mac' });
const MINUTE = 60_000;
const NOW = new Date(2026, 11, 2, 10, 0).getTime();
const LINK = 'https://meet.google.com/abc-defg-hij';

const ROLES: ReadonlyArray<CalendarRoleEntry> = [
  { sourceId: SOURCE, calendarId: 'focus', role: 'focus' },
];

type EventParams = {
  readonly id: string;
  readonly from: number;
  readonly minutes: number;
  readonly calendarId?: string;
  readonly callLink?: string | null;
  readonly status?: CalendarEvent['status'];
  readonly isBusyOnly?: boolean;
  readonly isAllDay?: boolean;
};

const eventOf = ({
  id,
  from,
  minutes,
  calendarId = 'work',
  callLink = null,
  status = 'confirmed',
  isBusyOnly = false,
  isAllDay = false,
}: EventParams): CalendarEvent => ({
  id,
  sourceId: SOURCE,
  calendarId,
  uid: id,
  title: id,
  start: NOW + from * MINUTE,
  end: NOW + (from + minutes) * MINUTE,
  isAllDay,
  location: null,
  callLink,
  isCallLinkTrusted: callLink !== null,
  attendees: [],
  status,
  isBusyOnly,
});

const lineOf = (events: ReadonlyArray<CalendarEvent>, now = NOW) =>
  nowNextOf({ events, roles: ROLES, now });

describe('nowNextOf', () => {
  it('says nothing for a day with no timed meeting', () => {
    expect(lineOf([])).toBeNull();
    expect(
      lineOf([eventOf({ id: 'Harborline holiday', from: -600, minutes: 1440, isAllDay: true })]),
    ).toBeNull();
  });

  it('names what is live, when it ends and what follows, with Join for a call', () => {
    const line = lineOf([
      eventOf({ id: 'Harborline sync', from: -10, minutes: 30, callLink: LINK }),
      eventOf({ id: 'Northwind planning', from: 50, minutes: 30 }),
    ]);

    expect(line).toMatchObject({
      kind: 'live',
      lead: 'Now',
      title: 'Harborline sync',
      facts: 'ends in 20m · then Northwind planning in 50m',
      join: { id: 'Harborline sync', isFilled: true },
    });
  });

  it('has no Join for a live meeting without a call link', () => {
    const line = lineOf([eventOf({ id: 'ledger-core standup', from: -5, minutes: 15 })]);

    expect(line?.kind).toBe('live');
    expect(line?.join).toBeNull();
  });

  it('draws focus as time that is held, with the next meeting after it', () => {
    const line = lineOf([
      eventOf({ id: 'Deep work', from: -30, minutes: 90, calendarId: 'focus' }),
      eventOf({ id: 'Cascadia review', from: 120, minutes: 30 }),
    ]);

    expect(line).toMatchObject({
      kind: 'focus',
      lead: 'Focus',
      title: `Until ${formatClock({ at: NOW + 60 * MINUTE })}`,
      facts: 'then Cascadia review in 2h',
    });
  });

  it('says agents keep working when focus is all that is left today', () => {
    const line = lineOf([
      eventOf({ id: 'Deep work', from: -30, minutes: 90, calendarId: 'focus' }),
    ]);

    expect(line).toMatchObject({ kind: 'focus', facts: '' });
  });

  it('names the free time until the next meeting when it is long enough', () => {
    const line = lineOf([eventOf({ id: 'Northwind planning', from: 45, minutes: 30 })]);

    expect(line).toMatchObject({
      kind: 'next',
      lead: 'Next',
      title: 'Northwind planning',
      facts: `in 45m · free until ${formatClock({ at: NOW + 45 * MINUTE })}`,
      join: null,
    });
  });

  it('ends the free time at a coming focus block', () => {
    const line = lineOf([
      eventOf({ id: 'Deep work', from: 20, minutes: 30, calendarId: 'focus' }),
      eventOf({ id: 'Northwind planning', from: 60, minutes: 30 }),
    ]);

    expect(line?.facts).toBe(`in 1h · free until ${formatClock({ at: NOW + 20 * MINUTE })}`);
  });

  it('does not call a short wait free time', () => {
    const line = lineOf([eventOf({ id: 'Northwind planning', from: 10, minutes: 30 })]);

    expect(line?.facts).toBe('in 10m');
  });

  it('fills Join under five minutes and keeps it quiet before', () => {
    const near = lineOf([eventOf({ id: 'Harborline sync', from: 4, minutes: 30, callLink: LINK })]);
    const far = lineOf([eventOf({ id: 'Harborline sync', from: 20, minutes: 30, callLink: LINK })]);

    expect(near?.join).toEqual({ id: 'Harborline sync', title: 'Harborline sync', isFilled: true });
    expect(far?.join).toEqual({ id: 'Harborline sync', title: 'Harborline sync', isFilled: false });
  });

  it('gives Join to the next call only when it is the next meeting', () => {
    const line = lineOf([
      eventOf({ id: 'Acme intro', from: 10, minutes: 20 }),
      eventOf({ id: 'Harborline sync', from: 40, minutes: 30, callLink: LINK }),
    ]);

    expect(line?.title).toBe('Acme intro');
    expect(line?.join).toBeNull();
  });

  it('shows the same minutes as the call chip', () => {
    const start = NOW + 5 * MINUTE - 20_000;
    const event = eventOf({ id: 'Harborline sync', from: 0, minutes: 30, callLink: LINK });
    const line = lineOf([{ ...event, start, end: start + 30 * MINUTE }]);
    const chip = chipLinesOf({
      view: { kind: 'soon', title: 'Harborline sync', start, host: 'meet.google.com', rows: [] },
      now: NOW,
    });

    expect(line?.facts).toContain('in 5m');
    expect(chip.sub).toContain('in 5m');
  });

  it('ignores declined and cancelled meetings', () => {
    const declined: CalendarEvent = {
      ...eventOf({ id: 'Acme intro', from: 10, minutes: 20 }),
      attendees: [{ name: 'Me', status: 'declined', isOrganizer: false, isYou: true }],
    };
    const cancelled = eventOf({
      id: 'Cascadia review',
      from: 15,
      minutes: 20,
      status: 'cancelled',
    });
    const kept = eventOf({ id: 'Northwind planning', from: 60, minutes: 30 });

    expect(lineOf([declined, cancelled, kept])?.title).toBe('Northwind planning');
  });

  it('turns to tomorrow when today is done', () => {
    const line = lineOf([
      eventOf({ id: 'Harborline sync', from: -120, minutes: 30, callLink: LINK }),
      eventOf({ id: 'Cascadia review', from: 24 * 60 - 30, minutes: 30 }),
    ]);

    expect(line).toMatchObject({
      kind: 'tomorrow',
      lead: 'Tomorrow',
      title: 'Cascadia review',
      facts: `at ${formatClock({ at: NOW + (24 * 60 - 30) * MINUTE })}`,
      join: null,
    });
  });

  it('says nothing else today when nothing follows', () => {
    const line = lineOf([eventOf({ id: 'Harborline sync', from: -120, minutes: 30 })]);

    expect(line).toMatchObject({ kind: 'done', title: 'Nothing else today' });
  });

  it('counts a busy only block as a meeting named Busy', () => {
    const line = lineOf([eventOf({ id: 'private', from: 30, minutes: 30, isBusyOnly: true })]);

    expect(line?.title).toBe('Busy');
    expect(line?.join).toBeNull();
  });

  it('offers Start transcribing for a live meeting with a link, whatever the detection says', () => {
    const line = lineOf([
      eventOf({ id: 'Harborline sync', from: -10, minutes: 30, callLink: LINK }),
    ]);

    expect(line?.transcribe).toEqual({ id: 'Harborline sync' });
  });

  it('offers Start transcribing for a live meeting with guests and no link', () => {
    const guest = {
      name: 'Mara Ilic',
      status: 'accepted',
      isOrganizer: true,
      isYou: false,
    } as const;
    const event = { ...eventOf({ id: 'Acme review', from: -10, minutes: 30 }), attendees: [guest] };

    expect(lineOf([event])?.transcribe).toEqual({ id: 'Acme review' });
  });

  it('offers no Start transcribing for a lone live block, a coming meeting or a busy block', () => {
    expect(
      lineOf([eventOf({ id: 'Cascadia solo', from: -10, minutes: 30 })])?.transcribe,
    ).toBeNull();
    expect(
      lineOf([eventOf({ id: 'Harborline sync', from: 10, minutes: 30, callLink: LINK })])
        ?.transcribe,
    ).toBeNull();
    expect(
      lineOf([eventOf({ id: 'Dentist', from: -10, minutes: 30, isBusyOnly: true })])?.transcribe,
    ).toBeNull();
  });
});
