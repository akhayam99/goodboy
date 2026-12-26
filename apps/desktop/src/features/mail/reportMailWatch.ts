import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';

type Params = {
  readonly error: unknown;
  readonly workspaceId: WorkspaceId;
};

export const reportMailWatch = ({ error, workspaceId }: Params): Promise<unknown> =>
  useAppStore.getState().reportError({
    recovery: CHECK_STATE,
    title: "Couldn't watch your mail",
    error,
    workspaceId,
    coalesceKey: `mail-watch:${workspaceId}`,
  });
