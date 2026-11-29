import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { NOTHING_CHANGED } from '../../store/slices/notifications/errorRecovery';
import { CALENDAR_SPAN_KEY } from './calendarSpanKey';
import type { CalendarView } from './calendarView';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly span: CalendarView;
};

export const saveCalendarSpan = async ({ workspaceId, span }: Params): Promise<void> => {
  const state = useAppStore.getState();
  try {
    await state.saveWorkspaceValue({ workspaceId, key: CALENDAR_SPAN_KEY, value: span });
  } catch (error) {
    void state.reportError({
      title: "Couldn't remember the calendar view",
      error,
      recovery: NOTHING_CHANGED,
      workspaceId,
      retry: async () => {
        await saveCalendarSpan({ workspaceId, span });
        return true;
      },
    });
  }
};
