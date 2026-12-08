import type { AppState } from '../../../types';
import type { OpenDrawer } from '../state';
import { isCalendarDrawer } from './isCalendarDrawer';

type Params = {
  readonly state: Pick<AppState, 'drawer' | 'drawerBack'>;
};

export const calendarEntryOf = ({ state }: Params): OpenDrawer | null => {
  for (const entry of [state.drawer, state.drawerBack]) {
    if (entry !== null && isCalendarDrawer({ entry })) {
      return entry;
    }
  }
  return null;
};
