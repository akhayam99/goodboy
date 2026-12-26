import { listLiveAutoAttempts, type AutoTree } from '@goodboy/db';
import { listLiveRunIds, lookupDeliveryRun } from '../../../features/chat/turn';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly tree: Pick<AutoTree, 'id' | 'activeRunId' | 'activeDeliveryId'>;
};

export const hasLiveRun = async ({ tree }: Params): Promise<boolean> => {
  const attempts = await listLiveAutoAttempts({ db: tauriDatabase, treeId: tree.id });
  const runs = [
    { runId: tree.activeRunId, deliveryId: tree.activeDeliveryId },
    ...attempts.map((attempt) => ({ runId: attempt.runId, deliveryId: attempt.id })),
  ];
  const liveRunIds = await listLiveRunIds();
  if (runs.some(({ runId }) => runId !== null && liveRunIds.has(runId))) {
    return true;
  }
  const starting = runs.flatMap(({ runId, deliveryId }) =>
    runId === null && deliveryId !== null ? [deliveryId] : [],
  );
  const found = await Promise.all(starting.map((deliveryId) => lookupDeliveryRun({ deliveryId })));
  return found.some((run) => run?.isLive === true);
};
