import { EmptyLine, WeekGrid } from '@goodboy/ui';
import type { CalendarEvent, ReminderEntry } from '@goodboy/types';
import { ObjectMenuDelegate } from '../../../actions/ObjectMenuDelegate';
import type { ObjectTarget } from '../../../actions/types';
import { useJoinEvent } from '../../hooks/useJoinEvent';
import { openCalendarLine } from '../../openCalendarLine';
import { moreRowsOf } from '../../moreRowsOf';
import { CalendarMorePopover } from '../CalendarMorePopover';
import { EventMarks } from '../../../meetings/EventMarks';
import type { CalendarViewModel } from '../../calendarViewOf';
import type { CalendarView, SelectEventParams } from '../../calendarView';

type Props = {
  readonly model: CalendarViewModel;
  readonly span: CalendarView;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly notes: ReadonlyArray<ReminderEntry>;
  readonly selectedId: string | null;
  readonly onSelect: (params: SelectEventParams) => void;
};

type KeyParams = {
  readonly key: string;
};

export const CalendarGrid = ({ model, span, events, notes, selectedId, onSelect }: Props) => {
  const onJoin = useJoinEvent({ events });
  const targetOf = ({ key }: KeyParams): ObjectTarget | null => {
    const event = events.find((candidate) => candidate.id === key);
    if (event === undefined) {
      return null;
    }
    return {
      kind: 'item',
      facts: { name: event.title, openLabel: 'Open event', onOpen: () => onSelect({ id: key }) },
    };
  };
  const lineTargetOf = ({ key }: KeyParams): ObjectTarget | null => {
    const entry = notes.find((candidate) => candidate.id === key);
    return entry === undefined
      ? null
      : { kind: 'captureLine', workspaceId: entry.workspaceId, entryId: entry.id };
  };
  const only = model.days[0];
  const isDayEmpty =
    span === 'day' &&
    only !== undefined &&
    only.blocks.length === 0 &&
    (only.allDay?.length ?? 0) === 0 &&
    (only.lines?.length ?? 0) === 0;
  if (isDayEmpty) {
    return <EmptyLine>Nothing planned</EmptyLine>;
  }
  return (
    <EventMarks events={events}>
      {({ renderMarks }) => (
        <ObjectMenuDelegate keyAttribute="data-week-block" anchorPrefix="event" targetOf={targetOf}>
          <ObjectMenuDelegate
            keyAttribute="data-week-all-day"
            anchorPrefix="event"
            targetOf={targetOf}
          >
            <ObjectMenuDelegate
              keyAttribute="data-week-line"
              anchorPrefix="note"
              targetOf={lineTargetOf}
            >
              <WeekGrid
                ariaLabel={span === 'day' ? 'Day' : 'Week'}
                days={model.days}
                fromMinute={model.window.fromMinute}
                toMinute={model.window.toMinute}
                width={model.gridWidth}
                lanesMax={model.fit.lanesMax}
                overlap={model.fit.overlap}
                nowMinute={model.window.nowMinute}
                nowLabel={model.window.nowLabel}
                scrollToMinute={model.window.scrollToMinute}
                scrollKey={model.scrollKey}
                selectedKey={selectedId}
                onSelect={({ key }) => onSelect({ id: key })}
                renderMore={({ dayKey, keys, close }) => (
                  <CalendarMorePopover
                    list={moreRowsOf({ day: model.days.find((day) => day.key === dayKey), keys })}
                    onPick={(key) => {
                      close();
                      onSelect({ id: key });
                    }}
                  />
                )}
                onJoin={onJoin}
                onSelectLine={openCalendarLine}
                renderMarks={renderMarks}
              />
            </ObjectMenuDelegate>
          </ObjectMenuDelegate>
        </ObjectMenuDelegate>
      )}
    </EventMarks>
  );
};
