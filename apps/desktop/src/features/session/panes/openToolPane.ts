import type { SessionId } from '@goodboy/types';
import { PLACE_ROWS } from '../../../store/slices/navigation/placeRows';
import { openLens } from '../openLens';
import { openPlaceRows } from '../openPlaceRows';

export type ToolPaneDestination = 'explore' | 'spawned';

type Params = {
  readonly sessionId: SessionId;
  readonly pane: ToolPaneDestination;
};

export const openToolPane = ({ sessionId, pane }: Params): void => {
  switch (pane) {
    case 'explore':
      openPlaceRows({ sessionId, lens: 'files', rows: { [PLACE_ROWS.changesMode]: 'all' } });
      return;
    case 'spawned':
      openLens({ sessionId, lens: 'workflows' });
      return;
    default: {
      const exhaustive: never = pane;
      return exhaustive;
    }
  }
};
