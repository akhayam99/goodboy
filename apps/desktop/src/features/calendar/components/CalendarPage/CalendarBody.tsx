import type { CalendarEvent, CalendarRoleEntry } from '@goodboy/types';
import { EmptyLine } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { CalendarRow } from '../../calendarRowsOf';
import type { CalendarView, SelectEventParams } from '../../calendarView';
import { dayStartOf } from '../../dayStartOf';
import { weekRangeOf } from '../../weekRangeOf';
import { CalendarConnect } from '../../connect/CalendarConnect';
import { CalendarHiddenNotice } from './CalendarHiddenNotice';
import { CalendarProblem } from './CalendarProblem';
import { CalendarToday } from './CalendarToday';
import { CalendarWeek } from './CalendarWeek';
import { FailedSourcesNotice } from './FailedSourcesNotice';

type Props = {
  readonly view: CalendarView;
  readonly isReady: boolean;
  readonly onRetry: () => Promise<void>;
  readonly onConnected: () => void;
  readonly onChooseCalendars: () => void;
  readonly rows: ReadonlyArray<CalendarRow>;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
  readonly now: number;
  readonly needsYouCount: number;
  readonly selectedId: string | null;
  readonly onSelect: (params: SelectEventParams) => void;
};

export const CalendarBody = ({
  view,
  isReady,
  onRetry,
  onConnected,
  onChooseCalendars,
  rows,
  events,
  roles,
  now,
  needsYouCount,
  selectedId,
  onSelect,
}: Props) => {
  const sourceCount = useAppStore((state) => state.calendarSources.length);
  const sourcesError = useAppStore((state) => state.calendarSourcesError);
  const eventsError = useAppStore((state) => state.calendarEventsError);
  const loadedFrom = useAppStore((state) => state.calendarDay?.range.from ?? null);
  const hiddenCount = useAppStore((state) => state.calendarDay?.hiddenCount ?? 0);
  if (!isReady) {
    return null;
  }
  if (sourcesError !== null && sourceCount === 0) {
    return (
      <CalendarProblem
        title="Goodboy can't read your calendar connections"
        body={sourcesError}
        onRetry={onRetry}
      />
    );
  }
  if (sourceCount === 0) {
    return <CalendarConnect onConnected={onConnected} />;
  }
  const weekFrom = weekRangeOf({ now: dayStartOf({ at: now }) }).from;
  const isLoaded = loadedFrom === weekFrom;
  const isReading = !isLoaded && eventsError === null;
  const isHidden = isLoaded && events.length === 0 && hiddenCount > 0;
  return (
    <section
      aria-label={view === 'today' ? 'Today' : 'Week'}
      className="flex min-w-0 flex-col gap-3"
    >
      <FailedSourcesNotice onRetry={onRetry} />
      {eventsError !== null ? (
        <CalendarProblem
          title="Goodboy can't read your meetings"
          body={eventsError}
          onRetry={onRetry}
        />
      ) : null}
      {isHidden ? <CalendarHiddenNotice count={hiddenCount} onChoose={onChooseCalendars} /> : null}
      {isReading ? <EmptyLine>Reading your calendar</EmptyLine> : null}
      {isLoaded && view === 'today' ? (
        <CalendarToday
          rows={rows}
          needsYouCount={needsYouCount}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ) : null}
      {isLoaded && view === 'week' ? (
        <CalendarWeek
          events={events}
          roles={roles}
          now={now}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ) : null}
    </section>
  );
};
