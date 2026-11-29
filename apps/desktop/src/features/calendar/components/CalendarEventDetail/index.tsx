import { IconButton, StatusDot } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import type { CalendarEvent, CalendarRoleEntry, Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import type { CalendarRow } from '../../calendarRowsOf';
import { callsOf } from '../../chip/callsOf';
import { eventKindOf } from '../../eventKindOf';
import { eventTitleOf } from '../../eventTitleOf';
import { linkHostOf } from '../../linkHostOf';
import { calendarIdentity } from '../../../session/timeline/calendarIdentity';
import { EventMeetingRow } from '../../../meetings/components/EventMeetingRow';
import { BeforeCallBlock } from './BeforeCallBlock';
import { CallActions } from './CallActions';
import { EventPeople } from './EventPeople';

type Props = {
  readonly event: CalendarEvent;
  readonly row: CalendarRow | null;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
  readonly needsYou: ReadonlyArray<Session>;
  readonly now: number;
  readonly onClose: () => void;
};

const BUSY_NOTE = 'Shown as busy only. Goodboy never reads its title.';
const FOCUS_NOTE = 'Agents keep working through this focus block.';

type WhenParams = {
  readonly event: CalendarEvent;
};

const whenOf = ({ event }: WhenParams): string =>
  event.isAllDay
    ? 'All day'
    : `${formatClock({ at: event.start })} to ${formatClock({ at: event.end })}`;

export const CalendarEventDetail = ({ event, row, roles, needsYou, now, onClose }: Props) => {
  const sourceLabel = useAppStore(
    (state) => state.calendarSources.find((source) => source.id === event.sourceId)?.label ?? null,
  );
  const kind = eventKindOf({ event, roles });
  const title = eventTitleOf({ event, kind });
  const host = event.callLink === null ? null : linkHostOf({ link: event.callLink });
  const isEnded = event.end <= now;
  const isCallSoon = row?.isCallSoon ?? false;
  const call = callsOf({ events: [event], roles, now })[0] ?? null;
  const color = calendarIdentity({ sourceId: event.sourceId, calendarId: event.calendarId });

  return (
    <div data-calendar-event={event.id} className="flex min-w-0 flex-col gap-4 p-4">
      <header className="flex min-w-0 items-start gap-2">
        <span className="flex h-5 shrink-0 items-center">
          <StatusDot tone="neutral" color={color} size="sm" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="text-heading text-foreground">{title}</h2>
          <p className="truncate text-meta text-muted-foreground">
            {joinFacts({ facts: [whenOf({ event }), sourceLabel, host] })}
          </p>
        </div>
        <IconButton icon={X} label="Close" size="xs" onClick={onClose} />
      </header>
      {kind === 'busy' ? <p className="text-meta text-muted-foreground">{BUSY_NOTE}</p> : null}
      {kind === 'focus' ? <p className="text-meta text-muted-foreground">{FOCUS_NOTE}</p> : null}
      {kind === 'event' && event.callLink !== null && !isEnded ? (
        <CallActions link={event.callLink} isTrusted={event.isCallLinkTrusted} call={call} />
      ) : null}
      {kind === 'event' && isCallSoon && needsYou.length > 0 ? (
        <BeforeCallBlock sessions={needsYou} />
      ) : null}
      {kind === 'event' && event.attendees.length > 0 ? (
        <EventPeople people={event.attendees} />
      ) : null}
      {kind === 'event' ? <EventMeetingRow event={event} /> : null}
    </div>
  );
};
