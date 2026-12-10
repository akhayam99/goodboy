import { useAppStore } from '../../store';
import { openDestination } from '../../shared/navigation/openDestination';
import { focusWindow, MAIN_WINDOW_LABEL } from '../workspace/window';

type Params = {
  readonly eventId: string;
};

export const openCalendarEvent = async ({ eventId }: Params): Promise<void> => {
  await focusWindow(MAIN_WINDOW_LABEL);
  openDestination({ id: 'calendar' });
  useAppStore
    .getState()
    .openDrawer({ kind: 'calendar-event', sessionId: null, payload: { eventId } });
};
