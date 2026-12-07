import { PopoverPin } from '@goodboy/ui';
import { currentPlatform } from '../../../shared/platform';
import { useAppStore } from '../../../store';
import { CalendarConnectActions } from './CalendarConnectActions';
import { ConnectedCalendarSource } from './ConnectedCalendarSource';

export const CalendarSources = () => {
  const sources = useAppStore((state) => state.calendarSources);
  const hasMacSource = sources.some((source) => source.kind === 'eventkit');
  return (
    <>
      <PopoverPin edge="start">
        <div className="flex h-10 shrink-0 items-center px-3">
          <span className="text-meta text-foreground">Calendars</span>
        </div>
      </PopoverPin>
      <div data-calendar-sources="" className="flex min-w-0 flex-col gap-6 px-3 pb-3">
        {sources.map((source) => (
          <ConnectedCalendarSource key={source.id} source={source} />
        ))}
        <CalendarConnectActions isMacOffered={currentPlatform() === 'darwin' && !hasMacSource} />
      </div>
    </>
  );
};
