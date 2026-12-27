import { getAgentById } from '@goodboy/db';
import { brandId, type Agent, type IsoDateTime } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly agent: Agent;
  readonly nowMs: number;
};

export const withStoredEnding = async ({ agent, nowMs }: Params): Promise<Agent> => {
  const stored = await getAgentById(tauriDatabase, agent.id);
  if (stored === null) {
    const stoppedAt = brandId<IsoDateTime>({ value: new Date(nowMs).toISOString() });
    return { ...agent, status: 'stopped', stoppedAt, stoppedBy: 'app' };
  }
  if (stored.status === 'running' || stored.runId !== agent.runId) {
    return stored;
  }
  const { stoppedAt: _stoppedAt, stoppedBy: _stoppedBy, ...rest } = agent;
  return {
    ...rest,
    status: stored.status,
    ...(stored.completedAt === undefined ? {} : { completedAt: stored.completedAt }),
    ...(stored.lastFinishedAt === undefined ? {} : { lastFinishedAt: stored.lastFinishedAt }),
    ...(stored.stoppedAt === undefined ? {} : { stoppedAt: stored.stoppedAt }),
    ...(stored.stoppedBy === undefined ? {} : { stoppedBy: stored.stoppedBy }),
  };
};
