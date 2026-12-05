import { useCallback, useEffect, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED, READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { levelNoticeOf, type LevelNotice } from '../../level/levelNoticeOf';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export type LevelNoticeModel = Readonly<{
  notice: LevelNotice | null;
  isBusy: boolean;
  dismiss: () => Promise<void>;
  takeFour: () => Promise<void>;
}>;

const NOTICE_KEY = 'auto.levelNotice';

type SettleParams = {
  readonly work: () => Promise<void>;
};

export const useLevelNotice = ({ workspaceId }: Params): LevelNoticeModel => {
  const raw = useAppStore((state) => state.workspaceValues[workspaceId]?.[NOTICE_KEY] ?? null);
  const loadWorkspaceValue = useAppStore((state) => state.loadWorkspaceValue);
  const saveWorkspaceValue = useAppStore((state) => state.saveWorkspaceValue);
  const changeStopsLevel = useAppStore((state) => state.changeStopsLevel);
  const reportError = useAppStore((state) => state.reportError);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    loadWorkspaceValue({ workspaceId, key: NOTICE_KEY }).catch((failure: unknown) => {
      void reportError({
        recovery: READ_FAILED,
        title: "Couldn't read what the update changed",
        error: failure,
        workspaceId,
      });
    });
  }, [workspaceId, loadWorkspaceValue, reportError]);

  const settle = useCallback(
    async ({ work }: SettleParams): Promise<void> => {
      setIsBusy(true);
      try {
        await work();
      } catch (failure) {
        void reportError({
          recovery: NOTHING_CHANGED,
          title: "Couldn't save the update note",
          error: failure,
          workspaceId,
        });
      } finally {
        setIsBusy(false);
      }
    },
    [reportError, workspaceId],
  );

  const dismiss = useCallback(
    () => settle({ work: () => saveWorkspaceValue({ workspaceId, key: NOTICE_KEY, value: null }) }),
    [saveWorkspaceValue, settle, workspaceId],
  );

  const takeFour = useCallback(
    () =>
      settle({
        work: async () => {
          await changeStopsLevel({ workspaceId, level: 4 });
          await saveWorkspaceValue({ workspaceId, key: NOTICE_KEY, value: null });
        },
      }),
    [changeStopsLevel, saveWorkspaceValue, settle, workspaceId],
  );

  return { notice: levelNoticeOf({ raw }), isBusy, dismiss, takeFour };
};
