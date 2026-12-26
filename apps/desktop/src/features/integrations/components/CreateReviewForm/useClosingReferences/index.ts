import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import type { SessionRepo } from '../../../../../store/slices/worktrees/resolveSessionRepo';
import {
  closingIssueReferences,
  type ClosingIssueReference,
} from '../../../github/closingIssueReferences';

type Params = {
  readonly sessionId: SessionId;
  readonly repo: Pick<SessionRepo, 'projectId' | 'branch'> | null;
  readonly body: string;
  readonly dismissed: ReadonlyArray<number>;
};

export const useClosingReferences = ({
  sessionId,
  repo,
  body,
  dismissed,
}: Params): ReadonlyArray<ClosingIssueReference> => {
  const tasks = useAppStore((state) => state.sessionExternalTasks[sessionId] ?? EMPTY_ARRAY);
  const projectId = repo?.projectId ?? null;
  const branch = repo?.branch ?? null;
  return useMemo(
    () =>
      closingIssueReferences({ tasks, projectId, branch, body }).filter(
        (reference) => !dismissed.includes(reference.number),
      ),
    [body, branch, dismissed, projectId, tasks],
  );
};
