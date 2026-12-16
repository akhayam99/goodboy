import { selectOwnedMounts } from '../../store/slices/monitoring/selectOwnedMounts';
import { selectPortRows } from '../../store/slices/monitoring/selectPortRows';
import type { AppStore } from '../../store/store';
import type { MonitorItem } from './monitorItem';
import { monitorBoardOf } from './monitorBoardOf';

type Params = {
  readonly state: AppStore;
};

export const portItemsOf = ({ state }: Params): ReadonlyArray<MonitorItem> =>
  monitorBoardOf({
    rows: selectPortRows(state),
    pinned: state.monitorPinned,
    hidden: state.monitorHidden,
    scanned: state.monitorScanned,
    snapshot: state.monitorSnapshot,
    ledger: state.monitorLedger,
    projects: state.projects,
    mounts: selectOwnedMounts({ state }),
  }).allItems;
