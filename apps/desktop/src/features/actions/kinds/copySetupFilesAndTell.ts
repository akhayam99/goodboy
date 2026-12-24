import type { MountId, SessionId } from '@goodboy/types';
import { copySetupFiles } from '../../worktree/copySetupFiles';
import type { ActionEnv, ActionRunOutcome } from '../types';

type Params = {
  readonly env: ActionEnv;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

export const copySetupFilesAndTell = async ({
  env,
  sessionId,
  mountId,
}: Params): Promise<ActionRunOutcome> => {
  const { isCopied, line } = await copySetupFiles({ getState: env.getState, sessionId, mountId });
  env.showToast({ kind: isCopied ? 'success' : 'info', message: line });
  return isCopied ? 'done' : 'unchanged';
};
