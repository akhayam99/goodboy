import type { SessionId } from '@goodboy/types';
import { listAgentsForSessions } from '@goodboy/db';
import { cancelTurn, probeLiveRunIds } from '../../../features/chat/turn';
import { tauriDatabase } from '../../../shared/lib/db';
import { awaitRunStopped } from '../agents/awaitRunStopped';
import { cancelledRunIds } from './sessionMutators';

type Params = {
  readonly sessionId: SessionId;
};

export const stopStoredRuns = async ({ sessionId }: Params): Promise<boolean> => {
  const agents = (await listAgentsForSessions(tauriDatabase, [sessionId])).get(sessionId) ?? [];
  const runIds = agents.flatMap(({ runId }) => (runId == null ? [] : [runId]));
  if (runIds.length === 0) {
    return true;
  }
  const live = await probeLiveRunIds();
  if (live === null) {
    return false;
  }
  const outcomes = await Promise.all(
    runIds
      .filter((runId) => live.has(runId))
      .map(async (runId) => {
        cancelledRunIds.add(runId);
        await cancelTurn(runId).catch((error: unknown) =>
          console.warn('stopping a run of the deleted session failed', error),
        );
        return awaitRunStopped({ runId }).catch(() => false);
      }),
  );
  return outcomes.every((hasStopped) => hasStopped);
};
