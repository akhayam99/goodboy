import { READ_FAILED } from '../../store/slices/notifications/errorRecovery';
import type { WorkspaceId } from '@goodboy/types';
import { listenDataChanged, type WorkspaceDataKey } from '../../shared/lib/dataChanged';
import { useAppStore } from '../../store';
import { captureDoneSinceOf } from '../capture/captureDoneSinceOf';
import { SETTING_VOICE_WORDS } from './settings';

const READ_TITLE = "Couldn't read a setting saved in another window";

type ReadParams = {
  readonly workspaceId: WorkspaceId;
  readonly key: WorkspaceDataKey;
};

const readWorkspaceChange = async ({ workspaceId, key }: ReadParams): Promise<void> => {
  const state = useAppStore.getState();
  if (key === 'overrides') {
    await state.loadWorkspaceOverrides(workspaceId);
    return;
  }
  if (key === 'profile') {
    await state.loadWorkspaceProfile({ workspaceId });
    return;
  }
  if (key === 'permissionDefault') {
    await state.loadWorkspacePermissionDefault({ workspaceId });
    return;
  }
  if (key === 'notes') {
    await state.loadCaptureEntries({
      workspaceId,
      doneSince: captureDoneSinceOf({ now: Date.now() }),
    });
    return;
  }
  await state.loadWorkspaceValue({ workspaceId, key });
};

export const listenSettingChanges = (): Promise<() => void> =>
  listenDataChanged({
    onChange: ({ kind, key, workspaceId }) => {
      const state = useAppStore.getState();
      if (kind === 'workspace') {
        readWorkspaceChange({ workspaceId, key }).catch((error: unknown) =>
          state.reportError({
            recovery: READ_FAILED,
            title: READ_TITLE,
            error,
            severity: 'warning',
            workspaceId,
          }),
        );
        return;
      }
      if (kind !== 'setting') {
        return;
      }
      if (key === SETTING_VOICE_WORDS) {
        void state.loadVoiceWords();
        return;
      }
      state.loadSetting(key).catch((error: unknown) =>
        state.reportError({
          recovery: READ_FAILED,
          title: READ_TITLE,
          error,
          severity: 'warning',
        }),
      );
    },
  });
