import { cancelledRunIds } from '../../sessions/sessionMutators';
import { markStoppedBy } from '../markStoppedBy';
import type { TurnContext } from '../turnContext';
import type { GetFn, SetFn } from '../types';
import { closeUnspawnedRun } from './closeUnspawnedRun';

type Params = Readonly<{
  set: SetFn;
  get: GetFn;
  ctx: TurnContext;
  err: unknown;
}>;

export const settleStoppedStart = async ({ set, get, ctx, err }: Params): Promise<void> => {
  const { sessionId } = ctx.input;
  const { activeAgentId, resolvedAgentId, agentBefore, runId, now, progress } = ctx;
  cancelledRunIds.add(runId);
  await closeUnspawnedRun({
    set,
    get,
    sessionId,
    agentId: activeAgentId,
    resolvedAgentId,
    agentBefore,
    runId,
    error: err,
  });
  progress.turnWasCancelled = true;
  if (resolvedAgentId !== null) {
    await markStoppedBy({ set, get, sessionId, agentId: resolvedAgentId, at: now(), by: 'you' });
  }
};
