import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { NOTHING_CHANGED } from '../../store/slices/notifications/errorRecovery';
import { CALENDAR_SPAN_KEY } from './calendarSpanKey';
import type { CalendarView } from './calendarView';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly span: CalendarView;
};

type FailureParams = Params & {
  readonly error: unknown;
};

const reportSaveFailure = ({ workspaceId, span, error }: FailureParams): void => {
  void useAppStore.getState().reportError({
    title: "Couldn't remember the calendar view",
    error,
    recovery: NOTHING_CHANGED,
    workspaceId,
    coalesceKey: `calendar-span:${workspaceId}`,
    retry: async () => {
      try {
        await useAppStore
          .getState()
          .saveWorkspaceValue({ workspaceId, key: CALENDAR_SPAN_KEY, value: span });
        return true;
      } catch (retryError) {
        reportSaveFailure({ workspaceId, span, error: retryError });
        return false;
      }
    },
  });
};

export const saveCalendarSpan = async ({ workspaceId, span }: Params): Promise<void> => {
  try {
    await useAppStore
      .getState()
      .saveWorkspaceValue({ workspaceId, key: CALENDAR_SPAN_KEY, value: span });
  } catch (error) {
    reportSaveFailure({ workspaceId, span, error });
  }
};
