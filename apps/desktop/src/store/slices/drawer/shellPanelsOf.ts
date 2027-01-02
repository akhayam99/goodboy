import type { AppState } from '../../types';
import { bottomPanelsOf } from './dockBottom/bottomPanelsOf';
import { placedGridOf } from './dockStage/placedGridOf';
import { stagePanelsOf } from './dockStage/stagePanelsOf';
import { layoutOf } from './dockTabs/layoutOf';
import { isDetailInCalendar } from '../../../shared/navigation/isDetailInCalendar';
import { panelsOf } from './panelsOf';
import { selectDetailDrawer } from './selectDetailDrawer';
import type { DrawerFocus, DrawerGrid, OpenDrawer } from './state';
import type { StageAddress } from '../../../shared/navigation/stageAddress';

type Params = {
  readonly state: StageAddress & Pick<AppState, 'drawer' | 'drawerBack'>;
};

export type ShellPanels = {
  readonly detail: OpenDrawer | null;
  readonly tools: DrawerGrid['columns'];
  readonly layout: DrawerGrid['columns'];
  readonly bottom: ReadonlyArray<OpenDrawer>;
  readonly stage: ReadonlyArray<OpenDrawer>;
  readonly focus: DrawerFocus;
};

export const shellPanelsOf = ({ state }: Params): ShellPanels => {
  const grid = placedGridOf({ state });
  const panels = panelsOf({
    top: state.drawer ?? null,
    back: state.drawerBack ?? null,
    grid,
  });
  const shown = { ...grid, columns: panels.tools };
  const detail = state.appStudio === null ? selectDetailDrawer({ state }) : null;
  return {
    detail: detail === null || isDetailInCalendar({ state, detail }) ? null : detail,
    tools: shown.columns,
    layout: layoutOf({
      columns: shown.columns,
      tabs: shown.tabs,
      bottom: shown.bottom?.keys,
      stage: shown.stage?.keys,
    }).columns,
    bottom: bottomPanelsOf({ grid: shown }),
    stage: stagePanelsOf({ grid: shown }),
    focus: panels.focus,
  };
};
