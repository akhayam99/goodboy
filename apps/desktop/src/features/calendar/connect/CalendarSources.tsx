import { Button } from '@goodboy/ui';
import { currentPlatform } from '../../../shared/platform';
import { useAppStore } from '../../../store';
import { CalendarConnectActions } from './CalendarConnectActions';
import { ConnectSection } from './ConnectSection';
import { ConnectedCalendarSource } from './ConnectedCalendarSource';

type Props = {
  readonly onClose: () => void;
};

export const CalendarSources = ({ onClose }: Props) => {
  const sources = useAppStore((state) => state.calendarSources);
  const hasMacSource = sources.some((source) => source.kind === 'eventkit');
  return (
    <ConnectSection
      label="Calendars"
      action={
        <Button size="sm" variant="secondary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div data-calendar-sources="" className="flex min-w-0 flex-col gap-8">
        {sources.map((source) => (
          <ConnectedCalendarSource key={source.id} source={source} />
        ))}
        <CalendarConnectActions isMacOffered={currentPlatform() === 'darwin' && !hasMacSource} />
      </div>
    </ConnectSection>
  );
};
