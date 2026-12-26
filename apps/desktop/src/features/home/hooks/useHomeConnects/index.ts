import { useEffect, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { INBOX_PROVIDERS } from '../../../inbox/types';
import type { HomeWidgetId } from '../../grid/homeWidgets';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export type HomeConnects = Readonly<{
  heldIds: ReadonlyArray<HomeWidgetId>;
  isCalendarMissing: boolean;
  isTrackerMissing: boolean;
}>;

export const useHomeConnects = ({ workspaceId }: Params): HomeConnects => {
  const [isCalendarRead, setIsCalendarRead] = useState(false);
  const hasCalendar = useAppStore((state) => state.calendarSources.length > 0);
  const hasCalendarError = useAppStore((state) => state.calendarSourcesError !== null);
  const loadCalendarSources = useAppStore((state) => state.loadCalendarSources);
  const bindings = useAppStore((state) => state.workspaceIntegrations[workspaceId] ?? EMPTY_ARRAY);

  useEffect(() => {
    let isLive = true;
    void loadCalendarSources().then(() => {
      if (isLive) {
        setIsCalendarRead(true);
      }
    });
    return () => {
      isLive = false;
    };
  }, [loadCalendarSources]);

  const isCalendarOut = !hasCalendar && !hasCalendarError;
  const isTrackerMissing = !bindings.some((binding) =>
    INBOX_PROVIDERS.some((provider) => provider === binding.provider),
  );
  const heldIds: ReadonlyArray<HomeWidgetId> = [
    ...(isCalendarOut ? (['nextUp'] as const) : []),
    ...(isTrackerMissing ? (['tasksInbox'] as const) : []),
  ];
  return { heldIds, isCalendarMissing: isCalendarOut && isCalendarRead, isTrackerMissing };
};
