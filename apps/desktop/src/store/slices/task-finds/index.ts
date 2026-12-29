import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';

export const createTaskFindsSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't search your tasks",
    load: async () => (await import('./taskFindActions')).createTaskFindActions({ set, get }),
  });
  return {
    loadTaskFind: later((actions) => actions.loadTaskFind),
    loadTaskRead: later((actions) => actions.loadTaskRead),
  };
};
