import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_AUTO_LEVEL, type AutoLevel } from '@goodboy/core/auto';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED, READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { LEVEL_PICK_FAILED } from '../../../../shared/utils/levelPickCopy';
import { parseAutoLevelSetting } from '../../../../store/runtime/auto/level/parseAutoLevelSetting';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type PickParams = {
  readonly next: AutoLevel;
};

type Held = {
  readonly workspaceId: WorkspaceId;
  readonly level: AutoLevel;
};

const LEVEL_KEY = 'auto.level';

export const useStopsLevel = ({ workspaceId }: Params) => {
  const raw = useAppStore((state) => state.workspaceValues[workspaceId]?.[LEVEL_KEY] ?? null);
  const loadWorkspaceValue = useAppStore((state) => state.loadWorkspaceValue);
  const changeStopsLevel = useAppStore((state) => state.changeStopsLevel);
  const reportError = useAppStore((state) => state.reportError);
  const [held, setHeld] = useState<Held | null>(null);
  const isSavingRef = useRef(false);
  const live = parseAutoLevelSetting({ raw }).defaultLevel ?? DEFAULT_AUTO_LEVEL;
  const isBusy = held !== null && held.workspaceId === workspaceId;
  const level = isBusy ? held.level : live;

  useEffect(() => {
    loadWorkspaceValue({ workspaceId, key: LEVEL_KEY }).catch((failure: unknown) => {
      void reportError({
        recovery: READ_FAILED,
        title: "Couldn't read the initiative level",
        error: failure,
        workspaceId,
      });
    });
  }, [workspaceId, loadWorkspaceValue, reportError]);

  const pick = useCallback(
    async ({ next }: PickParams): Promise<boolean> => {
      if (isSavingRef.current) {
        return false;
      }
      if (live === next) {
        return true;
      }
      isSavingRef.current = true;
      setHeld({ workspaceId, level: live });
      try {
        await changeStopsLevel({ workspaceId, level: next });
        return true;
      } catch (failure) {
        void reportError({
          recovery: NOTHING_CHANGED,
          title: LEVEL_PICK_FAILED,
          error: failure,
          workspaceId,
        });
        return false;
      } finally {
        isSavingRef.current = false;
        setHeld(null);
      }
    },
    [changeStopsLevel, live, reportError, workspaceId],
  );

  return { level, isBusy, pick };
};
