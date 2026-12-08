import { EmptyLine, type WeekGridMoreParams } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { CalendarView, SelectEventParams } from '../../calendarView';
import type { CalendarViewModel } from '../../calendarViewOf';
import type { NowNextLine } from '../../nowNextOf';
import { calendarRangeOf } from '../../calendarRangeOf';
import { CalendarConnect } from '../../connect/CalendarConnect';
import { CalendarGrid } from './CalendarGrid';
import { CalendarHiddenNotice } from './CalendarHiddenNotice';
import { CalendarProblem } from './CalendarProblem';
import { FailedSourcesNotice } from './FailedSourcesNotice';
import { NowNext } from './NowNext';

type Props = {
  readonly span: CalendarView;
  readonly isReady: boolean;
  readonly onRetry: () => Promise<void>;
  readonly onConnected: () => void;
  readonly onChooseCalendars: () => void;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly shown: number;
  readonly model: CalendarViewModel;
  readonly nowNext: NowNextLine | null;
  readonly selectedId: string | null;
  readonly onSelect: (params: SelectEventParams) => void;
  readonly onMore: (params: WeekGridMoreParams) => void;
};

export const CalendarBody = ({
  span,
  isReady,
  onRetry,
  onConnected,
  onChooseCalendars,
  events,
  shown,
  model,
  nowNext,
  selectedId,
  onSelect,
  onMore,
}: Props) => {
  const sourceCount = useAppStore((state) => state.calendarSources.length);
  const sourcesError = useAppStore((state) => state.calendarSourcesError);
  const eventsError = useAppStore((state) => state.calendarEventsError);
  const loadedRange = useAppStore((state) => state.calendarDay?.range ?? null);
  const hiddenCount = useAppStore((state) => state.calendarDay?.hiddenCount ?? 0);
  if (!isReady) {
    return null;
  }
  if (sourcesError !== null && sourceCount === 0) {
    return (
      <CalendarProblem
        title="Couldn't load your calendar connections"
        body={sourcesError}
        onRetry={onRetry}
      />
    );
  }
  if (sourceCount === 0) {
    return <CalendarConnect onConnected={onConnected} />;
  }
  const wanted = calendarRangeOf({ from: shown, days: model.fit.days });
  const isLoaded =
    loadedRange !== null && loadedRange.from === wanted.from && loadedRange.to >= wanted.to;
  const isReading = !isLoaded && eventsError === null;
  const isHidden = isLoaded && events.length === 0 && hiddenCount > 0;
  return (
    <section
      aria-label={span === 'day' ? 'Day' : 'Week'}
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-3"
    >
      <FailedSourcesNotice onRetry={onRetry} />
      {eventsError !== null ? (
        <CalendarProblem title="Couldn't load your meetings" body={eventsError} onRetry={onRetry} />
      ) : null}
      {isHidden ? <CalendarHiddenNotice count={hiddenCount} onChoose={onChooseCalendars} /> : null}
      {isReading ? <EmptyLine>Reading your calendar</EmptyLine> : null}
      {isLoaded && nowNext !== null ? <NowNext line={nowNext} events={events} /> : null}
      {isLoaded ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <CalendarGrid
            model={model}
            span={span}
            events={events}
            selectedId={selectedId}
            onSelect={onSelect}
            onMore={onMore}
          />
        </div>
      ) : null}
    </section>
  );
};
