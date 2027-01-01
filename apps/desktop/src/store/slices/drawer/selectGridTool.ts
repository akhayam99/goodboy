import type { AppState } from '../../types';
import { shellPanelsOf } from './shellPanelsOf';
import type { OpenDrawer } from './state';
import { terminalPanelEntryOf } from './terminalPanels/terminalPanelEntryOf';
import type { StageAddress } from '../../../shared/navigation/stageAddress';

type Params = {
  readonly state: StageAddress & Pick<AppState, 'drawer' | 'drawerBack' | 'terminalPanelView'>;
  readonly kind: string;
};

export const selectGridTool = ({ state, kind }: Params): OpenDrawer | null => {
  const found = shellPanelsOf({ state })
    .tools.flat()
    .find((panel) => panel.kind === kind);
  return terminalPanelEntryOf({ state, key: kind }) ?? found ?? null;
};
