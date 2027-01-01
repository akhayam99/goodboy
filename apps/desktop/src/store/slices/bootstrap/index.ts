import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { hydrateBootstrapPhases } from './hydrateBootstrapPhases';
import { probeProjectRemote } from './probeProjectRemote';
import { publishProject } from './publishProject';
import { setBootstrapPhase } from './setBootstrapPhase';
import { bootstrapInitialState } from './state';
import type { BootstrapSlice } from './types';

export const createBootstrapSlice = ({ set, get }: SliceDeps): BootstrapSlice => {
  const moves = onDemandActions({
    get,
    title: "Couldn't move your work to a new branch",
    load: async () =>
      (await import('./bootstrapMoveActions')).createBootstrapMoveActions({ set, get }),
  });
  return {
    ...bootstrapInitialState,
    hydrateBootstrapPhases: hydrateBootstrapPhases(set, get),
    setBootstrapPhase: setBootstrapPhase(set, get),
    probeProjectRemote: probeProjectRemote(set, get),
    publishProject: publishProject({ set, get }),
    moveToBootstrap: moves((actions) => actions.moveToBootstrap),
    resumeBootstrapMove: moves((actions) => actions.resumeBootstrapMove),
    dismissBootstrapReport: ({ projectId }) =>
      set((state) => {
        const { [projectId]: _removed, ...rest } = state.bootstrapMoveReport;
        return { bootstrapMoveReport: rest };
      }),
  };
};
export { bootstrapInitialState } from './state';
