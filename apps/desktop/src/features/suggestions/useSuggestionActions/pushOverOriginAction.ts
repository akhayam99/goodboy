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
const MOVED_MESSAGE =
  'Origin changed while you were confirming. It is read again. Push over origin again.';

type Snapshot = {
  readonly remoteSha: string | null;
  readonly commits: ReadonlyArray<string> | null;
};

type MountParams = {
  readonly mountId: MountId;
  readonly branch: string;
};

const snapshotOf = ({ mountId, branch }: MountParams): Snapshot => {
  const onlyOnline = readOnlyOnline({ mountId, branch });
  return {
    remoteSha: readOnlineRemoteSha({ mountId }),
    commits: onlyOnline === null ? null : onlyOnline.map((commit) => commit.sha),
  };
};

type SnapshotPair = {
  readonly shown: Snapshot;
  readonly now: Snapshot;
};

const isSameSnapshot = ({ shown, now }: SnapshotPair): boolean => {
  if (shown.remoteSha !== now.remoteSha) {
    return false;
  }
  if (shown.commits === null || now.commits === null) {
    return shown.commits === now.commits;
  }
  return (
    shown.commits.length === now.commits.length &&
    shown.commits.every((sha, index) => sha === now.commits?.[index])
  );
};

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
  const shown = snapshotOf({ mountId, branch });
  const readOrigin = async (): Promise<void> => {
    await checkBranchOrigin({ sessionId, mountId });
    await refreshWorktreeStatuses({ worktreePaths: [worktreePath] });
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
      const now = snapshotOf({ mountId, branch });
      if (shown.remoteSha === null || now.remoteSha === null) {
        await readOrigin();
        throw new Error(NOT_READ_MESSAGE);
      }
      if (!isSameSnapshot({ shown, now })) {
        await readOrigin();
        throw new Error(MOVED_MESSAGE);
      }
      const result = await pushBranch({
        sessionId,
        mountId,
        mode: 'lease',
        guard: {
          kind: 'confirmed',
          confirmedOnlyOnline: shown.commits,
          confirmedRemoteSha: shown.remoteSha,
        },
      });
      if (result.ok) {
        await refreshWorktreeStatuses({ worktreePaths: [worktreePath] });
        return;
      }
      await Promise.allSettled([readOrigin()]);
      throw new Error(result.error);
    },
  };
};
