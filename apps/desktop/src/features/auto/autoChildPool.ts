import {
  PROVIDER_IDS,
  type ProviderId,
  type ProviderPolicy,
  type Session,
  type SessionId,
  type WorkflowRunId,
} from '@goodboy/types';
import { isAutoGitConfined } from '@goodboy/core/auto';
import { runProviderPool } from '../workflows/runProviderPool';
import { workspaceProviderPool } from './workspaceProviderPool';

type Params = {
  readonly sessions: ReadonlyArray<Session>;
  readonly sessionId: SessionId;
  readonly workflowRunId?: WorkflowRunId | null;
  readonly policy: ProviderPolicy | null;
  readonly role?: string | null;
};

export const autoChildPool = ({
  sessions,
  sessionId,
  workflowRunId = null,
  policy,
  role = null,
}: Params): ReadonlyArray<ProviderId> => {
  const pool = runProviderPool({
    sessions,
    sessionId,
    workflowRunId,
    workspacePool: workspaceProviderPool({ policy }),
  });
  const inPool =
    pool === null ? PROVIDER_IDS : PROVIDER_IDS.filter((provider) => pool.includes(provider));
  return role === 'git' ? inPool.filter((provider) => isAutoGitConfined({ provider })) : inPool;
};
