import type { WorkspaceId } from '@goodboy/types';
import type { GetFn } from '../../slice-types';

type Params = {
  readonly get: GetFn;
  readonly workspaceId: WorkspaceId;
};

export const isTeamToldWhenNamed = ({ get, workspaceId }: Params): boolean =>
  get().workspaceIntegrations[workspaceId]?.some(
    (binding) => binding.provider === 'slack' && binding.config.isToldWhenNamed === true,
  ) === true;
