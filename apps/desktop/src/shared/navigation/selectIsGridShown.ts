import { paneIsGridOf } from '@goodboy/ui/pane-grid';
import type { StageAddress } from './stageAddress';
import { selectStageViewIds } from './selectStageViewIds';
import { selectStageViewTree } from './selectStageViewTree';

type Params = {
  readonly state: StageAddress;
};

export const selectIsGridShown = ({ state }: Params): boolean =>
  selectStageViewIds({ state }).length > 0 &&
  paneIsGridOf({ tree: selectStageViewTree({ state }) });
