import type { MountId, SessionId } from '@goodboy/types';
import { countNoun } from '../../../shared/utils/countNoun';
import { refreshWorktreeStatuses } from '../../../store/runtime/worktreeStatuses/cache';
import {
  readOnlineRemoteSha,
  readOnlyOnline,
} from '../../../store/runtime/worktreeStatuses/onlyOnline';
import type { BranchOriginCheck } from '../../../store/slices/history/types';
import type { AppStore } from '../../../store/store';

export const PUSH_OVER_ORIGIN_LABEL = 'Push over origin';

type OriginParams = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly branch: string;
  readonly worktreePath: string;
  readonly ahead: number;
  readonly behind: number;
  readonly pushBranch: AppStore['pushBranch'];
  readonly checkBranchOrigin: (params: OriginParams) => Promise<BranchOriginCheck | null>;
};

const NOT_READ_MESSAGE = 'Origin was not read yet. It is now. Push over origin again.';

export const pushOverOriginAction = ({
  sessionId,
  mountId,
  branch,
  worktreePath,
  ahead,
  behind,
  pushBranch,
  checkBranchOrigin,
}: Params) => {
  const refresh = async (): Promise<void> => {
    await Promise.allSettled([
      checkBranchOrigin({ sessionId, mountId }),
      refreshWorktreeStatuses({ worktreePaths: [worktreePath] }),
    ]);
  };
  return {
    label: PUSH_OVER_ORIGIN_LABEL,
    shortLabel: PUSH_OVER_ORIGIN_LABEL,
    isDisabled: false,
    requiresConfirm: true,
    confirm: {
      title: `Replace ${countNoun({ count: behind, one: 'commit', many: 'commits' })} on origin?`,
      description: `${countNoun({ count: behind, one: 'commit', many: 'commits' })} on origin are replaced by the ${ahead} here`,
      confirmLabel: PUSH_OVER_ORIGIN_LABEL,
    },
    failureTitle: "Couldn't push over origin",
    run: async (): Promise<void> => {
      const remoteSha = readOnlineRemoteSha({ mountId });
      if (remoteSha === null) {
        await refresh();
        throw new Error(NOT_READ_MESSAGE);
      }
      const onlyOnline = readOnlyOnline({ mountId, branch });
      const result = await pushBranch({
        sessionId,
        mountId,
        mode: 'lease',
        guard: {
          kind: 'confirmed',
          confirmedOnlyOnline: onlyOnline === null ? null : onlyOnline.map((commit) => commit.sha),
          confirmedRemoteSha: remoteSha,
        },
      });
      if (result.ok) {
        await refreshWorktreeStatuses({ worktreePaths: [worktreePath] });
        return;
      }
      await refresh();
      throw new Error(result.error);
    },
  };
};
