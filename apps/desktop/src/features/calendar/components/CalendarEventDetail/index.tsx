import type { CalendarEvent, CalendarRoleEntry, Session } from '@goodboy/types';
import type { CalendarRow } from '../../calendarRowsOf';
import { callsOf } from '../../chip/callsOf';
import { eventKindOf } from '../../eventKindOf';
import { EventMeetingRow } from '../../../meetings/EventMeetingRow';
import { BeforeCallBlock } from './BeforeCallBlock';
import { CallActions } from './CallActions';
import { EventPeople } from './EventPeople';

type Props = {
  readonly event: CalendarEvent;
  readonly heading: string;
  readonly when: string;
  readonly row: CalendarRow | null;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
  readonly needsYou: ReadonlyArray<Session>;
  readonly now: number;
};

const BUSY_NOTE = 'Busy only. The title stays unread.';
const FOCUS_NOTE = 'Agents keep working.';

export const CalendarEventDetail = ({ event, heading, when, row, roles, needsYou, now }: Props) => {
  const kind = eventKindOf({ event, roles });
  const isEnded = event.end <= now || event.status === 'cancelled';
  const isCallSoon = row?.isCallSoon ?? false;
  const call = callsOf({ events: [event], roles, now })[0] ?? null;
  const isJoinShown = kind === 'event' && event.callLink !== null && !isEnded;

  return (
    <div data-calendar-event={event.id} className="flex min-w-0 flex-col gap-section p-default">
      <header className="flex min-w-0 flex-col gap-tight">
        <h2 className="text-title text-foreground">{heading}</h2>
        <p className="text-body tabular-nums text-muted-foreground">{when}</p>
      </header>
      {kind === 'busy' ? <p className="text-meta text-muted-foreground">{BUSY_NOTE}</p> : null}
      {kind === 'focus' ? <p className="text-meta text-muted-foreground">{FOCUS_NOTE}</p> : null}
      {isJoinShown && event.callLink !== null ? (
        <CallActions link={event.callLink} isTrusted={event.isCallLinkTrusted} call={call} />
      ) : null}
      {kind === 'event' && isCallSoon && needsYou.length > 0 ? (
        <BeforeCallBlock sessions={needsYou} />
      ) : null}
      {kind === 'event' && event.attendees.length > 0 ? <EventPeople event={event} /> : null}
      {kind === 'event' ? <EventMeetingRow event={event} isReportFilled={!isJoinShown} /> : null}
    </div>
  );
};
