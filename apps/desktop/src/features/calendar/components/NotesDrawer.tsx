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
      title={NAMES.notes}
      icon={CONCEPT_ICONS.calendar}
      meta="Your meetings and your own list"
      page={{
        label: tab === 'meetings' ? 'Open the meetings page' : 'Open the Your list page',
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
      <div data-notes-drawer={tab} className="flex min-w-0 flex-col gap-4 px-4 py-3">
        <PageTabs
          ariaLabel="Notes"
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
