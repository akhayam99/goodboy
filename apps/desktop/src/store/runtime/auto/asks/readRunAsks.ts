import { childAskCallOf, type AutoJobName } from '@goodboy/core/auto';
import { hopelessAskFactOf } from '@goodboy/core/auto/hopeless-ask';
import { getAgentById, listPermissionEventsOfRun, type Database } from '@goodboy/db';
import { brandId, type AgentId, type ProviderRunId } from '@goodboy/types';
import { askBatchOf } from '../../../../features/permissions/askBatchOf';
import { isWindows } from '../../../../shared/platform/isWindows';
import { turnEventsSaved } from '../../../slices/transcripts/queue';

type Params = {
  readonly db: Database;
  readonly agentId: AgentId;
  readonly runId: string;
  readonly answerable?: Readonly<{ job: AutoJobName; mountRoots: ReadonlyArray<string> }>;
};

export const readRunAsks = async ({
  db,
  agentId,
  runId,
  answerable,
}: Params): Promise<ReadonlyArray<string>> => {
  await turnEventsSaved();
  const agent = await getAgentById(db, agentId);
  if (agent?.status !== 'running') {
    return [];
  }
  const events = await listPermissionEventsOfRun({
    db,
    agentId,
    runId: agent.runId ?? brandId<ProviderRunId>({ value: runId }),
  });
  const { open } = askBatchOf({ events });
  return open.flatMap(({ toolName, input }) => {
    const call = { toolName, input, isWindows: isWindows() };
    return answerable !== undefined && hopelessAskFactOf({ ...call, ...answerable }) !== null
      ? []
      : [childAskCallOf(call)];
  });
};
