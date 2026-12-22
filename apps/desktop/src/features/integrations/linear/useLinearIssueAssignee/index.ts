import { useCallback, useEffect, useRef, useState } from 'react';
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
  const issueIdRef = useRef(issueId);
  const confirmedRef = useRef<Saved | null>(null);
  const latestRef = useRef(0);
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    issueIdRef.current = issueId;
    latestRef.current += 1;
    queueRef.current = Promise.resolve();
  }, [issueId]);

  useEffect(() => {
    confirmedRef.current = null;
    setSaved(null);
  }, [issueId, assigneeName]);

  const change = useCallback(
    ({ assigneeId, name }: ChangeAssigneeParams): Promise<void> => {
      if (workspaceId == null) {
        return Promise.resolve();
      }
      latestRef.current += 1;
      const sequence = latestRef.current;
      setSaved({ assignee: name === null ? null : { name } });
      const execute = async (): Promise<void> => {
        if (issueIdRef.current !== issueId) {
          return;
        }
        try {
          const next = await linearUpdateIssueAssignee({
            workspaceId,
            issueId,
            assigneeId,
            projectId,
          });
          if (issueIdRef.current !== issueId) {
            return;
          }
          confirmedRef.current = { assignee: next };
          if (latestRef.current === sequence) {
            setSaved({ assignee: next });
          }
        } catch (error) {
          if (issueIdRef.current === issueId && latestRef.current === sequence) {
            setSaved(confirmedRef.current);
          }
          throw error;
        }
      };
      const run = queueRef.current.then(execute, execute);
      queueRef.current = run;
      return run;
    },
    [workspaceId, issueId, projectId],
  );

  return {
    assignee: saved === null ? (issue.assignee ?? null) : saved.assignee,
    change: workspaceId == null ? null : change,
  };
};
