import { useCallback, useEffect, useState } from 'react';
import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { linearUpdateIssueAssignee, type LinearIssue, type LinearIssuePerson } from '../client';

type Params = {
  readonly issue: LinearIssue;
  readonly workspaceId: WorkspaceId | null;
  readonly projectId?: ProjectId;
};

type Saved = { readonly assignee: LinearIssuePerson | null };

export type ChangeAssigneeParams = {
  readonly assigneeId: string | null;
  readonly name: string | null;
};

type Result = {
  readonly assignee: LinearIssuePerson | null;
  readonly change: ((params: ChangeAssigneeParams) => Promise<void>) | null;
};

export const useLinearIssueAssignee = ({ issue, workspaceId, projectId }: Params): Result => {
  const [saved, setSaved] = useState<Saved | null>(null);
  const issueId = issue.id;
  const assigneeName = issue.assignee?.name ?? null;

  useEffect(() => {
    setSaved(null);
  }, [issueId, assigneeName]);

  const change = useCallback(
    async ({ assigneeId, name }: ChangeAssigneeParams) => {
      if (workspaceId == null) {
        return;
      }
      const previous = saved;
      setSaved({ assignee: name === null ? null : { name } });
      try {
        const next = await linearUpdateIssueAssignee({
          workspaceId,
          issueId,
          assigneeId,
          projectId,
        });
        setSaved({ assignee: next });
      } catch (error) {
        setSaved(previous);
        throw error;
      }
    },
    [workspaceId, issueId, projectId, saved],
  );

  return {
    assignee: saved === null ? (issue.assignee ?? null) : saved.assignee,
    change: workspaceId == null ? null : change,
  };
};
