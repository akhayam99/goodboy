import type { OpenDrawer } from '../../store/slices/drawer/state';
import { isCalendarDrawer } from '../../store/slices/drawer/calendar/isCalendarDrawer';
import type { StageAddress } from './stageAddress';
import { selectStageViewIds } from './selectStageViewIds';

type Params = {
  readonly state: StageAddress;
  readonly detail: OpenDrawer;
};

export const isDetailInCalendar = ({ state, detail }: Params): boolean =>
  isCalendarDrawer({ entry: detail }) &&
  (state.appStudio !== null || selectStageViewIds({ state }).includes('@calendar'));
