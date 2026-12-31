import { renewWriteSet } from '../../../../features/worktree/renewWriteSet';
import type { WriteSetEntry } from '../../../../features/worktree/writeSetTypes';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { leaseLostMessage } from './leaseLostMessage';

type HolderParams = Readonly<{ holder: string }>;

type KeepParams = HolderParams &
  Readonly<{
    entries: ReadonlyArray<WriteSetEntry>;
    folderName: string | null;
  }>;

type KeptLease = {
  readonly entries: ReadonlyArray<WriteSetEntry>;
  readonly folderName: string | null;
  readonly stopRenewing: () => void;
  isLost: boolean;
};

const RENEW_MS = 30_000;

const createLeaseKeeper = () => {
  const kept = new Map<string, KeptLease>();
  const renew = async ({ holder }: HolderParams): Promise<void> => {
    const lease = kept.get(holder);
    if (lease === undefined || lease.isLost) {
      return;
    }
    try {
      const isHeld = await renewWriteSet({ entries: lease.entries, holder });
      lease.isLost = !isHeld;
    } catch (error) {
      console.warn('renewing the folder lease failed', error);
    }
  };
  const stop = ({ holder }: HolderParams): void => {
    const lease = kept.get(holder);
    if (lease === undefined) {
      return;
    }
    lease.stopRenewing();
    kept.delete(holder);
  };
  const keep = ({ holder, entries, folderName }: KeepParams): void => {
    stop({ holder });
    const stopRenewing = startPoll({
      run: () => void renew({ holder }),
      everyMs: RENEW_MS,
      gate: 'always',
      isImmediate: false,
    });
    kept.set(holder, { entries, folderName, stopRenewing, isLost: false });
  };
  const throwIfLost = ({ holder }: HolderParams): void => {
    const lease = kept.get(holder);
    if (lease?.isLost !== true) {
      return;
    }
    throw new Error(leaseLostMessage({ folderName: lease.folderName }));
  };
  return { keep, stop, throwIfLost };
};

export const leaseKeeper = createLeaseKeeper();
