// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type CalendarEvent,
  type CalendarRoleEntry,
  type CalendarSourceId,
} from '@goodboy/types';
import { nextUpOf } from './nextUpOf';

const SOURCE = brandId<CalendarSourceId>({ value: 'src-northwind' });
const MINUTE = 60_000;
const NOW = new Date(2026, 10, 29, 10, 0).getTime();

type EventParams = {
  readonly id: string;
  readonly startsIn: number;
  readonly lasts?: number;
  readonly patch?: Partial<CalendarEvent>;
};

const eventOf = ({ id, startsIn, lasts = 30, patch = {} }: EventParams): CalendarEvent => ({
  id,
  sourceId: SOURCE,
  calendarId: 'harborline',
  uid: `${id}@harborline`,
  title: id,
  start: NOW + startsIn * MINUTE,
  end: NOW + (startsIn + lasts) * MINUTE,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
  ...patch,
});

const NO_ROLES: ReadonlyArray<CalendarRoleEntry> = [];

const read = (events: ReadonlyArray<CalendarEvent>) =>
  nextUpOf({ events, roles: NO_ROLES, now: NOW });

describe('nextUpOf', () => {
  it('picks the earliest meeting that has not ended and says when it starts', () => {
    const next = read([
      eventOf({ id: 'ledger-core sync', startsIn: 90 }),
      eventOf({ id: 'payments-api review', startsIn: 25 }),
      eventOf({ id: 'standup', startsIn: -90 }),
    ]);

    expect(next).toMatchObject({
      kind: 'meeting',
      id: 'payments-api review',
      title: 'payments-api review',
      when: 'in 25m · 10:25',
    });
  });

  it('keeps the meeting you are in as Now', () => {
    const next = read([eventOf({ id: 'notify-relay retro', startsIn: -10, lasts: 45 })]);

    expect(next).toMatchObject({ kind: 'meeting', when: 'Now · 09:50' });
  });

  it('reads one clock when the meeting is more than an hour away', () => {
    const next = read([eventOf({ id: 'Acme planning', startsIn: 180 })]);

    expect(next).toMatchObject({ kind: 'meeting', when: '13:00' });
  });

  it('offers the call only when it has a link Goodboy trusts', () => {
    const trusted = read([
      eventOf({
        id: 'Acme planning',
        startsIn: 20,
        patch: { callLink: 'https://meet.example/acme', isCallLinkTrusted: true },
      }),
    ]);
    const unknown = read([
      eventOf({
        id: 'Acme planning',
        startsIn: 20,
        patch: { callLink: 'https://elsewhere.example/acme', isCallLinkTrusted: false },
      }),
    ]);
    const none = read([eventOf({ id: 'Acme planning', startsIn: 20 })]);

    expect(trusted).toMatchObject({ call: { link: 'https://meet.example/acme' } });
    expect(unknown).toMatchObject({ call: null });
    expect(none).toMatchObject({ call: null });
  });

  it('carries the meeting only, with no line about the sessions that need you', () => {
    const next = read([eventOf({ id: 'Acme planning', startsIn: 20 })]);

    expect(next).toMatchObject({ kind: 'meeting', id: 'Acme planning' });
    expect(Object.keys(next)).not.toContain('needs');
  });

  it('skips all day rows, cancelled meetings, busy blocks and focus time', () => {
    const roles: ReadonlyArray<CalendarRoleEntry> = [
      { sourceId: SOURCE, calendarId: 'focus', role: 'focus' },
    ];
    const next = nextUpOf({
      events: [
        eventOf({ id: 'holiday', startsIn: -300, lasts: 900, patch: { isAllDay: true } }),
        eventOf({ id: 'cancelled', startsIn: 5, patch: { status: 'cancelled' } }),
        eventOf({ id: 'busy', startsIn: 10, patch: { isBusyOnly: true } }),
        eventOf({ id: 'deep work', startsIn: 15, patch: { calendarId: 'focus' } }),
        eventOf({ id: 'payments-api review', startsIn: 40 }),
      ],
      roles,
      now: NOW,
    });

    expect(next).toMatchObject({ kind: 'meeting', id: 'payments-api review' });
  });

  it('is none with no meeting left today', () => {
    expect(read([])).toEqual({ kind: 'none' });
    expect(read([eventOf({ id: 'standup', startsIn: -90 })])).toEqual({ kind: 'none' });
    expect(read([eventOf({ id: 'tomorrow', startsIn: 24 * 60 })])).toEqual({ kind: 'none' });
  });

  it('names the day of the meeting so Calendar opens on it', () => {
    const next = read([eventOf({ id: 'Acme planning', startsIn: 20 })]);

    expect(next).toMatchObject({ day: new Date(2026, 10, 29).getTime() });
  });
});
