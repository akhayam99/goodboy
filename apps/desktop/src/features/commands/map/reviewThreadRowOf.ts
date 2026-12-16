import type { SessionId } from '@goodboy/types';
import type { ResolveQueueRow } from '../../resolve/buildResolveQueueRows';
import { threadRowsOf } from '../../resolve/reviewRows';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly threadId: string;
};

export const reviewThreadRowOf = ({ state, sessionId, threadId }: Params): ResolveQueueRow | null =>
  threadRowsOf({ state, sessionId }).find((row) => row.thread.threadId === threadId) ?? null;
