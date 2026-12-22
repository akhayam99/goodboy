import { useCallback, useEffect, useState } from 'react';
import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { linearUpdateIssueState, type LinearIssue, type LinearIssueState } from '../client';

type Params = {
  readonly issue: LinearIssue;
  readonly workspaceId: WorkspaceId | null;
  readonly projectId?: ProjectId;
};

export type ChangeStateParams = {
  readonly stateId: string;
  readonly name: string;
  readonly type: string;
};

type Result = {
  readonly state: LinearIssueState;
  readonly change: ((params: ChangeStateParams) => Promise<void>) | null;
};

export const useLinearIssueState = ({ issue, workspaceId, projectId }: Params): Result => {
  const [saved, setSaved] = useState<LinearIssueState | null>(null);
  const issueId = issue.id;

  useEffect(() => {
    setSaved(null);
  }, [issueId, issue.state.name, issue.state.type]);

  const change = useCallback(
    async ({ stateId, name, type }: ChangeStateParams) => {
      if (workspaceId == null) {
        return;
      }
      const previous = saved;
      setSaved({ name, type });
      try {
        const next = await linearUpdateIssueState({ workspaceId, issueId, stateId, projectId });
        setSaved(next);
      } catch (error) {
        setSaved(previous);
        throw error;
      }
    },
    [workspaceId, issueId, projectId, saved],
  );

  return {
    state: saved ?? issue.state,
    change: workspaceId == null ? null : change,
  };
};
