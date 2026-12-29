import { DrawerFrame } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { NAMES } from '../../../shared/utils/names';
import { isOffered } from '../../../shared/platform/isOffered';
import { CalendarConnectActions } from '../connect/CalendarConnectActions';

type Props = {
  readonly onClose: () => void;
};

export const CalendarAddDrawer = ({ onClose }: Props) => {
  const hasMacSource = useAppStore((state) =>
    state.calendarSources.some((source) => source.kind === 'eventkit'),
  );
  return (
    <DrawerFrame title={NAMES.addALink} icon={CONCEPT_ICONS.calendar} onClose={onClose}>
      <div className="flex min-w-0 flex-col p-default">
        <CalendarConnectActions
          isMacOffered={isOffered({ thing: 'systemCalendar' }) && !hasMacSource}
          onConnected={onClose}
        />
      </div>
    </DrawerFrame>
  );
};
