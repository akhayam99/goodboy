import { paneIsGridOf } from '@goodboy/ui/pane-grid';
import type { AppState } from '../../store/types';
import { selectStageSessionIds } from './selectStageSessionIds';
import { selectStageViewTree } from './selectStageViewTree';

type Params = {
  readonly state: Pick<
    AppState,
    'shellStage' | 'currentWorkspaceId' | 'currentSessionId' | 'drawerGrid' | 'appStudio'
  >;
};

export const selectIsGridShown = ({ state }: Params): boolean =>
  selectStageSessionIds({ state }).length > 0 &&
  paneIsGridOf({ tree: selectStageViewTree({ state }) });
