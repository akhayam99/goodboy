import type { ReactNode } from 'react';
import type { CalendarDrawerKind, DrawerRequest } from '../../store/slices/drawer/state';
import { drawerKey } from '../../store/slices/drawer/drawerKey';
import { CalendarAddDrawer } from '../../features/calendar/components/CalendarAddDrawer';
import { CalendarEventDrawer } from '../../features/calendar/components/CalendarEventDrawer';
import { CalendarMoreDrawer } from '../../features/calendar/components/CalendarMoreDrawer';
import { NotesDrawer } from '../../features/calendar/components/NotesDrawer';
import { MeetingDrawer } from '../../features/meetings/components/MeetingDrawer';

type CalendarDrawer = Extract<DrawerRequest, { readonly kind: CalendarDrawerKind }>;

type RenderParams = {
  readonly drawer: CalendarDrawer;
  readonly closeDrawer: () => void;
  readonly openDrawer: (request: DrawerRequest) => void;
};

export const renderCalendarDrawer = ({
  drawer,
  closeDrawer,
  openDrawer,
}: RenderParams): ReactNode => {
  switch (drawer.kind) {
    case 'calendar-event':
      return (
        <CalendarEventDrawer
          key={drawerKey(drawer)}
          eventId={drawer.payload.eventId}
          onClose={closeDrawer}
        />
      );
    case 'calendar-more':
      return (
        <CalendarMoreDrawer
          key={drawerKey(drawer)}
          keys={drawer.payload.keys}
          onPick={(eventId) =>
            openDrawer({ kind: 'calendar-event', sessionId: null, payload: { eventId } })
          }
          onClose={closeDrawer}
        />
      );
    case 'calendar-add':
      return <CalendarAddDrawer key={drawerKey(drawer)} onClose={closeDrawer} />;
    case 'calendar-notes':
      return <NotesDrawer key={drawerKey(drawer)} tab={drawer.payload.tab} onClose={closeDrawer} />;
    case 'calendar-meeting':
      return (
        <MeetingDrawer
          key={drawerKey(drawer)}
          meetingId={drawer.payload.meetingId}
          tab={drawer.payload.tab}
          fromEventId={drawer.payload.fromEventId}
          onClose={closeDrawer}
        />
      );
    default: {
      const exhaustive: never = drawer;
      throw new Error(`unknown calendar drawer kind: ${String(exhaustive)}`);
    }
  }
};
