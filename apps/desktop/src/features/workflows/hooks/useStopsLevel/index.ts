import { useCallback, useEffect, useRef, useState } from 'react';
import type { AutoLevel } from '@goodboy/core/auto';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED, READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { LEVEL_PICK_FAILED } from '../../../../shared/utils/levelPickCopy';
import { parseAutoLevelSetting } from '../../../../store/runtime/auto/level/parseAutoLevelSetting';
import { stopsLevelOf, type StopsLevel } from '../../stopsLevelOf';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type PickParams = {
  readonly next: AutoLevel;
};

type Held = {
  readonly workspaceId: WorkspaceId;
  readonly stops: StopsLevel;
};

const LEVEL_KEY = 'auto.level';

export const useStopsLevel = ({ workspaceId }: Params) => {
  const autonomy = useAppStore(
    (state) => state.workspaceOverrides[workspaceId]?.workflowRules?.autonomy ?? null,
  );
  const raw = useAppStore((state) => state.workspaceValues[workspaceId]?.[LEVEL_KEY] ?? null);
  const loadWorkspaceValue = useAppStore((state) => state.loadWorkspaceValue);
  const changeStopsLevel = useAppStore((state) => state.changeStopsLevel);
  const reportError = useAppStore((state) => state.reportError);
  const [held, setHeld] = useState<Held | null>(null);
  const isSavingRef = useRef(false);
  const live = stopsLevelOf({ autonomy, autoLevel: parseAutoLevelSetting({ raw }).defaultLevel });
  const isBusy = held !== null && held.workspaceId === workspaceId;
  const stops = isBusy ? held.stops : live;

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
      if (live.kind === 'same' && live.level === next) {
        return true;
      }
      isSavingRef.current = true;
      setHeld({ workspaceId, stops: live });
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

  return { stops, isBusy, pick };
};
