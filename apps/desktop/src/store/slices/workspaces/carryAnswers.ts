import type { Workspace, WorkspaceId } from '@goodboy/types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { PREFERRED_LANGUAGE_KEY } from '../settings/preferredLanguageKey';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly from: Workspace | null;
  readonly to: WorkspaceId;
};

export const carryAnswers = async ({ get, from, to }: Params): Promise<void> => {
  if (from === null || from.id === to) {
    return;
  }
  try {
    if (from.profile !== undefined) {
      await get().updateWorkspaceProfile({
        workspaceId: to,
        profile: { ...from.profile, workingRules: null },
      });
    }
    const { defaultVerbosity } = get().workspaceOverrides[from.id] ?? from.overrides;
    if (defaultVerbosity !== null) {
      await get().patchWorkspaceOverrides({ workspaceId: to, patch: { defaultVerbosity } });
    }
    const language = await get().loadWorkspaceValue({
      workspaceId: from.id,
      key: PREFERRED_LANGUAGE_KEY,
    });
    if (language !== null) {
      await get().saveWorkspaceValue({
        workspaceId: to,
        key: PREFERRED_LANGUAGE_KEY,
        value: language,
      });
    }
  } catch (error) {
    await get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't bring what you said about you here",
      error,
      severity: 'warning',
      workspaceId: to,
    });
  }
};
