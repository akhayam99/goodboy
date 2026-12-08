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
        <div className="flex h-10 shrink-0 items-center justify-between gap-tight px-3">
          <span className="text-meta text-foreground">Calendars</span>
          <Button size="sm" variant="quiet" onClick={onAdd}>
            <Plus size={ICON_SIZE.control} aria-hidden />
            Add a link
          </Button>
        </div>
      </PopoverPin>
      <div data-calendar-sources="" className="flex min-w-0 flex-col gap-section px-3 pb-default">
        {sources.map((source) => (
          <ConnectedCalendarSource key={source.id} source={source} />
        ))}
      </div>
    </>
  );
};
