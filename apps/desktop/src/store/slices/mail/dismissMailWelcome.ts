import type { WorkspaceId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const dismissMailWelcome = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId }: Params): void => {
    set((state) => ({ mailWelcomes: state.mailWelcomes.filter((id) => id !== workspaceId) }));
  };
};
