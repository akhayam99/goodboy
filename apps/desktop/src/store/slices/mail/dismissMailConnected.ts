import type { WorkspaceId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const dismissMailConnected = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId }: Params): void => {
    set((state) => {
      const { [workspaceId]: _dismissed, ...mailConnected } = state.mailConnected;
      return { mailConnected };
    });
  };
};
