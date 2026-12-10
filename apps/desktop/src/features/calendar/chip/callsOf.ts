import type { CalendarEvent, CalendarRoleEntry } from '@goodboy/types';
import { eventsWithRoles } from '../../../store/slices/calendar/eventsWithRoles';
import { meetingKeyOf } from '../../meetings/meetingKeyOf';
import type { ChipCall } from './callChipTypes';

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
  readonly now: number;
  readonly graceMs?: number;
  readonly isLinkRequired?: boolean;
};

export const callsOf = ({
  events,
  roles,
  now,
  graceMs = 0,
  isLinkRequired = true,
}: Params): ReadonlyArray<ChipCall> =>
  eventsWithRoles({ events, roles }).flatMap((event) => {
    const { callLink } = event;
    if (
      (isLinkRequired && callLink === null) ||
      event.isAllDay ||
      event.isBusyOnly ||
      event.end + graceMs <= now
    ) {
      return [];
    }
    if (event.status === 'cancelled') {
      return [];
    }
    return [
      {
        id: event.id,
        title: event.title,
        start: event.start,
        end: event.end,
        key: meetingKeyOf({ event }),
        link: callLink,
        isLinkTrusted: event.isCallLinkTrusted,
        isDeclined: event.attendees.some((guest) => guest.isYou && guest.status === 'declined'),
        people: event.attendees.map((guest) => guest.name),
      },
    ];
  });
