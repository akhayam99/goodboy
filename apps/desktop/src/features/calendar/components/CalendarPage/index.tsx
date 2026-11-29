import { useCallback, useMemo, useState } from 'react';
import { Chip, DrawerColumn, PaneShell, SegmentedTabs } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { useNow } from '../../../../shared/hooks/useNow';
import { useNowSessions } from '../../../../shared/hooks/useNowSessions';
import { useStudioDrawer } from '../../../../shared/hooks/useStudioDrawer';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../../shared/utils/names';
import { calendarFactsOf } from '../../calendarFactsOf';
import { calendarRowsOf } from '../../calendarRowsOf';
import type { CalendarView, SelectEventParams } from '../../calendarView';
import { useCalendarLoad } from '../../hooks/useCalendarLoad';
import { CalendarEventDetail } from '../CalendarEventDetail';
import { CalendarSources } from '../../connect/CalendarSources';
import { CalendarBody } from './CalendarBody';
import { CalendarReminders } from './CalendarReminders';
import { CalendarSourcesButton } from './CalendarSourcesButton';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const VIEWS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Week' },
] as const;

const EXPERIMENTAL_TIP = 'Calendar is new. Tell us what breaks.';
const PANEL_LABEL = 'Event';
const RESIZE_LABEL = 'Resize the event panel';
const CLOCK_MS = 30_000;

export const CalendarPage = ({ workspaceId }: Props) => {
  const now = useNow(CLOCK_MS);
  const { isReady, reload } = useCalendarLoad({ workspaceId, now });
  const [view, setView] = useState<CalendarView>('today');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isManaging, setIsManaging] = useState(false);
  const sourceCount = useAppStore((state) => state.calendarSources.length);
  const openManaging = useCallback(() => setIsManaging(true), []);
  const closeManaging = useCallback(() => setIsManaging(false), []);
  const toggleManaging = useCallback(() => setIsManaging((wasManaging) => !wasManaging), []);
  const roles = useAppStore((state) => state.calendarRoles);
  const events = useAppStore((state) => state.calendarDay?.events ?? EMPTY_ARRAY);
  const { needsYou, attention } = useNowSessions({});
  const rows = useMemo(() => calendarRowsOf({ events, roles, now }), [events, roles, now]);
  const selectedRow = rows.find((row) => row.id === selectedId) ?? null;
  const selectedEvent = events.find((event) => event.id === selectedId) ?? null;
  const closeDetail = useCallback(() => setSelectedId(null), []);
  const toggle = useCallback(
    ({ id }: SelectEventParams) => setSelectedId((current) => (current === id ? null : id)),
    [],
  );
  const detail =
    selectedEvent === null ? null : (
      <CalendarEventDetail
        event={selectedEvent}
        row={selectedRow}
        roles={roles}
        needsYou={needsYou}
        now={now}
        onClose={closeDetail}
      />
    );
  const isHosted = useStudioDrawer({
    node: detail,
    ariaLabel: PANEL_LABEL,
    resizeLabel: RESIZE_LABEL,
    onClose: closeDetail,
    ...(selectedId !== null && { drawerKey: selectedId }),
  });

  const page = (
    <PaneShell
      page="calendar"
      scroll="body"
      title={NAMES.calendar}
      badge={<Chip tone="neutral" kind="state" label="Experimental" title={EXPERIMENTAL_TIP} />}
      meta={calendarFactsOf({ rows, now })}
      toolbar={
        <div className="flex min-w-0 items-center gap-3">
          <SegmentedTabs
            size="xs"
            ariaLabel="Today or week"
            options={VIEWS}
            value={view}
            onChange={setView}
          />
          {isReady && sourceCount > 0 ? (
            <CalendarSourcesButton isOpen={isManaging} onToggle={toggleManaging} />
          ) : null}
        </div>
      }
    >
      <div data-calendar-page="" className="flex min-w-0 flex-col gap-8">
        {isManaging && sourceCount > 0 ? <CalendarSources onClose={closeManaging} /> : null}
        <CalendarBody
          view={view}
          isReady={isReady}
          onRetry={reload}
          onConnected={openManaging}
          onChooseCalendars={openManaging}
          rows={rows}
          events={events}
          roles={roles}
          now={now}
          needsYouCount={attention.count}
          selectedId={selectedId}
          onSelect={toggle}
        />
        <CalendarReminders workspaceId={workspaceId} now={now} />
      </div>
    </PaneShell>
  );

  if (isHosted) {
    return <StudioDetail>{page}</StudioDetail>;
  }
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1">
      <DrawerColumn
        className="h-full"
        main={<StudioDetail>{page}</StudioDetail>}
        drawer={detail}
        ariaLabel={PANEL_LABEL}
        resizeLabel={RESIZE_LABEL}
      />
    </div>
  );
};
