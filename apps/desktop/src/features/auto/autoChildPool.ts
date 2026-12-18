import {
  PROVIDER_IDS,
  type ProviderId,
  type ProviderPolicy,
  type Session,
  type SessionId,
  type WorkflowRunId,
} from '@goodboy/types';
import { runProviderPool } from '../workflows/runProviderPool';
import { workspaceProviderPool } from './workspaceProviderPool';

type Params = {
  readonly sessions: ReadonlyArray<Session>;
  readonly sessionId: SessionId;
  readonly workflowRunId?: WorkflowRunId | null;
  readonly policy: ProviderPolicy | null;
};

export const autoChildPool = ({
  sessions,
  sessionId,
  workflowRunId = null,
  policy,
}: Params): ReadonlyArray<ProviderId> => {
  const pool = runProviderPool({
    sessions,
    sessionId,
    workflowRunId,
    workspacePool: workspaceProviderPool({ policy }),
  });
  return pool === null ? PROVIDER_IDS : PROVIDER_IDS.filter((provider) => pool.includes(provider));
};
