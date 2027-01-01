import { DOCK_FOCUS_PAGE, type PaneLeafRect } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { focusStageSession } from '../navigation/focusStageSession';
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
  focusStageSession({ sessionId: brandId<SessionId>({ value: cell.id }) });
};
