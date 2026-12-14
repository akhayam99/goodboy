import type { SliceDeps } from '../../slice-types';
import { selectOwnedMounts } from './selectOwnedMounts';
import { selectPortRows } from './selectPortRows';

export const createPublishSessionCounts =
  ({ set, get }: SliceDeps) =>
  async (): Promise<void> => {
    const { monitorBoardOf } = await import('../../../features/monitoring/monitorBoardOf');
    const state = get();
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
    set({ monitorSessionCounts: board.sessionCounts });
  };
