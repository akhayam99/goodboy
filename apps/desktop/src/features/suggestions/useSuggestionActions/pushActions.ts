import type { MountId, SessionId } from '@goodboy/types';
import { beginCancellable } from '../../../shared/lib/processCancel/beginCancellable';
import { stopCancellable } from '../../../shared/lib/processCancel/stopCancellable';
import type { BranchPushParams } from '../../../store/slices/github/pushBranch';
import type { BranchPushResult } from '../../../store/slices/github/branchPushResult';
import type { SuggestionActions } from '.';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly pushBranch: (params: BranchPushParams) => Promise<BranchPushResult>;
};

type KeyParams = {
  readonly mountId: MountId;
};

const pushCancelKeyOf = ({ mountId }: KeyParams): string => `push:${mountId}`;

export const pushActions = ({ sessionId, mountId, pushBranch }: Params): SuggestionActions => {
  const key = pushCancelKeyOf({ mountId });
  return {
    primary: {
      label: 'Push',
      isDisabled: false,
      failureTitle: "Couldn't push the branch",
      run: async () => {
        const cancellable = beginCancellable({ key });
        try {
          const result = await pushBranch({ sessionId, mountId, mode: 'plain', cancelKey: key });
          if (!result.ok && result.reason !== 'cancelled') {
            throw new Error(result.error);
          }
        } finally {
          cancellable.end();
        }
      },
    },
    onDismiss: null,
    stop: {
      label: 'Stop',
      ariaLabel: 'Stop pushing the branch',
      failureTitle: "Couldn't stop the push",
      isWhileBusy: true,
      run: async () => {
        await stopCancellable({ key });
      },
    },
  };
};
