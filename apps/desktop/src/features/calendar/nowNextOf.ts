import type { CalendarEvent, CalendarRoleEntry } from '@goodboy/types';
import { joinFacts } from '../../shared/utils/joinFacts';
import { canTranscribeNowOf } from '../meetings/canTranscribeNowOf';
import { formatClock } from '../../shared/utils/time/formatClock';
import { callsOf } from './chip/callsOf';
import type { ChipCall } from './chip/callChipTypes';
import { nextCallStartOf } from './chip/nextCallStartOf';
import { untilDurationOf } from './chip/untilDurationOf';
import { dayStartOf } from './dayStartOf';
import { eventKindOf } from './eventKindOf';
import { eventTitleOf } from './eventTitleOf';
import { freeGapsOf } from './freeGapsOf';

export type NowNextKind = 'live' | 'focus' | 'next' | 'tomorrow' | 'done';

export type NowNextJoin = {
  readonly id: string;
  readonly title: string;
  readonly isFilled: boolean;
};

export type NowNextTranscribe = {
  readonly id: string;
};

export type NowNextLine = {
  readonly kind: NowNextKind;
  readonly lead: string;
  readonly title: string;
  readonly facts: string;
  readonly join: NowNextJoin | null;
  readonly transcribe: NowNextTranscribe | null;
};

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
  readonly now: number;
};

type Item = {
  readonly event: CalendarEvent;
  readonly title: string;
};

type EventParams = {
  readonly event: CalendarEvent;
};

type ItemParams = {
  readonly item: Item | undefined;
};

type JoinParams = {
  readonly item: Item;
  readonly calls: ReadonlyArray<ChipCall>;
  readonly now: number;
};

type TranscribeParams = {
  readonly item: Item;
  readonly now: number;
};

type SpanParams = {
  readonly items: ReadonlyArray<Item>;
  readonly now: number;
};

type NextFactsParams = {
  readonly item: Item | undefined;
  readonly now: number;
};

const MINUTE_MS = 60_000;
const JOIN_FILLED_MS = 5 * MINUTE_MS;
const FREE_MIN_MS = 15 * MINUTE_MS;

const isDeclinedOf = ({ event }: EventParams): boolean =>
  event.attendees.some((guest) => guest.isYou && guest.status === 'declined');

const heldNowOf = ({ items, now }: SpanParams): Item | undefined =>
  items.filter((item) => item.event.start <= now && item.event.end > now).at(-1);

const joinOf = ({ item, calls, now }: JoinParams): NowNextJoin | null => {
  const call = calls.find((candidate) => candidate.id === item.event.id);
  if (call === undefined) {
    return null;
  }
  const isLive = item.event.start <= now;
  if (!isLive && nextCallStartOf({ calls, endAt: now }) !== item.event.start) {
    return null;
  }
  return {
    id: item.event.id,
    title: item.title,
    isFilled: item.event.start - now < JOIN_FILLED_MS,
  };
};

const transcribeOf = ({ item, now }: TranscribeParams): NowNextTranscribe | null =>
  canTranscribeNowOf({ event: item.event, now }) ? { id: item.event.id } : null;

const thenOf = ({ item, now }: NextFactsParams): string | null => {
  if (item === undefined) {
    return null;
  }
  const wait = untilDurationOf({ start: item.event.start, now });
  return `then ${item.title}${wait === null ? '' : ` in ${wait}`}`;
};

const untilClockOf = ({ item }: ItemParams): string =>
  item === undefined ? '' : `Until ${formatClock({ at: item.event.end })}`;

export const nowNextOf = ({ events, roles, now }: Params): NowNextLine | null => {
  const dayEnd = dayStartOf({ at: now, dayOffset: 1 });
  const tomorrowEnd = dayStartOf({ at: now, dayOffset: 2 });
  const meetings: Array<Item> = [];
  const focus: Array<Item> = [];
  for (const event of events) {
    if (event.isAllDay || event.status === 'cancelled' || isDeclinedOf({ event })) {
      continue;
    }
    const kind = eventKindOf({ event, roles });
    const item = { event, title: eventTitleOf({ event, kind }) };
    if (kind === 'focus') {
      focus.push(item);
      continue;
    }
    meetings.push(item);
  }
  if (meetings.length === 0 && focus.length === 0) {
    return null;
  }
  meetings.sort((first, second) =>
    first.event.start === second.event.start
      ? first.event.id.localeCompare(second.event.id)
      : first.event.start - second.event.start,
  );
  const calls = callsOf({ events, roles, now });
  const live = heldNowOf({ items: meetings, now });
  const heldFocus = heldNowOf({ items: focus, now });
  const upcoming = meetings.find((item) => item.event.start > now && item.event.start < dayEnd);

  if (live !== undefined) {
    const left = untilDurationOf({ start: live.event.end, now });
    return {
      kind: 'live',
      lead: 'Now',
      title: live.title,
      facts: joinFacts({
        facts: [left === null ? null : `ends in ${left}`, thenOf({ item: upcoming, now })],
      }),
      join: joinOf({ item: live, calls, now }),
      transcribe: transcribeOf({ item: live, now }),
    };
  }

  if (heldFocus !== undefined) {
    return {
      kind: 'focus',
      lead: 'Focus',
      title: untilClockOf({ item: heldFocus }),
      facts: upcoming === undefined ? '' : (thenOf({ item: upcoming, now }) ?? ''),
      join: upcoming === undefined ? null : joinOf({ item: upcoming, calls, now }),
      transcribe: null,
    };
  }

  if (upcoming !== undefined) {
    const wait = untilDurationOf({ start: upcoming.event.start, now });
    const busy = [...meetings, ...focus].map((item) => ({
      start: item.event.start,
      end: item.event.end,
    }));
    const gap = freeGapsOf({ busy, from: now, to: dayEnd, minMs: FREE_MIN_MS }).find(
      (candidate) => candidate.start === now,
    );
    return {
      kind: 'next',
      lead: 'Next',
      title: upcoming.title,
      facts: joinFacts({
        facts: [
          wait === null ? null : `in ${wait}`,
          gap === undefined ? null : `free until ${formatClock({ at: gap.end })}`,
        ],
      }),
      join: joinOf({ item: upcoming, calls, now }),
      transcribe: null,
    };
  }

  const tomorrow = meetings.find(
    (item) => item.event.start >= dayEnd && item.event.start < tomorrowEnd,
  );
  if (tomorrow !== undefined) {
    return {
      kind: 'tomorrow',
      lead: 'Tomorrow',
      title: tomorrow.title,
      facts: `at ${formatClock({ at: tomorrow.event.start })}`,
      join: null,
      transcribe: null,
    };
  }
  return {
    kind: 'done',
    lead: '',
    title: 'Nothing else today',
    facts: '',
    join: null,
    transcribe: null,
  };
};
