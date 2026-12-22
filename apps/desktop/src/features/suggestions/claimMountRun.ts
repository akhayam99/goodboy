import type { MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { ANOTHER_ACTION_RUNNING } from '../actions/anotherActionRunning';
import { mountRunKeyOf } from '../actions/mountRunKeyOf';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly actionId: string;
  readonly word: string;
  readonly task: () => Promise<void>;
};

type Settled = {
  hasFailed: boolean;
  error: unknown;
};

export const claimMountRun = async ({
  sessionId,
  mountId,
  actionId,
  word,
  task,
}: Params): Promise<void> => {
  const settled: Settled = { hasFailed: false, error: null };
  const status = await useAppStore.getState().runAction({
    key: mountRunKeyOf({ sessionId, mountId }),
    sessionId,
    actionId,
    choice: null,
    word,
    task: async () => {
      try {
        await task();
      } catch (error) {
        settled.hasFailed = true;
        settled.error = error;
      }
      return null;
    },
  });
  if (status === 'busy') {
    throw new Error(ANOTHER_ACTION_RUNNING);
  }
  if (settled.hasFailed) {
    throw settled.error;
  }
};
