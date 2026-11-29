import { useCallback, useEffect } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import type { CalendarView } from '../../calendarView';
import { parseCalendarSpan } from '../../parseCalendarSpan';
import { CALENDAR_SPAN_KEY } from '../../calendarSpanKey';
import { saveCalendarSpan } from '../../saveCalendarSpan';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type CalendarSpanState = {
  readonly span: CalendarView;
  readonly setSpan: (span: CalendarView) => void;
};

export const useCalendarSpan = ({ workspaceId }: Params): CalendarSpanState => {
  const raw = useAppStore((state) => state.workspaceValues[workspaceId]?.[CALENDAR_SPAN_KEY]);

  useEffect(() => {
    const state = useAppStore.getState();
    state.loadWorkspaceValue({ workspaceId, key: CALENDAR_SPAN_KEY }).catch((error: unknown) => {
      void state.reportError({
        recovery: READ_FAILED,
        title: "Couldn't read the calendar view",
        error,
        severity: 'warning',
        workspaceId,
      });
    });
  }, [workspaceId]);

  const setSpan = useCallback(
    (span: CalendarView) => {
      void saveCalendarSpan({ workspaceId, span });
    },
    [workspaceId],
  );
  return { span: parseCalendarSpan({ raw }), setSpan };
};
