import { DrawerFrame } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { NAMES } from '../../../shared/utils/names';
import { currentPlatform } from '../../../shared/platform';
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
          isMacOffered={currentPlatform() === 'darwin' && !hasMacSource}
          onConnected={onClose}
        />
      </div>
    </DrawerFrame>
  );
};
