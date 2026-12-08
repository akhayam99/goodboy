import type { SessionId } from '@goodboy/types';
import type { DrawerRequest } from '../../store/slices/drawer/state';

type Params = {
  readonly openDrawer: (request: DrawerRequest) => void;
  readonly sessionId: SessionId;
  readonly threadId: string;
};

export const openReviewCommentHere = ({ openDrawer, sessionId, threadId }: Params): void =>
  openDrawer({ kind: 'conversation', sessionId, payload: { threadId } });
