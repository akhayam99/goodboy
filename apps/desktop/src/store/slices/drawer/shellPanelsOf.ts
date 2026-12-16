import type { AppState } from '../../types';
import { bottomPanelsOf } from './dockBottom/bottomPanelsOf';
import { stagePanelsOf } from './dockStage/stagePanelsOf';
import { layoutOf } from './dockTabs/layoutOf';
import { panelsOf } from './panelsOf';
import { selectDetailDrawer } from './selectDetailDrawer';
import { EMPTY_DRAWER_GRID, type DrawerFocus, type DrawerGrid, type OpenDrawer } from './state';

type Params = {
  readonly state: Pick<
    AppState,
    'drawer' | 'drawerBack' | 'drawerGrid' | 'currentSessionId' | 'appStudio'
  >;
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
  const panels = panelsOf({
    top: state.drawer ?? null,
    back: state.drawerBack ?? null,
    grid: state.drawerGrid ?? EMPTY_DRAWER_GRID,
  });
  const shown = { ...(state.drawerGrid ?? EMPTY_DRAWER_GRID), columns: panels.tools };
  return {
    detail: state.appStudio === null ? selectDetailDrawer({ state }) : null,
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
