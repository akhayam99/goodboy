import type { Notification } from '@goodboy/db';
import { useAppStore } from '../../store';
import { openStudioTarget } from '../workspace/studioTarget/openStudioTarget';

type Params = {
  readonly notification: Pick<Notification, 'action'>;
};

export const openTeamAlert = ({ notification: { action } }: Params): boolean => {
  if (action?.kind !== 'open-team-thread' && action?.kind !== 'open-team-look') {
    return false;
  }
  const { workspaceId, channelId, threadTs } = action;
  if (action.kind === 'open-team-look') {
    useAppStore.getState().putTeamAside({ workspaceId, channelId, threadTs, isOpen: true });
  }
  void openStudioTarget({
    get: useAppStore.getState,
    target: { workspaceId, studio: { kind: 'team', thread: { channelId, threadTs } } },
  });
  return true;
};
