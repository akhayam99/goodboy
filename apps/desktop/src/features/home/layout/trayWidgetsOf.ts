import { ALL_HOME_WIDGETS, type HomeWidgetId } from '../grid/homeWidgets';
import type { HomeLayout } from './layoutTypes';

type Params = {
  readonly entries: HomeLayout;
  readonly hasCalendar: boolean;
};

export const trayWidgetsOf = ({ entries, hasCalendar }: Params): ReadonlyArray<HomeWidgetId> =>
  ALL_HOME_WIDGETS.filter(
    (id) => (id !== 'nextUp' || hasCalendar) && !entries.some((entry) => entry.id === id),
  );
