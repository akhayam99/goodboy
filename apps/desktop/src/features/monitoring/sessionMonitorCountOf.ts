import type { AppStore } from '../../store/store';
import { selectOwnedMounts } from '../../store/slices/monitoring/selectOwnedMounts';
import { selectPortRows } from '../../store/slices/monitoring/selectPortRows';
import { monitorBoardOf } from './monitorBoardOf';
import { sessionMonitorItemsOf } from './sessionMonitorItemsOf';

type Params = {
  readonly state: Parameters<typeof selectPortRows>[0] &
    Pick<AppStore, 'monitorPinned' | 'monitorHidden'>;
  readonly sessionId: string | null;
};

export const sessionMonitorCountOf = ({ state, sessionId }: Params): number => {
  if (state.monitorSnapshot === null) {
    return 0;
  }
  const board = monitorBoardOf({
    rows: selectPortRows(state),
    pinned: state.monitorPinned,
    hidden: state.monitorHidden,
    scanned: state.monitorScanned,
    snapshot: state.monitorSnapshot,
    ledger: state.monitorLedger,
    projects: state.projects,
    mounts: selectOwnedMounts({ state }),
  });
  return sessionMonitorItemsOf({ items: board.allItems, sessionId }).length;
};
