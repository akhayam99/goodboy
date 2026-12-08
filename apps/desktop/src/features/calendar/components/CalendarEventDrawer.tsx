import { useMemo } from 'react';
import { DrawerFrame, StatusDot } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { useNow } from '../../../shared/hooks/useNow';
import { useNowSessions } from '../../../shared/hooks/useNowSessions';
import { joinFacts } from '../../../shared/utils/joinFacts';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { calendarIdentity } from '../../session/timeline/calendarIdentity';
import { calendarRowsOf } from '../calendarRowsOf';
import { eventKindOf } from '../eventKindOf';
import { eventTitleOf } from '../eventTitleOf';
import { linkHostOf } from '../linkHostOf';
import { CalendarEventDetail } from './CalendarEventDetail';

type Props = {
  readonly eventId: string;
  readonly onClose: () => void;
};

type WhenParams = {
  readonly event: CalendarEvent;
};

const CLOCK_MS = 30_000;

const whenOf = ({ event }: WhenParams): string =>
  event.isAllDay
    ? 'All day'
    : `${formatClock({ at: event.start })} to ${formatClock({ at: event.end })}`;

export const CalendarEventDrawer = ({ eventId, onClose }: Props) => {
  const now = useNow(CLOCK_MS);
  const roles = useAppStore((state) => state.calendarRoles);
  const event = useAppStore(
    (state) =>
      state.calendarDay?.events.find((entry) => entry.id === eventId) ??
      state.calendarDay?.cancelled.find((entry) => entry.id === eventId) ??
      null,
  );
  const sourceLabel = useAppStore((state) =>
    event === null
      ? null
      : (state.calendarSources.find((source) => source.id === event.sourceId)?.label ?? null),
  );
  const { needsYou } = useNowSessions({});
  const row = useMemo(
    () => (event === null ? null : (calendarRowsOf({ events: [event], roles, now })[0] ?? null)),
    [event, roles, now],
  );

  if (event === null) {
    return (
      <DrawerFrame title="Event" icon={CONCEPT_ICONS.calendar} onClose={onClose}>
        <p role="status" className="px-4 py-3 text-meta text-muted-foreground">
          This meeting left the days on screen.
        </p>
      </DrawerFrame>
    );
  }
  const kind = eventKindOf({ event, roles });
  const host = event.callLink === null ? null : linkHostOf({ link: event.callLink });
  const color = calendarIdentity({ sourceId: event.sourceId, calendarId: event.calendarId });
  return (
    <DrawerFrame
      title={eventTitleOf({ event, kind })}
      icon={CONCEPT_ICONS.calendar}
      meta={
        <span className="flex min-w-0 items-center gap-2">
          <StatusDot tone="neutral" color={color} size="sm" />
          <span className="min-w-0 truncate">
            {joinFacts({ facts: [whenOf({ event }), sourceLabel, host] })}
          </span>
        </span>
      }
      onClose={onClose}
    >
      <CalendarEventDetail event={event} row={row} roles={roles} needsYou={needsYou} now={now} />
    </DrawerFrame>
  );
};
