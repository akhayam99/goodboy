import { DrawerFrame, PageTabs, type PageTabOption } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import type { CalendarNotesTab } from '../../../store/slices/drawer/state';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { openDestination } from '../../../shared/navigation/openDestination';
import { NAMES } from '../../../shared/utils/names';
import { useDueReminders } from '../reminders/ReminderNeedsYouCards/useDueReminders';
import { MeetingsDrawerList } from '../../meetings/MeetingsDrawerList';
import { YourListDrawerList } from '../../capture/YourListDrawerList';

type Props = {
  readonly tab: CalendarNotesTab;
  readonly onClose: () => void;
};

export const NotesDrawer = ({ tab, onClose }: Props) => {
  const dueCount = useDueReminders({}).length;
  const tabs: ReadonlyArray<PageTabOption<CalendarNotesTab>> = [
    { value: 'meetings', label: NAMES.meetings },
    {
      value: 'yourList',
      label: NAMES.yourList,
      ...(dueCount > 0 && {
        badge: (
          <span data-notes-count="" className="tabular-nums text-warning">
            {dueCount}
          </span>
        ),
      }),
    },
  ];

  return (
    <DrawerFrame
      title={tab === 'meetings' ? NAMES.meetings : NAMES.yourList}
      icon={CONCEPT_ICONS.calendar}
      page={{
        label: tab === 'meetings' ? `Open ${NAMES.meetings}` : `Open ${NAMES.yourList}`,
        onOpen: () => {
          if (tab === 'meetings') {
            useAppStore.getState().showMeetingList();
            return;
          }
          openDestination({ id: 'yourList' });
        },
      }}
      onClose={onClose}
    >
      <div data-notes-drawer={tab} className="flex min-w-0 flex-col gap-default p-default">
        <PageTabs
          ariaLabel="Meetings and your list"
          value={tab}
          options={tabs}
          onChange={(next) =>
            useAppStore
              .getState()
              .openDrawer({ kind: 'calendar-notes', sessionId: null, payload: { tab: next } })
          }
        />
        {tab === 'meetings' ? <MeetingsDrawerList /> : <YourListDrawerList />}
      </div>
    </DrawerFrame>
  );
};
