import { DOCK_FOCUS_PAGE, type PaneLeafRect } from '@goodboy/ui';
import { focusStageView } from '../navigation/focusStageView';
import { focusPanelElement } from './focusPanelElement';
import { focusShellPanel } from './focusShellPanel';

type Params = {
  readonly cell: Pick<PaneLeafRect, 'id' | 'isTool'>;
};

export const focusStageCell = ({ cell }: Params): void => {
  if (cell.isTool) {
    focusShellPanel({ key: cell.id });
    requestAnimationFrame(() => focusPanelElement({ key: cell.id }));
    return;
  }
  focusShellPanel({ key: DOCK_FOCUS_PAGE });
  focusStageView({ id: cell.id });
};
