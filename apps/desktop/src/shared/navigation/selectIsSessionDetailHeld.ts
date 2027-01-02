import type { AppState } from '../../store/types';
import { selectDetailDrawer } from '../../store/slices/drawer/selectDetailDrawer';
import { isDetailInCalendar } from './isDetailInCalendar';

type Params = {
  readonly state: AppState;
};

export const selectIsSessionDetailHeld = ({ state }: Params): boolean => {
  const detail = selectDetailDrawer({ state });
  return detail !== null && !isDetailInCalendar({ state, detail });
};
