import { EmptyLine, WeekGrid, type WeekGridMoreParams } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { useJoinEvent } from '../../hooks/useJoinEvent';
import { EventMarks } from '../../../meetings/EventMarks';
import type { CalendarViewModel } from '../../calendarViewOf';
import type { CalendarView, SelectEventParams } from '../../calendarView';

type Props = {
  readonly model: CalendarViewModel;
  readonly span: CalendarView;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly selectedId: string | null;
  readonly onSelect: (params: SelectEventParams) => void;
  readonly onMore: (params: WeekGridMoreParams) => void;
};

export const CalendarGrid = ({ model, span, events, selectedId, onSelect, onMore }: Props) => {
  const onJoin = useJoinEvent({ events });
  if (span === 'week' && model.isEmpty) {
    return <EmptyLine>Nothing this week</EmptyLine>;
  }
  const only = model.days[0];
  const isDayEmpty =
    span === 'day' &&
    only !== undefined &&
    only.blocks.length === 0 &&
    (only.allDay?.length ?? 0) === 0;
  if (isDayEmpty) {
    return <EmptyLine>{only.isToday ? 'Nothing today' : 'Nothing on this day'}</EmptyLine>;
  }
  return (
    <EventMarks events={events}>
      {({ renderMarks }) => (
        <WeekGrid
          ariaLabel={span === 'day' ? 'Day' : 'Week'}
          days={model.days}
          fromMinute={model.window.fromMinute}
          toMinute={model.window.toMinute}
          width={model.gridWidth}
          weekendShare={model.fit.weekendShare}
          lanesMax={model.fit.lanesMax}
          nowMinute={model.window.nowMinute}
          nowLabel={model.window.nowLabel}
          scrollToMinute={model.window.scrollToMinute}
          scrollKey={model.scrollKey}
          selectedKey={selectedId}
          onSelect={({ key, anchor }) => onSelect({ id: key, anchor })}
          onMore={onMore}
          onJoin={onJoin}
          renderMarks={renderMarks}
        />
      )}
    </EventMarks>
  );
};
