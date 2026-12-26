import { Suspense, type ReactNode } from 'react';
import { DrawerFrame, SkeletonRows } from '@goodboy/ui';
import type { CalendarDrawerKind, DrawerRequest } from '../../store/slices/drawer/state';
import { drawerKey } from '../../store/slices/drawer/drawerKey';
import { lazyNamed } from '../../shared/lib/lazyNamed';
import { CONCEPT_ICONS } from '../../shared/components/conceptIcons';

const CalendarAddDrawer = lazyNamed({
  load: () => import('../../features/calendar/components/CalendarAddDrawer'),
  pick: ({ CalendarAddDrawer }) => CalendarAddDrawer,
});
const CalendarEventDrawer = lazyNamed({
  load: () => import('../../features/calendar/components/CalendarEventDrawer'),
  pick: ({ CalendarEventDrawer }) => CalendarEventDrawer,
});
const CalendarMeetingsDrawer = lazyNamed({
  load: () => import('../../features/calendar/components/CalendarMeetingsDrawer'),
  pick: ({ CalendarMeetingsDrawer }) => CalendarMeetingsDrawer,
});
const MeetingDrawer = lazyNamed({
  load: () => import('../../features/meetings/components/MeetingDrawer'),
  pick: ({ MeetingDrawer }) => MeetingDrawer,
});
const CalendarMeetingAttach = lazyNamed({
  load: () => import('./CalendarMeetingAttach'),
  pick: ({ CalendarMeetingAttach }) => CalendarMeetingAttach,
});

type SuspendParams = {
  readonly closeDrawer: () => void;
  readonly node: ReactNode;
};

const suspended = ({ closeDrawer, node }: SuspendParams): ReactNode => (
  <Suspense
    fallback={
      <DrawerFrame title="Calendar" icon={CONCEPT_ICONS.calendar} onClose={closeDrawer}>
        <SkeletonRows label="Opening the calendar" />
      </DrawerFrame>
    }
  >
    {node}
  </Suspense>
);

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
      return suspended({
        closeDrawer,
        node: (
          <CalendarEventDrawer
            key={drawerKey(drawer)}
            eventId={drawer.payload.eventId}
            onClose={closeDrawer}
          />
        ),
      });
    case 'calendar-add':
      return suspended({
        closeDrawer,
        node: <CalendarAddDrawer key={drawerKey(drawer)} onClose={closeDrawer} />,
      });
    case 'calendar-meetings':
      return suspended({
        closeDrawer,
        node: <CalendarMeetingsDrawer key={drawerKey(drawer)} onClose={closeDrawer} />,
      });
    case 'calendar-meeting':
      return suspended({
        closeDrawer,
        node: (
          <MeetingDrawer
            key={drawerKey(drawer)}
            meetingId={drawer.payload.meetingId}
            fromEventId={drawer.payload.fromEventId}
            notice={
              <Suspense fallback={null}>
                <CalendarMeetingAttach meetingId={drawer.payload.meetingId} />
              </Suspense>
            }
            onClose={closeDrawer}
          />
        ),
      });
    default: {
      const exhaustive: never = drawer;
      throw new Error(`unknown calendar drawer kind: ${String(exhaustive)}`);
    }
  }
};
