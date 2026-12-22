import { useCallback } from 'react';
import {
  CHECK_STATE,
  type ErrorRecovery,
} from '../../../../store/slices/notifications/errorRecovery';
import { useActionRun, useAppStore } from '../../../../store';

type Params = {
  readonly key: string;
};

type StartParams = {
  readonly actionId: string;
  readonly failureTitle: string;
  readonly recovery?: ErrorRecovery;
  readonly task: () => Promise<unknown>;
};

export type StorageRun = {
  readonly isBusy: boolean;
  readonly start: (params: StartParams) => Promise<boolean>;
};

export const useStorageRun = ({ key }: Params): StorageRun => {
  const run = useActionRun({ key });
  const runAction = useAppStore((state) => state.runAction);
  const reportError = useAppStore((state) => state.reportError);

  const start = useCallback(
    async ({
      actionId,
      failureTitle,
      recovery = CHECK_STATE,
      task,
    }: StartParams): Promise<boolean> => {
      let isDone = false;
      await runAction({
        key,
        actionId,
        choice: null,
        task: async () => {
          try {
            await task();
            isDone = true;
          } catch (error) {
            await reportError({ recovery, title: failureTitle, error });
          }
          return null;
        },
      });
      return isDone;
    },
    [key, runAction, reportError],
  );

  return { isBusy: run !== null && run.phase === 'pending', start };
};
