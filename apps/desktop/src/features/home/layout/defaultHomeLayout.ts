import { DEFAULT_HOME_LAYOUT, HOME_WIDGETS, type HomeWidgetId } from '../grid/homeWidgets';
import type { HomeLayout } from './layoutTypes';

type Params = {
  readonly hasCalendar: boolean;
};

const NEXT_UP_AFTER: HomeWidgetId = 'needsYou';

export const DEFAULT_HOME_ENTRIES: HomeLayout = DEFAULT_HOME_LAYOUT.map((id) => ({
  id,
  size: HOME_WIDGETS[id].defaultSize,
}));

export const WITH_CALENDAR_HOME_ENTRIES: HomeLayout = DEFAULT_HOME_ENTRIES.flatMap((entry) =>
  entry.id === NEXT_UP_AFTER
    ? [entry, { id: 'nextUp' as const, size: HOME_WIDGETS.nextUp.defaultSize }]
    : [entry],
);

export const defaultHomeEntriesOf = ({ hasCalendar }: Params): HomeLayout =>
  hasCalendar ? WITH_CALENDAR_HOME_ENTRIES : DEFAULT_HOME_ENTRIES;
