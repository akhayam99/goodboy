import { useCallback, useEffect, useRef, useState } from 'react';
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
  const issueIdRef = useRef(issueId);
  const confirmedRef = useRef<LinearIssueState | null>(null);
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
  }, [issueId, issue.state.name, issue.state.type]);

  const change = useCallback(
    ({ stateId, name, type }: ChangeStateParams): Promise<void> => {
      if (workspaceId == null) {
        return Promise.resolve();
      }
      latestRef.current += 1;
      const sequence = latestRef.current;
      setSaved({ name, type });
      const execute = async (): Promise<void> => {
        if (issueIdRef.current !== issueId) {
          return;
        }
        try {
          const next = await linearUpdateIssueState({ workspaceId, issueId, stateId, projectId });
          if (issueIdRef.current !== issueId) {
            return;
          }
          confirmedRef.current = next;
          if (latestRef.current === sequence) {
            setSaved(next);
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
    state: saved ?? issue.state,
    change: workspaceId == null ? null : change,
  };
};
