import { useCallback, useEffect } from 'react';
import { parsePullRequestFrom, type PullRequestFrom } from '@goodboy/core/auto';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { pullRequestFromLabelOf } from '../../pullRequestFromCopy';
import { settingRowKey } from '../../settingRowKey';
import { useSettingSave, type SettingSave } from '../useSettingSave';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type ValueParams = {
  readonly value: PullRequestFrom;
};

const KEY = 'reach.pullRequest';

const ROW = 'pullRequestFrom';

export const usePullRequestFrom = ({ workspaceId }: Params): SettingSave<PullRequestFrom> => {
  const raw = useAppStore((state) => state.workspaceValues[workspaceId]?.[KEY] ?? null);
  const loadWorkspaceValue = useAppStore((state) => state.loadWorkspaceValue);
  const saveWorkspaceValue = useAppStore((state) => state.saveWorkspaceValue);
  const reportError = useAppStore((state) => state.reportError);
  const saved = parsePullRequestFrom({ raw });

  useEffect(() => {
    loadWorkspaceValue({ workspaceId, key: KEY }).catch((failure: unknown) => {
      void reportError({
        recovery: READ_FAILED,
        title: "Couldn't read when the Lead opens pull requests",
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
    display: ({ value }) => pullRequestFromLabelOf({ value }),
    failureTitle: "Couldn't save when the Lead opens pull requests",
    workspaceId,
  });
};
