import { DrawerFrame } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { NAMES } from '../../../shared/utils/names';
import { MeetingsDrawerList } from '../../meetings/MeetingsDrawerList';

type Props = {
  readonly onClose: () => void;
};

export const CalendarMeetingsDrawer = ({ onClose }: Props) => (
  <DrawerFrame
    title={NAMES.meetings}
    icon={CONCEPT_ICONS.calendar}
    page={{
      label: `Open ${NAMES.meetings}`,
      onOpen: () => useAppStore.getState().showMeetingList(),
    }}
    onClose={onClose}
  >
    <div data-calendar-meetings="" className="flex min-w-0 flex-col p-default">
      <MeetingsDrawerList />
    </div>
  </DrawerFrame>
);
