import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly threadId: string;
  readonly itemId: string;
  readonly revision: number;
};

export const takeBackAcceptedFix = async ({
  state,
  sessionId,
  threadId,
  itemId,
  revision,
}: Params): Promise<void> => {
  const canUndo = (state.sessionResolveCandidates[sessionId] ?? []).some(
    ({ undo, items }) =>
      undo !== undefined && items.some((candidateItem) => candidateItem.queueItemId === itemId),
  );
  if (canUndo) {
    await state.undoAppliedFix({ sessionId, threadId });
    return;
  }
  await state.reopenResolveQueueItem({ sessionId, itemId, revision });
};
