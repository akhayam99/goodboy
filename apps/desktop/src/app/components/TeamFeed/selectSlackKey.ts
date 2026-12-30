import type { WorkspaceId } from '@goodboy/types';
import type { AppState } from '../../../store/types';

type Params = {
  readonly state: Pick<AppState, 'workspaceIntegrations'>;
  readonly workspaceId: WorkspaceId | null;
};

export const selectSlackKey = ({ state, workspaceId }: Params): string | null => {
  if (workspaceId === null) {
    return null;
  }
  const binding = state.workspaceIntegrations[workspaceId]?.find(
    ({ provider }) => provider === 'slack',
  );
  if (binding?.provider !== 'slack') {
    return null;
  }
  const { followedChannels, hasSelectedChannels, isToldWhenNamed } = binding.config;
  return [
    binding.id,
    binding.credentialId,
    String(hasSelectedChannels),
    String(isToldWhenNamed === true),
    ...followedChannels.map(({ id }) => id),
  ].join(' ');
};
