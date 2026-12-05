import { useCallback, useEffect } from 'react';
import { parseMergeReach, type MergeReachSetting } from '@goodboy/core/auto';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { MERGE_REACH_COPY } from '../../mergeReachCopy';
import { settingRowKey } from '../../settingRowKey';
import { useSettingSave, type SettingSave } from '../useSettingSave';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type ValueParams = {
  readonly value: MergeReachSetting;
};

const KEY = 'reach.merging';

const ROW = 'mergeReach';

export const useMergeReach = ({ workspaceId }: Params): SettingSave<MergeReachSetting> => {
  const raw = useAppStore((state) => state.workspaceValues[workspaceId]?.[KEY] ?? null);
  const loadWorkspaceValue = useAppStore((state) => state.loadWorkspaceValue);
  const saveWorkspaceValue = useAppStore((state) => state.saveWorkspaceValue);
  const reportError = useAppStore((state) => state.reportError);
  const saved = parseMergeReach({ raw });

  useEffect(() => {
    loadWorkspaceValue({ workspaceId, key: KEY }).catch((failure: unknown) => {
      void reportError({
        recovery: READ_FAILED,
        title: "Couldn't read when runs merge",
        error: failure,
        workspaceId,
      });
    });
  }, [workspaceId, loadWorkspaceValue, reportError]);

  const write = useCallback(
    ({ value }: ValueParams) =>
      saveWorkspaceValue({ workspaceId, key: KEY, value: JSON.stringify(value) }),
    [saveWorkspaceValue, workspaceId],
  );

  return useSettingSave({
    rowKey: settingRowKey({ workspaceId, row: ROW }),
    saved,
    write,
    display: ({ value }) => MERGE_REACH_COPY[value.merging].label,
    failureTitle: "Couldn't save when runs merge",
    workspaceId,
  });
};
