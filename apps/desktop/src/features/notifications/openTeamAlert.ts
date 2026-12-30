import type { Notification } from '@goodboy/db';
import { useAppStore } from '../../store';
import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';

type Params = {
  readonly notification: Pick<Notification, 'action'>;
};

export const openTeamAlert = ({ notification: { action } }: Params): boolean => {
  if (action?.kind !== 'open-team-thread') {
    return false;
  }
  const { workspaceId, channelId, threadTs } = action;
  const studio = { kind: 'team', thread: { channelId, threadTs } } as const;
  const store = useAppStore.getState();
  if (workspaceId === store.currentWorkspaceId) {
    store.navigate({ studio });
    return true;
  }
  const title = store.workspaces.find(({ id }) => id === workspaceId)?.name ?? '';
  store.openWorkspace({ id: workspaceId, title, onRunning: 'new-window' }).then(
    () => {
      const next = useAppStore.getState();
      if (next.currentWorkspaceId === workspaceId) {
        next.navigate({ studio });
      }
    },
    (error: unknown) => {
      void store.reportError({
        recovery: CHECK_STATE,
        title: "Couldn't open this workspace",
        error,
      });
    },
  );
  return true;
};
