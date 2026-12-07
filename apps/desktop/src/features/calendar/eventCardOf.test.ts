import { describe, expect, it } from 'vitest';
import {
  brandId,
  type CalendarEvent,
  type CalendarEventStatus,
  type CalendarGuestStatus,
  type CalendarSourceId,
} from '@goodboy/types';
import { calendarWeekOf } from './calendarWeekOf';
import { dayStartOf } from './dayStartOf';
import { eventCardOf } from './eventCardOf';

const MINUTE = 60_000;
const NOW = new Date(2026, 11, 2, 11, 20).getTime();
const LINK = 'https://meet.example.com/acme-intro';

type EventParams = {
  readonly start: number;
  readonly minutes?: number;
  readonly status?: CalendarEventStatus;
  readonly answer?: CalendarGuestStatus | null;
  readonly callLink?: string | null;
  readonly isCallLinkTrusted?: boolean;
};

const eventOf = ({
  start,
  minutes = 60,
  status = 'confirmed',
  answer = null,
  callLink = null,
  isCallLinkTrusted = true,
}: EventParams): CalendarEvent => ({
  id: 'harborline-sync',
  sourceId: brandId<CalendarSourceId>({ value: 'mac' }),
  calendarId: 'work',
  uid: 'harborline-sync',
  title: 'Harborline sync',
  start,
  end: start + minutes * MINUTE,
  isAllDay: false,
  location: null,
  callLink,
  isCallLinkTrusted,
  attendees:
    answer === null ? [] : [{ name: 'Ana Acme', status: answer, isOrganizer: false, isYou: true }],
  status,
  isBusyOnly: false,
});

describe('eventCardOf', () => {
  it('reads past, live, soon and future from the clock', () => {
    const phaseAt = (offsetMinutes: number) =>
      eventCardOf({ event: eventOf({ start: NOW + offsetMinutes * MINUTE }), now: NOW }).phase;
    expect(phaseAt(-120)).toBe('past');
    expect(phaseAt(-10)).toBe('live');
    expect(phaseAt(9)).toBe('soon');
    expect(phaseAt(45)).toBe('future');
  });

  it('counts down to a call that starts soon and lets you join it', () => {
    const card = eventCardOf({
      event: eventOf({ start: NOW + 9 * MINUTE, callLink: LINK }),
      now: NOW,
    });
    expect(card).toMatchObject({ stateLabel: 'in 9 min', hasCallLink: true, isJoinable: true });
  });

  it('marks a live call and keeps Join off an untrusted link', () => {
    const trusted = eventCardOf({
      event: eventOf({ start: NOW - 5 * MINUTE, callLink: LINK }),
      now: NOW,
    });
    const untrusted = eventCardOf({
      event: eventOf({ start: NOW - 5 * MINUTE, callLink: LINK, isCallLinkTrusted: false }),
      now: NOW,
    });
    expect(trusted).toMatchObject({ stateLabel: 'Live', isJoinable: true });
    expect(untrusted).toMatchObject({ stateLabel: 'Live', hasCallLink: true, isJoinable: false });
  });

  it('shows your answer on a future card', () => {
    const replyAt = (answer: CalendarGuestStatus) =>
      eventCardOf({ event: eventOf({ start: NOW + 3 * 60 * MINUTE, answer }), now: NOW });
    expect(replyAt('accepted')).toMatchObject({ reply: 'accepted', stateLabel: null });
    expect(replyAt('pending')).toMatchObject({ reply: 'waiting', stateLabel: 'Reply' });
    expect(replyAt('tentative')).toMatchObject({ reply: 'maybe', stateLabel: 'Maybe' });
    expect(replyAt('declined')).toMatchObject({ reply: 'declined', stateLabel: 'Declined' });
  });

  it('reads a tentative event as maybe when no guest answer is stored', () => {
    const card = eventCardOf({
      event: eventOf({ start: NOW + 3 * 60 * MINUTE, status: 'tentative' }),
      now: NOW,
    });
    expect(card.reply).toBe('maybe');
  });

  it('drops the call link and Join from a cancelled or declined event', () => {
    const cancelled = eventCardOf({
      event: eventOf({ start: NOW + 5 * MINUTE, status: 'cancelled', callLink: LINK }),
      now: NOW,
    });
    const declined = eventCardOf({
      event: eventOf({ start: NOW + 5 * MINUTE, answer: 'declined', callLink: LINK }),
      now: NOW,
    });
    expect(cancelled).toMatchObject({
      reply: 'cancelled',
      stateLabel: 'Cancelled',
      hasCallLink: false,
      isJoinable: false,
    });
    expect(declined).toMatchObject({ stateLabel: 'Declined', isJoinable: false });
  });

  it('keeps a past card quiet, with no label and no call link', () => {
    const card = eventCardOf({
      event: eventOf({ start: NOW - 3 * 60 * MINUTE, callLink: LINK, answer: 'accepted' }),
      now: NOW,
    });
    expect(card).toMatchObject({ phase: 'past', stateLabel: null, hasCallLink: false });
  });

  it('carries the card onto the week block with its time range and a spoken state', () => {
    const event = eventOf({ start: NOW + 9 * MINUTE, callLink: LINK });
    const week = calendarWeekOf({
      events: [event],
      roles: [],
      now: NOW,
      shown: dayStartOf({ at: NOW }),
      days: 7,
    });
    const block = week.days.flatMap((day) => day.blocks)[0];
    expect(block).toMatchObject({
      phase: 'soon',
      stateLabel: 'in 9 min',
      rangeLabel: '11:29 to 12:29',
      isJoinable: true,
      ariaLabel: '11:29 Harborline sync in 9 min',
    });
  });
});
