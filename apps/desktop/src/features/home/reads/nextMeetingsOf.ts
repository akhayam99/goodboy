import type { CalendarEvent, CalendarRoleEntry } from '@goodboy/types';
import { eventsWithRoles } from '../../../store/slices/calendar/eventsWithRoles';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { eventKindOf } from '../../calendar/eventKindOf';
import { eventTitleOf } from '../../calendar/eventTitleOf';
import type { ChipCall } from '../../calendar/chip/callChipTypes';
import { callsOf } from '../../calendar/chip/callsOf';
import { dayStartOf } from '../../calendar/dayStartOf';

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
  readonly now: number;
  readonly limit: number;
};

export type NextMeeting = Readonly<{
  id: string;
  title: string;
  startAt: number;
  when: string;
  day: number;
  isToday: boolean;
  isNow: boolean;
  call: ChipCall | null;
}>;

export const nextMeetingsOf = ({
  events,
  roles,
  now,
  limit,
}: Params): ReadonlyArray<NextMeeting> => {
  const calls = callsOf({ events, roles, now });
  const today = dayStartOf({ at: now });
  return eventsWithRoles({ events, roles })
    .filter((event) => !event.isAllDay && event.end > now)
    .sort((first, second) =>
      first.start === second.start ? first.id.localeCompare(second.id) : first.start - second.start,
    )
    .slice(0, Math.max(0, limit))
    .map((event) => {
      const call = calls.find((candidate) => candidate.id === event.id);
      const isNow = event.start <= now;
      return {
        id: event.id,
        title: eventTitleOf({ event, kind: eventKindOf({ event, roles }) }),
        startAt: event.start,
        when: isNow ? 'Now' : formatClock({ at: event.start }),
        day: dayStartOf({ at: event.start }),
        isToday: dayStartOf({ at: event.start }) === today,
        isNow,
        call: call !== undefined && call.isLinkTrusted ? call : null,
      };
    });
};
