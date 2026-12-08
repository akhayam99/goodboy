import { Button, ICON_SIZE, PopoverPin } from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';
import { useAppStore } from '../../../store';
import { ConnectedCalendarSource } from './ConnectedCalendarSource';

type Props = {
  readonly onAdd: () => void;
};

export const CalendarSources = ({ onAdd }: Props) => {
  const sources = useAppStore((state) => state.calendarSources);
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
        <div className="flex">
          <Button variant="quiet" onClick={onAdd}>
            <Plus size={ICON_SIZE.control} aria-hidden />
            Add a calendar
          </Button>
        </div>
      </div>
    </>
  );
};
