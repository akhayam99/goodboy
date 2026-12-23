import type { WorkspaceId } from '@goodboy/types';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { isReportedError } from '../../../store/slices/notifications/reportedError';
import type { ActionEnv } from '../types';

type Params = {
  readonly env: ActionEnv;
  readonly workspaceId: WorkspaceId;
  readonly failureTitle: string;
  readonly task: () => Promise<unknown>;
};

export const voiceChatRun = async ({
  env,
  workspaceId,
  failureTitle,
  task,
}: Params): Promise<void> => {
  try {
    await task();
  } catch (error) {
    if (isReportedError(error)) {
      return;
    }
    await env
      .getState()
      .reportError({ recovery: CHECK_STATE, title: failureTitle, error, workspaceId });
  }
};
