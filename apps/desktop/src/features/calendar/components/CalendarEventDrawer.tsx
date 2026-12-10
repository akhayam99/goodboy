import { useMemo } from 'react';
import { DrawerFrame, StatusDot } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { useNow } from '../../../shared/hooks/useNow';
import { useNowSessions } from '../../../shared/hooks/useNowSessions';
import { formatDuration } from '../../../shared/utils/time/formatDuration';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { calendarIdentity } from '../../session/timeline/calendarIdentity';
import { calendarRowsOf } from '../calendarRowsOf';
import { eventKindOf } from '../eventKindOf';
import { eventTitleOf } from '../eventTitleOf';
import { sourceNameOf } from '../connect/sourceNameOf';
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
    : [
        `${formatClock({ at: event.start })} to ${formatClock({ at: event.end })}`,
        formatDuration({ durationMs: event.end - event.start }),
      ]
        .filter((part) => part !== null)
        .join(' · ');

export const CalendarEventDrawer = ({ eventId, onClose }: Props) => {
  const now = useNow(CLOCK_MS);
  const roles = useAppStore((state) => state.calendarRoles);
  const event = useAppStore(
    (state) =>
      state.calendarDay?.events.find((entry) => entry.id === eventId) ??
      state.calendarDay?.cancelled.find((entry) => entry.id === eventId) ??
      null,
  );
  const source = useAppStore((state) =>
    event === null
      ? null
      : (state.calendarSources.find((entry) => entry.id === event.sourceId) ?? null),
  );
  const sourceName = source === null ? null : sourceNameOf({ source });
  const { needsYou } = useNowSessions({});
  const row = useMemo(
    () => (event === null ? null : (calendarRowsOf({ events: [event], roles, now })[0] ?? null)),
    [event, roles, now],
  );

  if (event === null) {
    return (
      <DrawerFrame title="Event" icon={CONCEPT_ICONS.calendar} onClose={onClose}>
        <p role="status" className="p-default text-meta text-muted-foreground">
          This event isn&apos;t on screen any more.
        </p>
      </DrawerFrame>
    );
  }
  const kind = eventKindOf({ event, roles });
  const color = calendarIdentity({ sourceId: event.sourceId, calendarId: event.calendarId });
  return (
    <DrawerFrame
      title={eventTitleOf({ event, kind })}
      icon={CONCEPT_ICONS.calendar}
      titleContent={
        <span className="flex min-w-0 items-center gap-tight text-body text-muted-foreground">
          <StatusDot tone="neutral" color={color} size="sm" />
          <span className="min-w-0 truncate">{sourceName ?? 'Calendar'}</span>
        </span>
      }
      onClose={onClose}
    >
      <CalendarEventDetail
        event={event}
        heading={eventTitleOf({ event, kind })}
        when={whenOf({ event })}
        row={row}
        roles={roles}
        needsYou={needsYou}
        now={now}
      />
    </DrawerFrame>
  );
};
