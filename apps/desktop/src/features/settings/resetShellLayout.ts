import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';
import { SETTING_SIDEBAR_HIDDEN } from './settings';

type Params = {
  readonly sessionId: SessionId | null;
};

export const resetShellLayout = async ({ sessionId }: Params): Promise<void> => {
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  await state.saveSetting(SETTING_SIDEBAR_HIDDEN, '0');
  const after = useAppStore.getState();
  if (after.currentWorkspaceId !== workspaceId) {
    return;
  }
  after.restoreDock();
  await after.resetDockGrid({ sessionId });
};

export const resetShellLayoutFromCommand = ({ sessionId }: Params): void => {
  resetShellLayout({ sessionId }).catch((error: unknown) =>
    useAppStore.getState().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't reset the layout",
      error,
      severity: 'warning',
    }),
  );
};
