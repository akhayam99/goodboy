import type { GetFn } from '../../../store/slice-types';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import type { StudioTarget } from './studioTarget';
import { studioTargetChannel } from './studioTargetChannel';

type Params = {
  readonly get: GetFn;
  readonly target: StudioTarget;
};

export const openStudioTarget = async ({ get, target }: Params): Promise<void> => {
  const { workspaceId, studio } = target;
  const store = get();
  if (workspaceId === store.currentWorkspaceId) {
    store.navigate({ studio });
    return;
  }
  const title = store.workspaces.find(({ id }) => id === workspaceId)?.name ?? '';
  try {
    await studioTargetChannel.send({ target });
    await store.openWorkspace({ id: workspaceId, title, onRunning: 'new-window' });
  } catch (error) {
    studioTargetChannel.take({ workspaceId, now: Date.now() });
    await get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't open this workspace",
      error,
    });
    return;
  }
  if (get().currentWorkspaceId === workspaceId) {
    studioTargetChannel.take({ workspaceId, now: Date.now() });
    get().navigate({ studio });
  }
};
