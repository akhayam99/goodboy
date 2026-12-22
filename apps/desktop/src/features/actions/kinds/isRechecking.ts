import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly threadId: string;
};

export const isRechecking = ({ state, sessionId, threadId }: Params): boolean => {
  const recheck = state.sessionThreadRechecks?.[sessionId]?.[threadId] ?? null;
  return recheck !== null && recheck.error === null;
};
